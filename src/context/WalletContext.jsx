import { createContext, useContext, useState, useCallback } from 'react';
import { formatEther } from 'ethers';
import { switchToAmoy } from '../lib/contract';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const { user } = useAuth();
  const [walletAddress, setWalletAddress] = useState(null);
  const [balance, setBalance] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);

  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      throw new Error('Please install MetaMask to connect your wallet.');
    }

    setIsConnecting(true);
    try {
      // Request accounts first
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts',
      });

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found. Please unlock MetaMask.');
      }

      const address = accounts[0];
      setWalletAddress(address);

      // Try switching to Polygon Amoy (graceful if already on Amoy)
      try {
        await switchToAmoy();
      } catch (chainErr) {
        console.warn('Network switch warning:', chainErr);
      }

      // Fetch balance
      try {
        const balanceHex = await window.ethereum.request({
          method: 'eth_getBalance',
          params: [address, 'latest'],
        });
        setBalance(formatEther(balanceHex));
      } catch (balErr) {
        console.warn('Could not fetch balance:', balErr);
      }

      // Save wallet address to Supabase
      if (user) {
        await supabase
          .from('workers')
          .update({ wallet_address: address })
          .eq('id', user.id);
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
    if (!walletAddress || !window.ethereum) return;
    const balanceHex = await window.ethereum.request({
      method: 'eth_getBalance',
      params: [walletAddress, 'latest'],
    });
    setBalance(formatEther(balanceHex));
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
