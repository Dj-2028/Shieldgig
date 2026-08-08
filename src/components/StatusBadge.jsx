import { motion } from 'framer-motion';

const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    className: 'status-badge--pending',
    icon: '⏳',
  },
  analyzing: {
    label: 'Analyzing',
    className: 'status-badge--verifying',
    icon: '🤖',
  },
  verifying: {
    label: 'Verifying',
    className: 'status-badge--verifying',
    icon: '🔍',
  },
  verified: {
    label: 'Verified',
    className: 'status-badge--verified',
    icon: '✅',
  },
  pending_review: {
    label: 'Under Review',
    className: 'status-badge--pending-review',
    icon: '🔎',
  },
  rejected: {
    label: 'Rejected',
    className: 'status-badge--rejected',
    icon: '❌',
  },
  paid: {
    label: 'Paid',
    className: 'status-badge--paid',
    icon: '💰',
  },
  active: {
    label: 'Active',
    className: 'status-badge--verified',
    icon: '🛡️',
  },
  inactive: {
    label: 'Inactive',
    className: 'status-badge--rejected',
    icon: '⚠️',
  },
};

/**
 * Color-coded animated status badge.
 * @param {{ status: string, size?: 'sm' | 'md' | 'lg' }} props
 */
export default function StatusBadge({ status, size = 'md' }) {
  const config = STATUS_CONFIG[status] || {
    label: status,
    className: 'status-badge--pending',
    icon: '❓',
  };

  return (
    <motion.span
      layout
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.8, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={`status-badge status-badge--${size} ${config.className}`}
    >
      <span className="status-badge__icon">{config.icon}</span>
      <span className="status-badge__label">{config.label}</span>
    </motion.span>
  );
}
