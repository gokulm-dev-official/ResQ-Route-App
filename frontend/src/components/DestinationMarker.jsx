import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

/**
 * DestinationMarker — neutral-900 pin with white center.
 *
 * Props:
 *   position: [lat, lng]
 *   label: string
 */
const destIconSvg = `
<svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M16 40C16 40 29 26 29 16C29 8.82 23.18 3 16 3C8.82 3 3 8.82 3 16C3 26 16 40 16 40Z" fill="#101418" stroke="#101418" stroke-width="1"/>
  <circle cx="16" cy="16" r="6" fill="white"/>
  <rect x="14" y="12" width="4" height="8" rx="1" fill="#101418"/>
</svg>`;

const destIcon = L.divIcon({
  html: destIconSvg,
  className: 'dest-marker',
  iconSize: [32, 42],
  iconAnchor: [16, 40],
  popupAnchor: [0, -40],
});

export default function DestinationMarker({ position, label = 'Destination' }) {
  if (!position) return null;

  return (
    <>
      <Marker position={position} icon={destIcon}>
        <Popup>
          <span style={{ fontFamily: 'var(--font-family)', fontWeight: 500 }}>
            {label}
          </span>
        </Popup>
      </Marker>
      <style>{`.dest-marker { background: none !important; border: none !important; }`}</style>
    </>
  );
}
