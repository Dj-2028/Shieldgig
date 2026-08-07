import { motion } from 'framer-motion';

/**
 * Simple CSS bar chart showing 30-day earnings history.
 * Highlights income dips with a different color.
 */
export default function EarningsChart({ earnings }) {
  if (!earnings || earnings.length === 0) {
    return (
      <div className="earnings-chart earnings-chart--empty">
        <p className="text-muted">No earnings data available.</p>
      </div>
    );
  }

  const amounts = earnings.map((e) => e.amount);
  const maxAmount = Math.max(...amounts);
  const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;

  return (
    <motion.div
      className="earnings-chart"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div className="earnings-chart__header">
        <h4>Last {earnings.length} Days Earnings</h4>
        <span className="earnings-chart__avg">
          Avg: ₹{avgAmount.toFixed(0)}/day
        </span>
      </div>
      <div className="earnings-chart__bars">
        {earnings.map((entry, index) => {
          const height = maxAmount > 0 ? (entry.amount / maxAmount) * 100 : 0;
          const isDip = entry.amount < avgAmount * 0.6;

          return (
            <motion.div
              key={entry.id || index}
              className="earnings-chart__bar-wrapper"
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.3, delay: index * 0.02 }}
              title={`${new Date(entry.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}: ₹${entry.amount}`}
            >
              <div
                className={`earnings-chart__bar ${isDip ? 'earnings-chart__bar--dip' : ''}`}
                style={{ height: `${Math.max(height, 4)}%` }}
              />
            </motion.div>
          );
        })}
      </div>
      <div className="earnings-chart__legend">
        <span className="earnings-chart__legend-item">
          <span className="earnings-chart__legend-dot earnings-chart__legend-dot--normal" />
          Normal
        </span>
        <span className="earnings-chart__legend-item">
          <span className="earnings-chart__legend-dot earnings-chart__legend-dot--dip" />
          Income dip
        </span>
      </div>
    </motion.div>
  );
}
