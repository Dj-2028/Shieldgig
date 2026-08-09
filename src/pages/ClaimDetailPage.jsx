import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import PremiumExplainer from '../components/PremiumExplainer';
import { Alert, AlertTitle, AlertDescription } from '../components/ui/Alert';

const CLAIM_TYPE_LABELS = {
  accident: '🚗 Accident',
  breakdown: '🔧 Vehicle Breakdown',
  extreme_weather: '🌧️ Extreme Weather',
};

function getAlertConfig(status, aiReason, stage2Reason) {
  const reason =
    aiReason ||
    stage2Reason ||
    (status === 'verified' || status === 'paid'
      ? 'Photo evidence matches claim type and weather data confirms conditions on this date.'
      : status === 'pending_review'
      ? 'The photo shows possible damage, but image quality made it hard to confirm with full confidence — this claim has been flagged for manual review.'
      : status === 'rejected'
      ? 'The uploaded photo does not show damage consistent with a breakdown or accident claim.'
      : status === 'analyzing' || status === 'pending'
      ? 'AI is reviewing your claim and evidence now...'
      : 'We are reviewing your claim and evidence.');

  if (status === 'verified' || status === 'paid') {
    return {
      variant: 'success',
      title: 'Claim Verified',
      reason,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}>
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
    };
  }

  if (status === 'pending_review') {
    return {
      variant: 'info',
      title: 'Flagged for Manual Review',
      reason,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      ),
    };
  }

  if (status === 'analyzing' || status === 'pending') {
    return {
      variant: 'info',
      title: 'Analyzing Evidence',
      reason: 'AI is reviewing your claim and evidence now...',
      icon: <div className="loading-spinner loading-spinner--sm" style={{ flexShrink: 0, marginTop: '2px' }} />,
    };
  }

  if (status === 'rejected') {
    return {
      variant: 'destructive',
      title: 'Claim Not Verified',
      reason,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}>
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </svg>
      ),
    };
  }

  return {
    variant: 'default',
    title: 'Claim Status',
    reason,
    icon: null,
  };
}

