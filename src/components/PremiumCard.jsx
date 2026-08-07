import { motion } from 'framer-motion';
import PremiumExplainer from './PremiumExplainer';
import StatusBadge from './StatusBadge';

/**
 * Dashboard card showing the worker's current premium, coverage status, and AI explanation.
 */
export default function PremiumCard({ policy }) {
  if (!policy) {
    return (
      <motion.div
        className="card premium-card premium-card--empty"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="card__header">
          <h3>Insurance Premium</h3>
        </div>
        <div className="card__body">
          <p className="text-muted">No active policy. Complete onboarding to get your premium calculated.</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="card premium-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="card__header">
        <h3>Insurance Premium</h3>
        <StatusBadge status={policy.status} size="sm" />
      </div>
      <div className="card__body">
        <div className="premium-card__amount">
          <span className="premium-card__currency">₹</span>
          <span className="premium-card__value">
            {parseFloat(policy.premium).toFixed(2)}
          </span>
          <span className="premium-card__basis">/ {policy.basis}</span>
        </div>
        <PremiumExplainer explanation={policy.explanation} title="Why this premium?" />
      </div>
    </motion.div>
  );
}
