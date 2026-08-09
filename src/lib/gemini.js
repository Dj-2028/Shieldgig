const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

const FRAUD_SYSTEM_INSTRUCTION =
  'You are a strict insurance fraud reviewer for a gig-worker micro-insurance platform called ShieldGig. Your default assumption is that every claim is FALSE unless the evidence clearly, specifically, and unambiguously proves otherwise. Never approve based on assumption. If evidence is generic, unclear, or could apply to any situation, reject it. Always respond in valid JSON only, no markdown, no extra text.';

/**
 * Parse Gemini's text response into a JSON object.
 * Handles both raw JSON and markdown-fenced responses.
 */
function parseGeminiJSON(text) {
  const cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Send a text-only prompt to Gemini and parse the JSON response.
 * Retries with exponential backoff on rate-limit (429) errors.
 * @param {string} prompt
 * @param {string} [systemInstruction] - Optional system instruction
 */
async function callGemini(prompt, systemInstruction) {
  if (!GEMINI_API_KEY) {
    throw new Error('VITE_GEMINI_API_KEY is not set in .env');
  }

  const MAX_RETRIES = 3;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const requestBody = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    };

    if (systemInstruction) {
      requestBody.systemInstruction = {
        parts: [{ text: systemInstruction }],
      };
    }

    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (response.status === 429 && attempt < MAX_RETRIES) {
      const waitMs = Math.pow(2, attempt + 1) * 1000;
      console.warn(`Gemini rate limited (429). Retrying in ${waitMs / 1000}s... (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${err}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    return parseGeminiJSON(text);
  }

  throw new Error('Gemini API rate limit exceeded after multiple retries. Please wait a minute and try again.');
}

/**
 * Send a multimodal prompt (image + text) to Gemini and parse the JSON response.
 * @param {string} imageBase64 - Base64-encoded image data
 * @param {string} mimeType - e.g. "image/jpeg"
 * @param {string} textPrompt - The text portion of the prompt
 * @param {string} [systemInstruction] - Optional system instruction
 */
async function callGeminiMultimodal(imageBase64, mimeType, textPrompt, systemInstruction) {
  if (!GEMINI_API_KEY) {
    throw new Error('VITE_GEMINI_API_KEY is not set in .env');
  }

  const MAX_RETRIES = 3;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const requestBody = {
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            { text: textPrompt },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    };

    if (systemInstruction) {
      requestBody.systemInstruction = {
        parts: [{ text: systemInstruction }],
      };
    }

    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (response.status === 429 && attempt < MAX_RETRIES) {
      const waitMs = Math.pow(2, attempt + 1) * 1000;
      console.warn(`Gemini multimodal rate limited (429). Retrying in ${waitMs / 1000}s... (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${err}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('Empty response from Gemini (multimodal)');
    }

    return parseGeminiJSON(text);
  }

  throw new Error('Gemini API rate limit exceeded after multiple retries. Please wait a minute and try again.');
}

// ─── STAGE 1: Blind Image Analysis ────────────────────────────

const STAGE1_PROMPT = `Analyze the attached image only. Do not assume any context about what it is supposed to show. Describe factually: 1) what is visible (objects, damage, setting, condition), 2) whether there is visible evidence consistent with a vehicle accident, vehicle breakdown, or extreme weather damage, 3) any signs the image might be a stock photo, screenshot, reused image, or unrelated to a real-time incident (watermarks, low resolution, inconsistent lighting/shadows, no context clues).
Respond ONLY in this JSON format:
{ "evidence_found": boolean, "evidence_type": "accident|breakdown|weather_damage|none|unclear", "description": "1-3 sentence factual description", "suspicious_signals": "string or 'none'" }`;

/**
 * Stage 1: Blind image analysis — sends ONLY the image, no claim text.
 * @param {string} imageBase64
 * @param {string} mimeType
 * @returns {Promise<{ evidence_found: boolean, evidence_type: string, description: string, suspicious_signals: string }>}
 */
export async function verifyClaimStage1(imageBase64, mimeType) {
  return await callGeminiMultimodal(
    imageBase64,
    mimeType,
    STAGE1_PROMPT,
    FRAUD_SYSTEM_INSTRUCTION
  );
}

// ─── STAGE 2: Cross-check Claim Against Stage 1 ───────────────

/**
 * Stage 2: Cross-check the claim text against Stage 1's blind analysis.
 * @param {{ type: string, claim_date: string, location: string, description: string }} claimData
 * @param {object} stage1Result - Stage 1 JSON output
 * @param {string|null} weatherSummary
 * @returns {Promise<{ verified: boolean, reason: string, confidence: number }>}
 */
export async function verifyClaimStage2(claimData, stage1Result, weatherSummary) {
  const weatherSection = weatherSummary || 'N/A';

  const prompt = `Claim submitted by worker: claim type: ${claimData.type}, claim date: ${claimData.claim_date}, location: ${claimData.location}, worker's description: '${claimData.description}'.
Independent image analysis (generated without seeing the claim text): ${JSON.stringify(stage1Result)}
Weather data for claimed date/location (if applicable): ${weatherSection}
Determine if the image evidence and weather data genuinely and specifically support THIS claim, not just a generic similar-sounding incident. Reject if evidence_found is false, evidence_type doesn't match claim type, suspicious_signals indicates reuse/staging, weather data doesn't match for weather claims, or there is any meaningful doubt.
IMPORTANT: You MUST include a non-empty, clear "reason" in plain English (not technical/JSON-speak) explaining the exact decision to the worker — e.g. "The photo shows clear vehicle damage matching a collision, and the timing lines up with your claim" or "The image does not show any visible damage consistent with a breakdown, so this claim could not be verified."
Respond ONLY in this JSON format:
{ "verified": boolean, "reason": "non-empty plain-English explanation for the worker", "confidence": number between 0 and 1 }`;

  let res;
  try {
    res = await callGemini(prompt, FRAUD_SYSTEM_INSTRUCTION);
  } catch (err) {
    console.warn('Stage 2 call failed on first attempt:', err);
  }

  // If Stage 2 returns an empty or missing reason, treat as parsing error and retry once
  if (!res || !res.reason || typeof res.reason !== 'string' || !res.reason.trim()) {
    console.warn('Stage 2 returned empty or missing reason. Retrying call once...');
    try {
      res = await callGemini(prompt, FRAUD_SYSTEM_INSTRUCTION);
    } catch (retryErr) {
      console.error('Stage 2 retry failed:', retryErr);
    }
  }

  if (!res || typeof res !== 'object') res = {};

  if (!res.reason || typeof res.reason !== 'string' || !res.reason.trim()) {
    res.reason = "We couldn't verify this claim due to insufficient evidence.";
  }

  if (typeof res.verified !== 'boolean') {
    res.verified = false;
  }

  if (typeof res.confidence !== 'number') {
    res.confidence = 0.5;
  }

  return res;
}

// ─── ORCHESTRATED TWO-STAGE VERIFICATION ──────────────────────

/**
 * Full two-stage claim verification.
 *
 * For claims WITH a photo (accident/breakdown):
 *   Stage 1: Blind image analysis
 *   Stage 2: Cross-check claim text against Stage 1 output + weather data
 *
 * For claims WITHOUT a photo (extreme_weather):
 *   Skips Stage 1, runs a weather-focused text-only verification as Stage 2
 *
 * @param {{ type: string, claim_date: string, location: string, description: string }} claimData
 * @param {string|null} weatherSummary
 * @param {string|null} imageBase64 - Base64-encoded image (null for weather-only claims)
 * @param {string|null} mimeType - Image MIME type
 * @returns {Promise<{ stage1: object|null, stage2: { verified: boolean, reason: string, confidence: number } }>}
 */
export async function verifyClaimTwoStage(claimData, weatherSummary, imageBase64, mimeType) {
  let stage1 = null;
  let stage2;

  if (imageBase64 && mimeType) {
    // Stage 1: Blind image analysis
    stage1 = await verifyClaimStage1(imageBase64, mimeType);

    // Stage 2: Cross-check
    stage2 = await verifyClaimStage2(claimData, stage1, weatherSummary);
  } else {
    // Weather-only claim (no photo) — run a text-only weather verification
    const weatherPrompt = `Claim submitted by worker: claim type: ${claimData.type}, claim date: ${claimData.claim_date}, location: ${claimData.location}, worker's description: '${claimData.description}'.
No photo evidence was submitted (this is an extreme weather claim).
Weather data for claimed date/location: ${weatherSummary || 'No weather data available.'}
Evaluate whether the weather data alone supports an extreme weather disruption claim. Reject if there is no severe weather data (heavy rain >20mm, wind >50km/h, extreme temperatures), or if the weather conditions are mild/normal for the location and date.
IMPORTANT: You MUST include a non-empty, clear "reason" in plain English (not technical/JSON-speak) explaining the decision to the worker.
Respond ONLY in this JSON format:
{ "verified": boolean, "reason": "non-empty plain-English explanation for the worker", "confidence": number between 0 and 1 }`;

    let res;
    try {
      res = await callGemini(weatherPrompt, FRAUD_SYSTEM_INSTRUCTION);
    } catch (err) {
      console.warn('Stage 2 weather call failed on first attempt:', err);
    }

    if (!res || !res.reason || typeof res.reason !== 'string' || !res.reason.trim()) {
      console.warn('Stage 2 weather returned empty or missing reason. Retrying call once...');
      try {
        res = await callGemini(weatherPrompt, FRAUD_SYSTEM_INSTRUCTION);
      } catch (retryErr) {
        console.error('Stage 2 weather retry failed:', retryErr);
      }
    }

    if (!res || typeof res !== 'object') res = {};

    if (!res.reason || typeof res.reason !== 'string' || !res.reason.trim()) {
      res.reason = "We couldn't verify this claim due to insufficient evidence.";
    }

    if (typeof res.verified !== 'boolean') res.verified = false;
    if (typeof res.confidence !== 'number') res.confidence = 0.5;

    stage2 = res;
  }

  return { stage1, stage2 };
}

// ─── PREMIUM CALCULATION (unchanged) ─────────────────────────

/**
 * Calculate a fair insurance premium based on the worker's recent earnings.
 * @param {number[]} earningsArray - Array of daily earnings (last 30 days)
 * @returns {{ premium: number, basis: string, explanation: string }}
 */
export async function calculatePremium(earningsArray) {
  const avg = earningsArray.reduce((a, b) => a + b, 0) / earningsArray.length;
  const variance =
    earningsArray.reduce((sum, e) => sum + Math.pow(e - avg, 2), 0) /
    earningsArray.length;
  const stdDev = Math.sqrt(variance);

  const prompt = `You are an actuarial assistant for gig-worker micro-insurance in India.

Given this worker's last ${earningsArray.length} days of daily earnings (in INR):
${JSON.stringify(earningsArray)}

Summary statistics:
- Average daily earning: ₹${avg.toFixed(2)}
- Standard deviation: ₹${stdDev.toFixed(2)}
- Coefficient of variation: ${((stdDev / avg) * 100).toFixed(1)}%
- Minimum earning: ₹${Math.min(...earningsArray)}
- Maximum earning: ₹${Math.max(...earningsArray)}

Calculate a fair daily micro-insurance premium that:
1. Is proportionally lower for workers with lower or more volatile income
2. Ranges between ₹5 and ₹50 per day
3. Accounts for income volatility (higher volatility = lower premium, since they can afford less)

Respond ONLY in JSON:
{ "premium": <number>, "basis": "daily", "explanation": "<one sentence, plain English, explaining the premium to the worker>" }`;

  try {
    return await callGemini(prompt);
  } catch (error) {
    console.error('Gemini premium calculation failed, using fallback:', error);
    const fallbackPremium = Math.max(5, Math.min(50, avg * 0.02 - stdDev * 0.01));
    return {
      premium: Math.round(fallbackPremium * 100) / 100,
      basis: 'daily',
      explanation: `Your premium is ₹${fallbackPremium.toFixed(2)}/day based on your average daily earnings of ₹${avg.toFixed(0)} (calculated using standard formula).`,
    };
  }
}
