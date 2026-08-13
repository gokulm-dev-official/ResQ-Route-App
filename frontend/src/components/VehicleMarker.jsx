import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

/**
 * Custom SVG vehicle marker — blue-outlined pin.
 */
const vehicleIconSvg = `
<svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M16 40C16 40 29 26 29 16C29 8.82 23.18 3 16 3C8.82 3 3 8.82 3 16C3 26 16 40 16 40Z" fill="white" stroke="#1857E8" stroke-width="2"/>
  <circle cx="16" cy="16" r="5" fill="#1857E8"/>
</svg>`;

const vehicleIcon = L.divIcon({
  html: vehicleIconSvg,
  className: 'vehicle-marker',
  iconSize: [32, 42],
  iconAnchor: [16, 40],
  popupAnchor: [0, -40],
});

/**
 * VehicleMarker — renders the vehicle (self) position on the map.
 *
 * Props:
 *   position: [lat, lng]
 *   label: string — popup text
 */
export default function VehicleMarker({ position, label = 'Your Location' }) {
  if (!position) return null;

  return (
    <>
      <Marker position={position} icon={vehicleIcon}>
        <Popup>
          <span style={{ fontFamily: 'var(--font-family)', fontWeight: 500 }}>
            {label}
          </span>
        </Popup>
      </Marker>
      <style>{`
        .vehicle-marker { background: none !important; border: none !important; }
      `}</style>
    </>
  );
}
