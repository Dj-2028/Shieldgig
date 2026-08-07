import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWallet } from '../context/WalletContext';
import { supabase } from '../lib/supabase';
import { verifyClaim } from '../lib/gemini';
import { getWeatherForDate } from '../lib/weather';
import { geocodeLocation } from '../lib/geocoding';
import { payClaim } from '../lib/contract';
import Navbar from '../components/Navbar';

export default function ClaimFormPage() {
  const { user } = useAuth();
  const { walletAddress } = useWallet();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    type: 'extreme_weather',
    claim_date: new Date().toISOString().split('T')[0],
    location: '',
    description: '',
  });
  const [status, setStatus] = useState('idle'); // idle | submitting | verifying | paying | done | error
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      // Step 1: Create claim in Supabase
      setStatus('submitting');
      setStatusMessage('Creating your claim...');

      const { data: claim, error: insertErr } = await supabase
        .from('claims')
        .insert({
          worker_id: user.id,
          type: formData.type,
          claim_date: formData.claim_date,
          location: formData.location,
          description: formData.description,
          status: 'pending',
        })
        .select()
        .single();

      if (insertErr) throw insertErr;

      // Step 2: Gather evidence
      setStatus('verifying');
      setStatusMessage('🔍 AI is verifying your claim...');

      let weatherSummary = null;
      if (formData.type === 'extreme_weather' && formData.location) {
        setStatusMessage('🌦️ Checking weather data...');
        const geo = await geocodeLocation(formData.location);
        if (geo) {
          weatherSummary = await getWeatherForDate(
            geo.latitude,
            geo.longitude,
            formData.claim_date
          );
        }
      }

      // Fetch recent earnings for context
      const { data: recentEarnings } = await supabase
        .from('earnings')
        .select('amount')
        .eq('worker_id', user.id)
        .order('date', { ascending: false })
        .limit(7);

      const earningsArray = (recentEarnings || []).map((e) => parseFloat(e.amount));

      // Step 3: AI verification
      setStatusMessage('🤖 AI is analyzing evidence...');
      const verification = await verifyClaim(formData, weatherSummary, earningsArray);

      // Step 4: Update claim with verification result
      const newStatus = verification.verified ? 'verified' : 'rejected';
      await supabase
        .from('claims')
        .update({
          status: newStatus,
          ai_reason: verification.reason,
        })
        .eq('id', claim.id);

      // Step 5: If verified, trigger payout
      if (verification.verified && walletAddress) {
        setStatus('paying');
        setStatusMessage('💰 Sending payout to your wallet...');

        try {
          const payoutAmount = 0.001; // Small testnet amount for demo
          const { txHash } = await payClaim(walletAddress, payoutAmount);

          await supabase
            .from('claims')
            .update({
              status: 'paid',
              tx_hash: txHash,
            })
            .eq('id', claim.id);
        } catch (payErr) {
          console.error('Payout failed:', payErr);
          // Claim is still verified, just payout failed
          setStatusMessage(
            'Claim verified but payout failed. The tx can be retried.'
          );
        }
      }

      setStatus('done');
      setStatusMessage(
        verification.verified
          ? '✅ Claim verified and payout sent!'
          : '❌ Claim was not verified.'
      );

      // Navigate to claim detail after a brief pause
      setTimeout(() => {
        navigate(`/claim/${claim.id}`);
      }, 2000);
    } catch (err) {
      setStatus('error');
      setError(err.message || 'Something went wrong. Please try again.');
    }
  };

  const isProcessing = ['submitting', 'verifying', 'paying'].includes(status);

  return (
    <>
      <Navbar />
      <div className="page-container">
        <motion.div
          className="claim-form-page"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <h2 className="claim-form-page__title">File a New Claim</h2>
          <p className="text-muted">
            Describe what happened and our AI will verify your claim
            automatically.
          </p>

          <form className="claim-form" onSubmit={handleSubmit}>
            {/* Claim type */}
            <div className="form-group">
              <label className="form-label" htmlFor="claim-type">
                Claim Type
              </label>
              <select
                id="claim-type"
                name="type"
                className="form-select"
                value={formData.type}
                onChange={handleChange}
                disabled={isProcessing}
              >
                <option value="extreme_weather">🌧️ Extreme Weather</option>
                <option value="accident">🚗 Accident</option>
                <option value="breakdown">🔧 Vehicle Breakdown</option>
              </select>
            </div>

            {/* Date */}
            <div className="form-group">
              <label className="form-label" htmlFor="claim-date">
                Date of Incident
              </label>
              <input
                id="claim-date"
                type="date"
                name="claim_date"
                className="form-input"
                value={formData.claim_date}
                onChange={handleChange}
                disabled={isProcessing}
                required
              />
            </div>

            {/* Location */}
            <div className="form-group">
              <label className="form-label" htmlFor="claim-location">
                Location
              </label>
              <input
                id="claim-location"
                type="text"
                name="location"
                className="form-input"
                placeholder="e.g., Mumbai, Delhi, Bangalore"
                value={formData.location}
                onChange={handleChange}
                disabled={isProcessing}
                required
              />
            </div>

            {/* Description */}
            <div className="form-group">
              <label className="form-label" htmlFor="claim-description">
                What Happened?
              </label>
              <textarea
                id="claim-description"
                name="description"
                className="form-textarea"
                placeholder="Describe the incident in a few sentences..."
                rows={4}
                value={formData.description}
                onChange={handleChange}
                disabled={isProcessing}
                required
              />
            </div>

            {/* Status indicator */}
            {isProcessing && (
              <motion.div
                className="claim-form__status"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ duration: 0.3 }}
              >
                <div className="loading-spinner" />
                <p>{statusMessage}</p>
              </motion.div>
            )}

            {status === 'done' && (
              <motion.div
                className="claim-form__status claim-form__status--done"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              >
                <p>{statusMessage}</p>
              </motion.div>
            )}

            {error && (
              <motion.p
                className="form-message form-message--error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {error}
              </motion.p>
            )}

            <motion.button
              type="submit"
              className="btn btn--primary btn--full"
              disabled={isProcessing || status === 'done'}
              whileTap={{ scale: 0.97 }}
            >
              {isProcessing ? 'Processing...' : 'Submit Claim'}
            </motion.button>
          </form>
        </motion.div>
      </div>
    </>
  );
}
