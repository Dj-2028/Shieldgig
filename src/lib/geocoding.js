const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

/**
 * Convert a city/location name to latitude and longitude using Open-Meteo's geocoding API.
 * Prioritizes Indian cities.
 *
 * @param {string} locationName - e.g., "Mumbai", "Delhi", "Bangalore"
 * @returns {{ latitude: number, longitude: number, name: string, country: string } | null}
 */
export async function geocodeLocation(locationName) {
  if (!locationName || locationName.trim().length === 0) {
    return null;
  }

  const params = new URLSearchParams({
    name: locationName.trim(),
    count: '5',
    language: 'en',
    format: 'json',
  });

  try {
    const response = await fetch(`${GEOCODING_URL}?${params}`);

    if (!response.ok) {
      console.error('Geocoding API error:', response.status);
      return null;
    }

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
      return null;
    }

    // Prefer Indian results first, then fall back to the first result
    const indianResult = data.results.find(
      (r) => r.country_code === 'IN'
    );
    const result = indianResult || data.results[0];

    return {
      latitude: result.latitude,
      longitude: result.longitude,
      name: result.name,
      country: result.country || '',
    };
  } catch (error) {
    console.error('Geocoding failed:', error);
    return null;
  }
}
