import { motion } from 'framer-motion';
import StatusBadge from './StatusBadge';

/**
 * Coverage status display — shows whether the worker's policy is active.
 */
export default function CoverageStatus({ policy }) {
  const isActive = policy?.status === 'active';

  return (
    <motion.div
      className="card coverage-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.05 }}
    >
      <div className="card__header">
        <h3>Coverage Status</h3>
      </div>
      <div className="card__body coverage-card__body">
        <StatusBadge status={isActive ? 'active' : 'inactive'} size="lg" />
        <p className="coverage-card__desc">
          {isActive
            ? 'You are covered! File a claim anytime if something happens.'
            : 'Your coverage is inactive. Please complete onboarding to activate.'}
        </p>
        {isActive && (
          <div className="coverage-card__details">
            <div className="coverage-card__detail">
              <span className="text-muted">Covers</span>
              <span>Accidents • Breakdowns • Extreme Weather</span>
            </div>
            <div className="coverage-card__detail">
              <span className="text-muted">Payout</span>
              <span>Automatic via Smart Contract</span>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
