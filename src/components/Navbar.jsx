import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import WalletConnect from './WalletConnect';

/**
 * Top navigation bar with glassmorphism effect.
 */
export default function Navbar() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <motion.nav
      className="navbar"
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      <div className="navbar__inner">
        <Link to="/dashboard" className="navbar__brand">
          <span className="navbar__logo">🛡️</span>
          <span className="navbar__title">ShieldGig</span>
        </Link>

        <div className="navbar__links">
          <Link
            to="/dashboard"
            className={`navbar__link ${location.pathname === '/dashboard' ? 'navbar__link--active' : ''}`}
          >
            Dashboard
          </Link>
          <Link
            to="/claim/new"
            className={`navbar__link ${location.pathname === '/claim/new' ? 'navbar__link--active' : ''}`}
          >
            File Claim
          </Link>
        </div>

        <div className="navbar__actions">
          <WalletConnect />
          <motion.button
            className="btn btn--ghost btn--sm"
            onClick={handleSignOut}
            whileTap={{ scale: 0.95 }}
          >
            Sign Out
          </motion.button>
        </div>
      </div>
    </motion.nav>
  );
}
