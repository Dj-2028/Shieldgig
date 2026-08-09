import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import StatusBadge from './StatusBadge';

const CLAIM_TYPE_LABELS = {
  accident: '🚗 Accident',
  breakdown: '🔧 Breakdown',
  extreme_weather: '🌧️ Extreme Weather',
};

/**
 * List of claim items with animated entrance and status badges.
 */
export default function ClaimHistoryList({ claims }) {
  const navigate = useNavigate();

  if (!claims || claims.length === 0) {
    return (
      <motion.div
        className="card claims-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <div className="card__header">
          <h3>Claim History</h3>
        </div>
        <div className="card__body">
          <p className="text-muted text-center">
            No claims yet. File your first claim when you need to.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="card claims-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.1 }}
    >
      <div className="card__header">
        <h3>Claim History</h3>
        <span className="claims-card__count">{claims.length} claim{claims.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="card__body claims-card__list">
        <AnimatePresence mode="popLayout">
          {claims.map((claim, index) => {
            const fullReason =
              claim.ai_reason ||
              claim.stage2_result?.reason ||
              (claim.status === 'verified' || claim.status === 'paid'
                ? 'Photo evidence matches claim type and weather data confirms conditions on this date.'
                : claim.status === 'pending_review'
                ? 'Photo shows possible evidence; flagged for manual review.'
                : claim.status === 'rejected'
                ? 'Evidence does not match claim requirements.'
                : claim.status === 'analyzing'
                ? 'AI is reviewing your claim and evidence now...'
                : 'Claim submitted.');

            const truncatedReason =
              fullReason.length > 60 ? fullReason.slice(0, 60).trim() + '...' : fullReason;

            return (
              <motion.div
                key={claim.id}
                className="claim-item"
                onClick={() => navigate(`/claim/${claim.id}`)}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2, delay: index * 0.05 }}
                whileHover={{ scale: 1.01, backgroundColor: 'rgba(255,255,255,0.05)' }}
                whileTap={{ scale: 0.99 }}
              >
                <div className="claim-item__top">
                  <div className="claim-item__info">
                    <span className="claim-item__type">
                      {CLAIM_TYPE_LABELS[claim.type] || claim.type}
                    </span>
                    <span className="claim-item__date">
                      {new Date(claim.claim_date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    {claim.location && (
                      <span className="claim-item__location">📍 {claim.location}</span>
                    )}
                  </div>
                  <StatusBadge status={claim.status} size="sm" />
                </div>

                <div className="claim-item__reason-row">
                  <span className="claim-item__reason-text">{truncatedReason}</span>
                  <span className="claim-item__view-link">view details →</span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
