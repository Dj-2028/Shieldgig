import { motion } from 'framer-motion';

/**
 * Reusable card that renders AI-generated explanation text in a readable format.
 * Used for premium explanations and claim verification reasoning.
 */
export default function PremiumExplainer({ explanation, title = 'AI Insight' }) {
  if (!explanation) return null;

  return (
    <motion.div
      className="explainer-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <div className="explainer-card__header">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <path d="M12 16v-4"/>
          <path d="M12 8h.01"/>
        </svg>
        <span>{title}</span>
      </div>
      <p className="explainer-card__text">{explanation}</p>
    </motion.div>
  );
}