export default function ClaimDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [claim, setClaim] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    if (user && id) {
      fetchClaim();
    }
  }, [user, id]);

  // Realtime subscription for claim updates
  useEffect(() => {
    if (!user || !id) return;

    const channel = supabase
      .channel(`claim-${id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'claims',
          filter: `id=eq.${id}`,
        },
        (payload) => {
          setClaim(payload.new);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user, id]);

  const fetchClaim = async () => {
    setLoading(true);
    setFetchError('');

    try {
      const { data, error } = await supabase
        .from('claims')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        console.error('Claim fetch error:', error);
        setFetchError('Could not load claim. ' + (error.message || ''));
        setLoading(false);
        return;
      }

      if (!data) {
        setFetchError('Claim not found.');
        setLoading(false);
        return;
      }

      setClaim(data);
    } catch (err) {
      console.error('Claim fetch error:', err);
      setFetchError(err.message || 'Failed to load claim.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="page-container">
          <div className="dashboard-loading">
            <div className="loading-spinner" />
            <p>Loading claim details...</p>
          </div>
        </div>
      </>
    );
  }

  if (fetchError || !claim) {
    return (
      <>
        <Navbar />
        <div className="page-container">
          <div className="dashboard-loading">
            <p style={{ color: 'var(--color-rejected)' }}>
              {fetchError || 'Claim not found.'}
            </p>
            <button
              className="btn btn--ghost"
              onClick={() => navigate('/dashboard')}
            >
              ← Back to Dashboard
            </button>
          </div>
        </div>
      </>
    );
  }

  const stage2 = claim.stage2_result;
  const stage1 = claim.stage1_result;
  const confidence = stage2?.confidence;

  return (
    <>
      <Navbar />
      <div className="page-container">
        <motion.div
          className="claim-detail"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          {/* Back button */}
          <motion.button
            className="btn btn--ghost claim-detail__back"
            onClick={() => navigate('/dashboard')}
            whileTap={{ scale: 0.95 }}
          >
            ← Back to Dashboard
          </motion.button>

          {/* Header */}
          <div className="claim-detail__header">
            <div>
              <h2>Claim Details</h2>
              <span className="text-muted">ID: {claim.id.slice(0, 8)}...</span>
            </div>
            <AnimatePresence mode="wait">
              <StatusBadge key={claim.status} status={claim.status} size="lg" />
            </AnimatePresence>
          </div>

          {/* Reason Alert Banner - Rendered prominently for every status */}
          {(() => {
            const config = getAlertConfig(claim.status, claim.ai_reason, stage2?.reason);
            return (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                style={{ marginBottom: 'var(--space-lg)' }}
              >
                <Alert variant={config.variant}>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                    {config.icon}
                    <div>
                      <AlertTitle>{config.title}</AlertTitle>
                      <AlertDescription>{config.reason}</AlertDescription>
                    </div>
                  </div>
                </Alert>
              </motion.div>
            );
          })()}

          {/* Info grid */}
          <div className="claim-detail__grid">
            <div className="claim-detail__field">
              <span className="claim-detail__label">Type</span>
              <span className="claim-detail__value">
                {CLAIM_TYPE_LABELS[claim.type] || claim.type}
              </span>
            </div>
            <div className="claim-detail__field">
              <span className="claim-detail__label">Date</span>
              <span className="claim-detail__value">
                {new Date(claim.claim_date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
            <div className="claim-detail__field">
              <span className="claim-detail__label">Location</span>
              <span className="claim-detail__value">
                📍 {claim.location || 'Not specified'}
              </span>
            </div>
            <div className="claim-detail__field">
              <span className="claim-detail__label">Filed On</span>
              <span className="claim-detail__value">
                {new Date(claim.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="card claim-detail__description">
            <div className="card__header">
              <h3>Description</h3>
            </div>
            <div className="card__body">
              <p>{claim.description}</p>
            </div>
          </div>

          {/* Photo Evidence */}
          {claim.photo_url && (
            <motion.div
              className="card claim-detail__photo-card"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
            >
              <div className="card__header">
                <h3>📷 Photo Evidence</h3>
              </div>
              <div className="card__body">
                <img
                  src={claim.photo_url}
                  alt="Claim evidence"
                  className="claim-detail__photo"
                />
              </div>
            </motion.div>
          )}

          {/* AI Verification Result */}
          {(claim.ai_reason || stage2?.reason) && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
            >
              <PremiumExplainer
                explanation={stage2?.reason || claim.ai_reason}
                title={
                  claim.status === 'verified' || claim.status === 'paid'
                    ? '✅ AI Verification — Approved'
                    : claim.status === 'pending_review'
                    ? '🔎 AI Verification — Under Review'
                    : '❌ AI Verification — Rejected'
                }
              />
            </motion.div>
          )}

          {/* Confidence Score */}
          {confidence != null && (
            <motion.div
              className="card claim-detail__confidence"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.25 }}
            >
              <div className="card__header">
                <h3>🎯 Confidence Score</h3>
              </div>
              <div className="card__body">
                <div className="confidence-bar">
                  <motion.div
                    className={`confidence-bar__fill ${
                      confidence >= 0.75
                        ? 'confidence-bar__fill--high'
                        : confidence >= 0.4
                        ? 'confidence-bar__fill--medium'
                        : 'confidence-bar__fill--low'
                    }`}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.round(confidence * 100)}%` }}
                    transition={{ duration: 0.8, delay: 0.4, ease: 'easeOut' }}
                  />
                </div>
                <span className="confidence-bar__label">
                  {Math.round(confidence * 100)}% confidence
                </span>
              </div>
            </motion.div>
          )}

          {/* Stage 1 Image Analysis Details */}
          {stage1 && (
            <motion.div
              className="card claim-detail__stage1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.3 }}
            >
              <div className="card__header">
                <h3>🔬 Image Analysis (Stage 1)</h3>
              </div>
              <div className="card__body">
                <div className="stage1-details">
                  <div className="stage1-details__row">
                    <span className="stage1-details__label">Evidence Found</span>
                    <span className="stage1-details__value">
                      {stage1.evidence_found ? '✅ Yes' : '❌ No'}
                    </span>
                  </div>
                  <div className="stage1-details__row">
                    <span className="stage1-details__label">Evidence Type</span>
                    <span className="stage1-details__value">
                      {stage1.evidence_type || 'N/A'}
                    </span>
                  </div>
                  <div className="stage1-details__row">
                    <span className="stage1-details__label">Description</span>
                    <span className="stage1-details__value">
                      {stage1.description || 'N/A'}
                    </span>
                  </div>
                  {stage1.suspicious_signals &&
                    stage1.suspicious_signals !== 'none' && (
                      <div className="stage1-details__row stage1-details__row--warning">
                        <span className="stage1-details__label">
                          ⚠️ Suspicious Signals
                        </span>
                        <span className="stage1-details__value">
                          {stage1.suspicious_signals}
                        </span>
                      </div>
                    )}
                </div>
              </div>
            </motion.div>
          )}

          {/* Pending Review message */}
          {claim.status === 'pending_review' && (
            <motion.div
              className="card claim-detail__review-card"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <div className="card__body" style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '2.5rem' }}>🔎</span>
                <p
                  style={{
                    color: 'var(--color-warning)',
                    fontWeight: 600,
                    marginTop: 'var(--space-sm)',
                  }}
                >
                  Under Manual Review
                </p>
                <p
                  className="text-muted"
                  style={{ marginTop: 'var(--space-xs)' }}
                >
                  Our AI has flagged this claim for additional review. A team
                  member will verify it shortly. You'll be notified when a
                  decision is made.
                </p>
              </div>
            </motion.div>
          )}

          {/* Analyzing state */}
          {claim.status === 'analyzing' && (
            <motion.div
              className="card"
              style={{ textAlign: 'center' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <div className="card__body">
                <div className="loading-spinner" />
                <p style={{ marginTop: 'var(--space-sm)' }}>
                  AI is currently analyzing your claim evidence...
                </p>
              </div>
            </motion.div>
          )}

          {/* Rejected message */}
          {claim.status === 'rejected' && (
            <motion.div
              className="card"
              style={{ textAlign: 'center', marginTop: 'var(--space-lg)' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <div className="card__body">
                <span style={{ fontSize: '2.5rem' }}>❌</span>
                <p
                  style={{
                    color: 'var(--color-rejected)',
                    fontWeight: 600,
                    marginTop: 'var(--space-sm)',
                  }}
                >
                  Claim Not Verified
                </p>
                <p
                  className="text-muted"
                  style={{ marginTop: 'var(--space-xs)' }}
                >
                  The AI could not verify this claim based on available
                  evidence.
                </p>
                <button
                  className="btn btn--ghost"
                  style={{ marginTop: 'var(--space-md)' }}
                  onClick={() => navigate('/dashboard')}
                >
                  ← Back to Dashboard
                </button>
              </div>
            </motion.div>
          )}

          {/* Payout section */}
          {claim.status === 'paid' && claim.tx_hash && (
            <motion.div
              className="card claim-detail__payout"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                type: 'spring',
                stiffness: 200,
                damping: 15,
                delay: 0.3,
              }}
            >
              <div className="card__header">
                <h3>💰 Payout Confirmed</h3>
              </div>
              <div className="card__body">
                <motion.div
                  className="claim-detail__checkmark"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 300,
                    damping: 10,
                    delay: 0.5,
                  }}
                >
                  ✅
                </motion.div>
                <p>Your payout has been sent to your wallet!</p>
                <a
                  href={`https://amoy.polygonscan.com/tx/${claim.tx_hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--outline claim-detail__tx-link"
                >
                  View on Block Explorer ↗
                </a>
                <p className="claim-detail__tx-hash text-muted">
                  TX: {claim.tx_hash.slice(0, 10)}...
                  {claim.tx_hash.slice(-8)}
                </p>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </>
  );
}
