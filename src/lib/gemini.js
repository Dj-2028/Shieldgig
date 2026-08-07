const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

/**
 * Send a prompt to Gemini and parse the JSON response.
 * Handles both raw JSON and markdown-fenced JSON in the response.
 */
async function callGemini(prompt) {
  if (!GEMINI_API_KEY) {
    throw new Error('VITE_GEMINI_API_KEY is not set in .env');
  }

  const response = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error('Empty response from Gemini');
  }

  // Parse JSON — handle markdown-fenced responses (```json ... ```)
  const cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
  return JSON.parse(cleaned);
}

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
    // Fallback rules-based calculation
    const fallbackPremium = Math.max(5, Math.min(50, avg * 0.02 - stdDev * 0.01));
    return {
      premium: Math.round(fallbackPremium * 100) / 100,
      basis: 'daily',
      explanation: `Your premium is ₹${fallbackPremium.toFixed(2)}/day based on your average daily earnings of ₹${avg.toFixed(0)} (calculated using standard formula).`,
    };
  }
}

/**
 * Verify an insurance claim using AI reasoning.
 * @param {{ type: string, claim_date: string, location: string, description: string }} claimData
 * @param {string|null} weatherSummary - Weather data summary (for extreme_weather claims)
 * @param {number[]} recentEarnings - Worker's recent earnings around the claim date
 * @returns {{ verified: boolean, reason: string, confidence: number }}
 */
export async function verifyClaim(claimData, weatherSummary, recentEarnings) {
  const earningsContext = recentEarnings.length
    ? `Worker's recent daily earnings around the claim date: ${JSON.stringify(recentEarnings)}`
    : 'No recent earnings data available.';

  let evidenceSection = '';
  if (claimData.type === 'extreme_weather' && weatherSummary) {
    evidenceSection = `Weather data for ${claimData.claim_date} at ${claimData.location}:\n${weatherSummary}`;
  } else if (claimData.type === 'accident' || claimData.type === 'breakdown') {
    evidenceSection = `Claim type is "${claimData.type}". Check if the description is plausible and if there's an earnings drop around the claim date that corroborates the claim.`;
  }

  const prompt = `You are a claims verification assistant for gig-worker micro-insurance.

Claim details:
- Type: ${claimData.type}
- Date: ${claimData.claim_date}
- Location: ${claimData.location}
- Worker's description: "${claimData.description}"

Evidence:
${evidenceSection}

${earningsContext}

Evaluate this claim. Consider:
1. For extreme_weather: Does the weather data confirm severe conditions (heavy rain >20mm, wind >50km/h, extreme temp)?
2. For accident/breakdown: Is the description plausible? Is there an earnings drop that corroborates the claim?
3. Is the claim date recent and reasonable?

Respond ONLY in JSON:
{ "verified": <boolean>, "reason": "<one clear sentence explaining your decision to the worker>", "confidence": <0.0-1.0> }`;

  try {
    return await callGemini(prompt);
  } catch (error) {
    console.error('Gemini claim verification failed, using fallback:', error);
    // Conservative fallback — reject with explanation
    return {
      verified: false,
      reason: 'Unable to verify claim automatically at this time. Please try again later.',
      confidence: 0,
    };
  }
}
