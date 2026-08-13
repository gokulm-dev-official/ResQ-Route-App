const ORS_API_KEY = import.meta.env.VITE_ORS_API_KEY || '';

/**
 * Reverse geocode latitude and longitude to a human-readable location name.
 * Uses OpenRouteService reverse geocoding with fallback to Nominatim (OSM).
 *
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {Promise<string>} Location name or formatted fallback
 */
export async function reverseGeocode(lat, lng) {
  if (lat == null || lng == null) return 'Location pending...';

  // 1. Try OpenRouteService Reverse Geocoding
  if (ORS_API_KEY) {
    try {
      const res = await fetch(
        `https://api.openrouteservice.org/geocode/reverse?api_key=${ORS_API_KEY}&point.lon=${lng}&point.lat=${lat}&size=1`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.features && data.features.length > 0) {
          const props = data.features[0].properties;
          const label = props.label || props.name;
          if (label) return label;
        }
      }
    } catch {
      // Fallback to Nominatim
    }
  }

  // 2. Fallback to Nominatim (OpenStreetMap)
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`,
      { headers: { 'User-Agent': 'ResQRoute App' } }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.display_name) {
        const parts = data.display_name.split(', ');
        return parts.slice(0, 3).join(', ');
      }
    }
  } catch {
    // Fallback
  }

  return `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`;
}
