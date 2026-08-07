import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import Navbar from '../components/Navbar';
import PremiumCard from '../components/PremiumCard';
import CoverageStatus from '../components/CoverageStatus';
import ClaimHistoryList from '../components/ClaimHistoryList';

const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [policy, setPolicy] = useState(null);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  // Realtime subscription for claim updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('claims-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'claims',
          filter: `worker_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setClaims((prev) => [payload.new, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setClaims((prev) =>
              prev.map((c) => (c.id === payload.new.id ? payload.new : c))
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch active policy (use maybeSingle to avoid error when no policy exists)
      const { data: policyData, error: policyErr } = await supabase
        .from('policies')
        .select('*')
        .eq('worker_id', user.id)
        .eq('status', 'active')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!policyErr) {
        setPolicy(policyData);
      }

      // Fetch claims
      const { data: claimsData } = await supabase
        .from('claims')
        .select('*')
        .eq('worker_id', user.id)
        .order('created_at', { ascending: false });

      setClaims(claimsData || []);
    } catch (err) {
      console.error('Dashboard data fetch error:', err);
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
            <p>Loading your dashboard...</p>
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
          className="dashboard"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <div className="dashboard__header">
            <h2>Welcome back! 👋</h2>
            <motion.button
              className="btn btn--primary"
              onClick={() => navigate('/claim/new')}
              whileTap={{ scale: 0.97 }}
              whileHover={{ scale: 1.02 }}
            >
              + File a Claim
            </motion.button>
          </div>

          {!policy && (
            <motion.div
              className="form-message form-message--success"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ marginBottom: 'var(--space-lg)', textAlign: 'center' }}
            >
              No active policy yet.{' '}
              <a href="/onboarding" style={{ fontWeight: 600 }}>
                Complete onboarding
              </a>{' '}
              to get your AI-calculated premium!
            </motion.div>
          )}

          <div className="dashboard__grid">
            <div className="dashboard__col">
              <PremiumCard policy={policy} />
              <ClaimHistoryList claims={claims} />
            </div>
            <div className="dashboard__col">
              <CoverageStatus policy={policy} />
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
}
