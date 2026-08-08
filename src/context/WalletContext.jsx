import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { formatEther } from 'ethers';
import { switchToAmoy } from '../lib/contract';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const WalletContext = createContext(null);

/**
 * Utility to safely get the MetaMask provider even if multiple wallets are installed.
 */
function getMetaMaskProvider() {
  if (typeof window === 'undefined' || !window.ethereum) return null;
  if (window.ethereum.providers?.length) {
    return window.ethereum.providers.find((p) => p.isMetaMask) || window.ethereum;
  }
  return window.ethereum;
}

export function WalletProvider({ children }) {
  const { user } = useAuth();
  const [walletAddress, setWalletAddress] = useState(null);
  const [balance, setBalance] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);

  // Auto-connect if already authorized in MetaMask
  useEffect(() => {
    const ethereum = getMetaMaskProvider();
    if (!ethereum) return;

    // Check if user already authorized accounts
    ethereum
      .request({ method: 'eth_accounts' })
      .then(async (accounts) => {
        if (accounts && accounts.length > 0) {
          const address = accounts[0];
          setWalletAddress(address);
          try {
            const balanceHex = await ethereum.request({
              method: 'eth_getBalance',
              params: [address, 'latest'],
            });
            setBalance(formatEther(balanceHex));
          } catch (err) {
            console.warn('Initial balance check warning:', err);
          }
        }
      })
      .catch((err) => console.warn('eth_accounts check error:', err));

    // Event listeners
    const handleAccountsChanged = (accounts) => {
      if (accounts.length > 0) {
        setWalletAddress(accounts[0]);
      } else {
        setWalletAddress(null);
        setBalance(null);
      }
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    if (ethereum.on) {
      ethereum.on('accountsChanged', handleAccountsChanged);
      ethereum.on('chainChanged', handleChainChanged);
    }

    return () => {
      if (ethereum.removeListener) {
        ethereum.removeListener('accountsChanged', handleAccountsChanged);
        ethereum.removeListener('chainChanged', handleChainChanged);
      }
    };
  }, []);

  const connectWallet = useCallback(async () => {
    const ethereum = getMetaMaskProvider();

    if (!ethereum) {
      throw new Error('MetaMask is not installed. Please install the MetaMask extension.');
    }

    setIsConnecting(true);
    try {
      // Request accounts with a timeout so the UI doesn't hang forever
      // when MetaMask's popup fails to appear
      let accounts;
      try {
        accounts = await Promise.race([
          ethereum.request({ method: 'eth_requestAccounts' }),
          new Promise((_, reject) =>
            setTimeout(
              () =>
                reject(
                  new Error(
                    'MetaMask did not respond in time. Please click the MetaMask fox icon in your browser toolbar to open it manually, then approve the connection.'
                  )
                ),
              15000 // 15 seconds
            )
          ),
        ]);
      } catch (reqErr) {
        if (reqErr.code === -32002) {
          throw new Error(
            'A MetaMask connection request is already pending. Click the MetaMask fox icon in your browser toolbar to approve it.'
          );
        } else if (reqErr.code === 4001) {
          throw new Error('Connection request was rejected in MetaMask.');
        } else {
          throw reqErr;
        }
      }

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts returned. Please unlock your MetaMask wallet.');
      }

      const address = accounts[0];
      setWalletAddress(address);

      // Try switching to Polygon Amoy (graceful warning if declined)
      try {
        await switchToAmoy();
      } catch (chainErr) {
        console.warn('Network switch warning:', chainErr);
      }

      // Fetch balance
      try {
        const balanceHex = await ethereum.request({
          method: 'eth_getBalance',
          params: [address, 'latest'],
        });
        setBalance(formatEther(balanceHex));
      } catch (balErr) {
        console.warn('Could not fetch balance:', balErr);
      }

      // Save wallet address to Supabase if signed in
      if (user) {
        try {
          await supabase
            .from('workers')
            .update({ wallet_address: address })
            .eq('id', user.id);
        } catch (dbErr) {
          console.warn('Failed to update wallet address in database:', dbErr);
        }
      }

      return address;
    } catch (err) {
      console.error('Wallet connection error:', err);
      throw err;
    } finally {
      setIsConnecting(false);
    }
  }, [user]);

  const refreshBalance = useCallback(async () => {
    const ethereum = getMetaMaskProvider();
    if (!walletAddress || !ethereum) return;
    try {
      const balanceHex = await ethereum.request({
        method: 'eth_getBalance',
        params: [walletAddress, 'latest'],
      });
      setBalance(formatEther(balanceHex));
    } catch (err) {
      console.warn('Refresh balance error:', err);
    }
  }, [walletAddress]);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        balance,
        isConnected: !!walletAddress,
        isConnecting,
        connectWallet,
        refreshBalance,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}

