import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import PremiumExplainer from '../components/PremiumExplainer';

const CLAIM_TYPE_LABELS = {
  accident: '🚗 Accident',
  breakdown: '🔧 Vehicle Breakdown',
  extreme_weather: '🌧️ Extreme Weather',
};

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

          {/* AI Reasoning */}
          {claim.ai_reason && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
            >
              <PremiumExplainer
                explanation={claim.ai_reason}
                title={
                  claim.status === 'verified' || claim.status === 'paid'
                    ? '✅ AI Verification — Approved'
                    : '❌ AI Verification — Rejected'
                }
              />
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
                <p style={{ color: 'var(--color-rejected)', fontWeight: 600, marginTop: 'var(--space-sm)' }}>
                  Claim Not Verified
                </p>
                <p className="text-muted" style={{ marginTop: 'var(--space-xs)' }}>
                  The AI could not verify this claim based on available evidence.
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
              transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.3 }}
            >
              <div className="card__header">
                <h3>💰 Payout Confirmed</h3>
              </div>
              <div className="card__body">
                <motion.div
                  className="claim-detail__checkmark"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 10, delay: 0.5 }}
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
                  TX: {claim.tx_hash.slice(0, 10)}...{claim.tx_hash.slice(-8)}
                </p>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </>
  );
}
