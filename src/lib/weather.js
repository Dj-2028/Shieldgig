const OPEN_METEO_URL = 'https://archive-api.open-meteo.com/v1/archive';

/**
 * Fetch historical weather data for a specific date and location from Open-Meteo.
 * Returns a human-readable summary suitable for the Gemini verification prompt.
 *
 * @param {number} latitude
 * @param {number} longitude
 * @param {string} date - ISO date string (YYYY-MM-DD)
 * @returns {string} A summary string describing weather conditions
 */
export async function getWeatherForDate(latitude, longitude, date) {
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    start_date: date,
    end_date: date,
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,weathercode',
    timezone: 'Asia/Kolkata',
  });

  const response = await fetch(`${OPEN_METEO_URL}?${params}`);

  if (!response.ok) {
    // If archive API fails (e.g., date too recent), try forecast API
    return await getWeatherFromForecast(latitude, longitude, date);
  }

  const data = await response.json();

  if (!data.daily || !data.daily.time || data.daily.time.length === 0) {
    return 'No weather data available for this date and location.';
  }

  const d = data.daily;
  const weatherCode = d.weathercode?.[0];
  const weatherDescription = getWeatherDescription(weatherCode);

  return [
    `Date: ${d.time[0]}`,
    `Conditions: ${weatherDescription}`,
    `Temperature: ${d.temperature_2m_min?.[0]}°C to ${d.temperature_2m_max?.[0]}°C`,
    `Total precipitation: ${d.precipitation_sum?.[0] ?? 0} mm`,
    `Max wind speed: ${d.windspeed_10m_max?.[0] ?? 0} km/h`,
    `Weather severity: ${assessSeverity(d)}`,
  ].join('\n');
}

/**
 * Fallback: use forecast API for recent/future dates
 */
async function getWeatherFromForecast(latitude, longitude, date) {
  const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    start_date: date,
    end_date: date,
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,weathercode',
    timezone: 'Asia/Kolkata',
  });

  const response = await fetch(`${FORECAST_URL}?${params}`);

  if (!response.ok) {
    return 'Unable to fetch weather data for this date and location.';
  }

  const data = await response.json();

  if (!data.daily || !data.daily.time || data.daily.time.length === 0) {
    return 'No weather data available for this date and location.';
  }

  const d = data.daily;
  const weatherDescription = getWeatherDescription(d.weathercode?.[0]);

  return [
    `Date: ${d.time[0]}`,
    `Conditions: ${weatherDescription}`,
    `Temperature: ${d.temperature_2m_min?.[0]}°C to ${d.temperature_2m_max?.[0]}°C`,
    `Total precipitation: ${d.precipitation_sum?.[0] ?? 0} mm`,
    `Max wind speed: ${d.windspeed_10m_max?.[0] ?? 0} km/h`,
    `Weather severity: ${assessSeverity(d)}`,
  ].join('\n');
}

/**
 * Convert WMO weather code to human-readable description
 */
function getWeatherDescription(code) {
  const descriptions = {
    0: 'Clear sky',
    1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Fog', 48: 'Depositing rime fog',
    51: 'Light drizzle', 53: 'Moderate drizzle', 55: 'Dense drizzle',
    61: 'Slight rain', 63: 'Moderate rain', 65: 'Heavy rain',
    71: 'Slight snowfall', 73: 'Moderate snowfall', 75: 'Heavy snowfall',
    80: 'Slight rain showers', 81: 'Moderate rain showers', 82: 'Violent rain showers',
    85: 'Slight snow showers', 86: 'Heavy snow showers',
    95: 'Thunderstorm', 96: 'Thunderstorm with slight hail', 99: 'Thunderstorm with heavy hail',
  };
  return descriptions[code] || `Unknown (code ${code})`;
}

/**
 * Assess overall weather severity for claim verification context
 */
function assessSeverity(daily) {
  const precipitation = daily.precipitation_sum?.[0] ?? 0;
  const windSpeed = daily.windspeed_10m_max?.[0] ?? 0;
  const tempMax = daily.temperature_2m_max?.[0] ?? 30;
  const tempMin = daily.temperature_2m_min?.[0] ?? 20;

  const severe = [];
  if (precipitation > 50) severe.push('EXTREME rainfall');
  else if (precipitation > 20) severe.push('Heavy rainfall');
  if (windSpeed > 80) severe.push('EXTREME winds');
  else if (windSpeed > 50) severe.push('Strong winds');
  if (tempMax > 45) severe.push('Extreme heat');
  if (tempMin < 0) severe.push('Freezing conditions');

  if (severe.length > 0) {
    return `SEVERE — ${severe.join(', ')}`;
  } else if (precipitation > 10 || windSpeed > 30) {
    return 'Moderate — some adverse conditions';
  }
  return 'Mild — no extreme conditions detected';
}
