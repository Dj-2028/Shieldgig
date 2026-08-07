import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWallet } from '../context/WalletContext';
import { supabase } from '../lib/supabase';
import { calculatePremium } from '../lib/gemini';
import WalletConnect from '../components/WalletConnect';
import EarningsChart from '../components/EarningsChart';
import PremiumExplainer from '../components/PremiumExplainer';

export default function OnboardingPage() {
  const { user } = useAuth();
  const { isConnected } = useWallet();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(0);
  const [earnings, setEarnings] = useState([]);
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const steps = [
    { title: 'Connect Wallet', icon: '👛' },
    { title: 'Review Earnings', icon: '📊' },
    { title: 'Get Premium', icon: '🛡️' },
  ];

  // Auto-advance to step 1 when wallet connects
  useEffect(() => {
    if (isConnected && currentStep === 0) {
      setCurrentStep(1);
    }
  }, [isConnected, currentStep]);

  // Fetch earnings on step 1
  useEffect(() => {
    if (currentStep === 1 && user) {
      fetchEarnings();
    }
  }, [currentStep, user]);

  const fetchEarnings = async () => {
    const { data, error: fetchErr } = await supabase
      .from('earnings')
      .select('*')
      .eq('worker_id', user.id)
      .order('date', { ascending: true });

    if (fetchErr) {
      setError('Failed to load earnings data.');
      return;
    }
    setEarnings(data || []);
  };

  const handleCalculatePremium = async () => {
    setLoading(true);
    setError('');
    try {
      const earningsArray = earnings.map((e) => parseFloat(e.amount));
      const result = await calculatePremium(earningsArray);

      // Save policy to Supabase
      const { data: policyData, error: insertErr } = await supabase
        .from('policies')
        .insert({
          worker_id: user.id,
          premium: result.premium,
          basis: result.basis,
          explanation: result.explanation,
          status: 'active',
        })
        .select()
        .single();

      if (insertErr) throw insertErr;

      setPolicy(policyData || result);
      setCurrentStep(2);
    } catch (err) {
      setError(err.message || 'Failed to calculate premium.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-page">
      <div className="onboarding-page__bg">
        <div className="login-page__orb login-page__orb--1" />
        <div className="login-page__orb login-page__orb--2" />
      </div>

      <motion.div
        className="onboarding-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="onboarding-card__title">Welcome to ShieldGig</h1>
        <p className="onboarding-card__subtitle">
          Let's set up your micro-insurance in 3 easy steps
        </p>

        {/* Step indicator */}
        <div className="steps-indicator">
          {steps.map((s, i) => (
            <div
              key={i}
              className={`steps-indicator__step ${
                i === currentStep ? 'steps-indicator__step--active' : ''
              } ${i < currentStep ? 'steps-indicator__step--done' : ''}`}
            >
              <span className="steps-indicator__icon">
                {i < currentStep ? '✅' : s.icon}
              </span>
              <span className="steps-indicator__label">{s.title}</span>
            </div>
          ))}
        </div>

        {/* Step content */}
        <div className="onboarding-card__content">
          {currentStep === 0 && (
            <motion.div
              className="onboarding-step"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <h2>Connect Your MetaMask Wallet</h2>
              <p className="text-muted">
                We'll use this wallet to send your insurance payouts directly —
                no middlemen, no delays.
              </p>
              <div className="onboarding-step__action">
                <WalletConnect />
              </div>
            </motion.div>
          )}

          {currentStep === 1 && (
            <motion.div
              className="onboarding-step"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <h2>Your Earnings History</h2>
              <p className="text-muted">
                We analyze your last 30 days of earnings to calculate a fair,
                personalized premium.
              </p>
              <EarningsChart earnings={earnings} />
              <motion.button
                className="btn btn--primary btn--full"
                onClick={handleCalculatePremium}
                disabled={loading || earnings.length === 0}
                whileTap={{ scale: 0.97 }}
              >
                {loading ? (
                  <>
                    <span className="loading-spinner loading-spinner--sm" />
                    AI is calculating your premium...
                  </>
                ) : (
                  '🤖 Calculate My Premium'
                )}
              </motion.button>
            </motion.div>
          )}

          {currentStep === 2 && policy && (
            <motion.div
              className="onboarding-step"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
            >
              <motion.div
                className="onboarding-premium-reveal"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
              >
                <span className="onboarding-premium-reveal__icon">🎉</span>
              </motion.div>
              <h2>Your Premium is Ready!</h2>
              <div className="onboarding-premium-amount">
                <span className="premium-card__currency">₹</span>
                <span className="premium-card__value">
                  {parseFloat(policy.premium).toFixed(2)}
                </span>
                <span className="premium-card__basis">/ {policy.basis}</span>
              </div>
              <PremiumExplainer
                explanation={policy.explanation}
                title="How we calculated this"
              />
              <motion.button
                className="btn btn--primary btn--full"
                onClick={() => navigate('/dashboard')}
                whileTap={{ scale: 0.97 }}
              >
                Go to Dashboard →
              </motion.button>
            </motion.div>
          )}
        </div>

        {error && (
          <motion.p
            className="form-message form-message--error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {error}
          </motion.p>
        )}
      </motion.div>
    </div>
  );
}
