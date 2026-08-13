import { MapContainer, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * MapView — base Leaflet map component with OpenStreetMap tiles.
 *
 * Props:
 *   center: [lat, lng] — initial center
 *   zoom: number — initial zoom level
 *   children: React nodes — markers, polylines, etc.
 *   style: object — container style overrides
 */
export default function MapView({
  center = [20.5937, 78.9629], // Default: India center
  zoom = 5,
  children,
  style = {},
}) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom={true}
      zoomControl={true}
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 'var(--radius-lg)',
        ...style,
      }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {children}
    </MapContainer>
  );
}
