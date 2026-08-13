import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

/**
 * Custom SVG ambulance marker — white pin with red cross interior.
 * Includes a pulsing ring when the journey is active (CSS animation).
 */
const ambulanceIconSvg = `
<svg width="40" height="52" viewBox="0 0 40 52" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="ambShadow" x="-2" y="-1" width="44" height="56" filterUnits="userSpaceOnUse">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.2"/>
    </filter>
  </defs>
  <g filter="url(#ambShadow)">
    <path d="M20 50C20 50 36 32 36 20C36 11.16 28.84 4 20 4C11.16 4 4 11.16 4 20C4 32 20 50 20 50Z" fill="white" stroke="#FF3B30" stroke-width="2.5"/>
    <rect x="14" y="15" width="12" height="3.5" rx="1" fill="#FF3B30"/>
    <rect x="18.25" y="11" width="3.5" height="12" rx="1" fill="#FF3B30"/>
  </g>
</svg>`;

const ambulanceIcon = L.divIcon({
  html: ambulanceIconSvg,
  className: 'ambulance-marker',
  iconSize: [40, 52],
  iconAnchor: [20, 50],
  popupAnchor: [0, -50],
});

/**
 * AmbulanceMarker — renders the ambulance position on the map.
 *
 * Props:
 *   position: [lat, lng]
 *   isActive: boolean — shows pulsing ring when true
 *   label: string — popup text
 */
export default function AmbulanceMarker({ position, isActive = false, label = 'Ambulance' }) {
  if (!position) return null;

  return (
    <>
      {/* Pulse ring (when active) */}
      {isActive && (
        <Marker
          position={position}
          icon={L.divIcon({
            html: '<div class="marker-pulse-ring"></div>',
            className: '',
            iconSize: [60, 60],
            iconAnchor: [30, 30],
          })}
          interactive={false}
        />
      )}

      {/* Main marker */}
      <Marker position={position} icon={ambulanceIcon}>
        <Popup>
          <span style={{ fontFamily: 'var(--font-family)', fontWeight: 500 }}>
            {label}
          </span>
        </Popup>
      </Marker>

      {/* Inject pulse ring styles */}
      <style>{`
        .ambulance-marker { background: none !important; border: none !important; }
        .marker-pulse-ring {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          border: 3px solid rgba(255, 59, 48, 0.4);
          animation: markerPulse 2s ease-out infinite;
        }
      `}</style>
    </>
  );
}
