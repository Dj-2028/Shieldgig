import { useState } from 'react';
import { motion } from 'framer-motion';
import { useWallet } from '../context/WalletContext';

/**
 * MetaMask wallet connect button with animated feedback.
 * Shows connected address + balance when connected.
 */
export default function WalletConnect() {
  const { walletAddress, balance, isConnected, isConnecting, connectWallet } =
    useWallet();
  const [error, setError] = useState('');

  const handleConnect = async () => {
    setError('');
    try {
      await connectWallet();
    } catch (err) {
      setError(err.message || 'Failed to connect MetaMask wallet.');
    }
  };

  const shortenAddress = (addr) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : '';

  if (isConnected) {
    return (
      <motion.div
        className="wallet-info"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="wallet-info__address">
          <span className="wallet-info__dot" />
          {shortenAddress(walletAddress)}
        </div>
        {balance && (
          <div className="wallet-info__balance">
            {parseFloat(balance).toFixed(4)} MATIC
          </div>
        )}
      </motion.div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', width: '100%' }}>
      <motion.button
        className="btn btn--primary wallet-connect-btn"
        onClick={handleConnect}
        disabled={isConnecting}
        whileTap={{ scale: 0.97 }}
        whileHover={{ scale: 1.02 }}
      >
        {isConnecting ? (
          <>
            <span className="loading-spinner loading-spinner--sm" />
            Connecting...
          </>
        ) : (
          <>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M17.5 7.5V5C17.5 4.33696 17.2366 3.70107 16.7678 3.23223C16.2989 2.76339 15.663 2.5 15 2.5H5C4.33696 2.5 3.70107 2.76339 3.23223 3.23223C2.76339 3.70107 2.5 4.33696 2.5 5V15C2.5 15.663 2.76339 16.2989 3.23223 16.7678C3.70107 17.2366 4.33696 17.5 5 17.5H15C15.663 17.5 16.2989 17.2366 16.7678 16.7678C17.2366 16.2989 17.5 15.663 17.5 15V12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M18.75 10C18.75 9.66848 18.6183 9.35054 18.3839 9.11612C18.1495 8.8817 17.8315 8.75 17.5 8.75H14.375C13.8777 8.75 13.4008 8.94754 13.0492 9.29917C12.6975 9.65081 12.5 10.1277 12.5 10.625V10.625C12.5 11.1223 12.6975 11.5992 13.0492 11.9508C13.4008 12.3025 13.8777 12.5 14.375 12.5H17.5C17.8315 12.5 18.1495 12.3683 18.3839 12.1339C18.6183 11.8995 18.75 11.5815 18.75 11.25V10Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Connect Wallet
          </>
        )}
      </motion.button>
      {error && (
        <p style={{ color: 'var(--color-rejected)', fontSize: '0.8rem', marginTop: '4px' }}>
          {error}
        </p>
      )}
    </div>
  );
}
