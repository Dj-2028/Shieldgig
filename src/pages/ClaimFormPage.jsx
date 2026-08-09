import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWallet } from '../context/WalletContext';
import { supabase } from '../lib/supabase';
import { verifyClaimTwoStage } from '../lib/gemini';
import { getWeatherForDate } from '../lib/weather';
import { geocodeLocation } from '../lib/geocoding';
import { payClaim } from '../lib/contract';
import {
  fileToBase64,
  hashImageFile,
  checkDuplicateImage,
  uploadClaimPhoto,
} from '../lib/imageUtils';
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
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [status, setStatus] = useState('idle');
  // idle | submitting | uploading | analyzing | paying | done | error
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');

  const requiresPhoto =
    formData.type === 'accident' || formData.type === 'breakdown';

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const url = URL.createObjectURL(file);
      setPhotoPreview(url);
    } else {
      setPhotoFile(null);
      setPhotoPreview(null);
    }
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validate photo requirement
    if (requiresPhoto && !photoFile) {
      setError('Photo evidence is required for accident and breakdown claims.');
      return;
    }

    let createdClaimId = null;
    try {
      // ─── Step 1: Create claim in Supabase ─────────────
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
          status: 'analyzing',
          ai_reason: 'AI is reviewing your claim and evidence now...',
        })
        .select()
        .single();

      if (insertErr) throw insertErr;
      createdClaimId = claim.id;

      // ─── Step 2: Photo processing ─────────────────────
      let imageBase64 = null;
      let mimeType = null;
      let photoHash = null;

      if (photoFile) {
        setStatus('uploading');
        setStatusMessage('📷 Processing photo evidence...');

        // Compute hash for duplicate detection
        photoHash = await hashImageFile(photoFile);

        // Check for duplicate
        setStatusMessage('🔎 Checking for duplicate images...');
        const { isDuplicate } = await checkDuplicateImage(
          photoHash,
          user.id
        );

        if (isDuplicate) {
          const dupReason =
            'This photo matches one already submitted in a previous claim, so it could not be accepted as new evidence.';
          // Auto-reject — duplicate image
          await supabase
            .from('claims')
            .update({
              status: 'rejected',
              photo_hash: photoHash,
              ai_reason: dupReason,
              stage2_result: {
                verified: false,
                reason: dupReason,
                confidence: 0,
              },
            })
            .eq('id', claim.id);

          setStatus('done');
          setStatusMessage(
            '❌ Claim rejected: Duplicate image detected.'
          );
          setTimeout(() => navigate(`/claim/${claim.id}`), 2000);
          return;
        }

        // Upload photo to Supabase Storage
        setStatusMessage('📤 Uploading photo...');
        let photoUrl = null;
        try {
          photoUrl = await uploadClaimPhoto(photoFile, claim.id);
        } catch (uploadErr) {
          console.warn('Photo upload to storage failed:', uploadErr);
          // Continue without storage URL — we still have base64 for Gemini
        }

        // Save photo metadata
        await supabase
          .from('claims')
          .update({
            photo_url: photoUrl,
            photo_hash: photoHash,
          })
          .eq('id', claim.id);

        // Convert to base64 for Gemini
        imageBase64 = await fileToBase64(photoFile);
        mimeType = photoFile.type || 'image/jpeg';
      }

      // ─── Step 3: Update status to analyzing ───────────
      setStatus('analyzing');
      await supabase
        .from('claims')
        .update({
          status: 'analyzing',
          ai_reason: 'AI is reviewing your claim and evidence now...',
        })
        .eq('id', claim.id);

      // ─── Step 4: Gather weather data ──────────────────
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

      // ─── Step 5: Two-stage AI verification ────────────
      setStatusMessage('🤖 AI is analyzing evidence...');

      let verificationResult;
      try {
        verificationResult = await verifyClaimTwoStage(
          formData,
          weatherSummary,
          imageBase64,
          mimeType
        );
      } catch (aiErr) {
        console.error('AI verification failed completely:', aiErr);
        const apiErrorReason =
          "We hit a temporary issue reviewing your claim automatically — it's been queued for manual review";
        await supabase
          .from('claims')
          .update({
            status: 'pending_review',
            ai_reason: apiErrorReason,
            stage2_result: {
              verified: false,
              reason: apiErrorReason,
              confidence: 0.5,
            },
          })
          .eq('id', claim.id);

        setStatus('done');
        setStatusMessage("🔎 Claim queued for manual review.");
        setTimeout(() => navigate(`/claim/${claim.id}`), 2000);
        return;
      }

      const { stage1, stage2 } = verificationResult;

      setStatusMessage('🤖 AI analysis complete. Applying decision...');

      // ─── Step 6: Apply threshold logic ────────────────
      let newStatus;
      let finalReason = stage2?.reason;

      if (stage2.verified && stage2.confidence >= 0.75) {
        newStatus = 'verified';
        if (!finalReason) {
          finalReason =
            'Photo evidence matches claim type and weather data confirms conditions on this date.';
        }
      } else if (stage2.confidence >= 0.4) {
        newStatus = 'pending_review';
        if (!finalReason) {
          finalReason =
            'The photo shows possible damage, but image quality made it hard to confirm with full confidence — this claim has been flagged for manual review.';
        }
      } else {
        newStatus = 'rejected';
        if (!finalReason) {
          finalReason =
            'The uploaded photo does not show damage consistent with a breakdown or accident claim.';
        }
      }

      // Save updated result
      stage2.reason = finalReason;

      await supabase
        .from('claims')
        .update({
          status: newStatus,
          ai_reason: finalReason,
          stage1_result: stage1,
          stage2_result: stage2,
        })
        .eq('id', claim.id);

      // ─── Step 7: If verified, trigger payout ──────────
      if (newStatus === 'verified' && walletAddress) {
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
          setStatusMessage(
            'Claim verified but payout failed. The tx can be retried.'
          );
        }
      }

      // ─── Step 8: Done ─────────────────────────────────
      setStatus('done');
      if (newStatus === 'verified' || newStatus === 'paid') {
        setStatusMessage('✅ Claim verified and payout sent!');
      } else if (newStatus === 'pending_review') {
        setStatusMessage(
          "🔎 Claim is under manual review. We'll update you soon."
        );
      } else {
        setStatusMessage('❌ Claim was not verified.');
      }

      setTimeout(() => navigate(`/claim/${claim.id}`), 2000);
    } catch (err) {
      console.error('Submission error:', err);
      if (createdClaimId) {
        const errorReason =
          "We hit a temporary issue reviewing your claim automatically — it's been queued for manual review";
        await supabase
          .from('claims')
          .update({
            status: 'pending_review',
            ai_reason: errorReason,
            stage2_result: {
              verified: false,
              reason: errorReason,
              confidence: 0.5,
            },
          })
          .eq('id', createdClaimId);
      }
      setStatus('error');
      setError(err.message || 'Something went wrong. Please try again.');
    }
  };

  const isProcessing = ['submitting', 'uploading', 'analyzing', 'paying'].includes(
    status
  );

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
            Describe what happened and our AI will verify your claim with
            photo evidence analysis.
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

            {/* Photo upload */}
            <div className="form-group">
              <label className="form-label" htmlFor="claim-photo">
                📷 Photo Evidence{' '}
                {requiresPhoto ? (
                  <span className="form-label__required">(Required)</span>
                ) : (
                  <span className="form-label__optional">(Optional)</span>
                )}
              </label>
              <p className="form-hint">
                {requiresPhoto
                  ? 'Upload a clear photo of the damage or incident. This is required for accident and breakdown claims.'
                  : 'You may optionally attach a photo. Weather claims are verified using weather data.'}
              </p>

              {!photoPreview ? (
                <label className="photo-upload-area" htmlFor="claim-photo">
                  <input
                    id="claim-photo"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="photo-upload-area__input"
                    onChange={handlePhotoChange}
                    disabled={isProcessing}
                  />
                  <div className="photo-upload-area__content">
                    <span className="photo-upload-area__icon">📸</span>
                    <span className="photo-upload-area__text">
                      Tap to take or select a photo
                    </span>
                    <span className="photo-upload-area__subtext">
                      JPG, PNG, WEBP — max 10MB
                    </span>
                  </div>
                </label>
              ) : (
                <motion.div
                  className="photo-preview"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                >
                  <img
                    src={photoPreview}
                    alt="Claim evidence preview"
                    className="photo-preview__image"
                  />
                  <button
                    type="button"
                    className="photo-preview__remove"
                    onClick={removePhoto}
                    disabled={isProcessing}
                    title="Remove photo"
                  >
                    ✕
                  </button>
                  <span className="photo-preview__name">
                    {photoFile?.name}
                  </span>
                </motion.div>
              )}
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
