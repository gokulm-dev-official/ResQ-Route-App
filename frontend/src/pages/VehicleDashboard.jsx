import { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from '../components/Navbar';
import MapView from '../components/MapView';
import VehicleMarker from '../components/VehicleMarker';
import AmbulanceMarker from '../components/AmbulanceMarker';
import DangerAlert from '../components/DangerAlert';
import LocationStatus from '../components/LocationStatus';
import useGeolocation from '../hooks/useGeolocation';
import useWebSocket from '../hooks/useWebSocket';
import authService from '../services/authService';
import api from '../services/api';
import { reverseGeocode } from '../services/geocodingService';
import { ShieldCheck, MapPin, Navigation } from 'lucide-react';

/**
 * VehicleDashboard — full implementation with:
 * - Live GPS tracking + reverse geocoded Location Name
 * - WebSocket subscription for ambulance locations and danger alerts
 * - Smooth ambulance marker interpolation between updates
 * - DangerAlert entrance/exit animations
 */
export default function VehicleDashboard() {
  const user = authService.getUser();

  // GPS
  const {
    position: gpsPosition,
    error: gpsError,
    startWatching,
  } = useGeolocation({ autoStart: true });

  // Custom/adjusted vehicle position (useful for multi-tab testing)
  const [customPos, setCustomPos] = useState(null);

  // Reverse geocoded location name
  const [locationName, setLocationName] = useState('Fetching area name...');

  // Effective vehicle position
  const effectivePos = customPos || gpsPosition;

  // Reverse geocode location
  useEffect(() => {
    if (!effectivePos?.latitude || !effectivePos?.longitude) return;

    let isMounted = true;
    reverseGeocode(effectivePos.latitude, effectivePos.longitude).then((name) => {
      if (isMounted) setLocationName(name);
    });

    return () => {
      isMounted = false;
    };
  }, [effectivePos?.latitude, effectivePos?.longitude]);

  // WebSocket
  const { connected: wsConnected, subscribe } = useWebSocket();

  // Alert state
  const [activeAlert, setActiveAlert] = useState(null);

  // Ambulance positions: { [ambulanceId]: { lat, lng, number, timestamp } }
  const [ambulancePositions, setAmbulancePositions] = useState({});

  // Smooth interpolation: animated positions
  const [animatedPositions, setAnimatedPositions] = useState({});
  const animFrameRef = useRef(null);

  // Location sending interval
  const locationIntervalRef = useRef(null);

  // Send vehicle location every 3 seconds
  useEffect(() => {
    if (effectivePos) {
      sendLocation(effectivePos);

      locationIntervalRef.current = setInterval(() => {
        if (effectivePos) sendLocation(effectivePos);
      }, 3000);
    }

    return () => {
      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
      }
    };
  }, [effectivePos?.latitude, effectivePos?.longitude]);

  const sendLocation = async (pos) => {
    try {
      await api.post('/vehicle/location', {
        latitude: pos.latitude,
        longitude: pos.longitude,
        bearing: pos.heading || 0,
      });
    } catch { /* retry on next interval */ }
  };

  // Subscribe to alert topic for this vehicle
  useEffect(() => {
    if (!user?.id || !wsConnected) return;

    const unsubAlerts = subscribe(`/topic/alerts/${user.id}`, (data) => {
      if (data.alertStatus === 'ACTIVE') {
        setActiveAlert(data);
        if (data.ambulanceLatitude && data.ambulanceLongitude) {
          setAmbulancePositions((prev) => ({
            ...prev,
            [data.ambulanceId]: {
              lat: data.ambulanceLatitude,
              lng: data.ambulanceLongitude,
              number: data.ambulanceNumber,
              timestamp: Date.now(),
            },
          }));
        }
      } else if (data.alertStatus === 'CLEARED') {
        setActiveAlert(null);
      }
    });

    return () => {
      if (unsubAlerts) unsubAlerts();
    };
  }, [user?.id, wsConnected, subscribe]);

  // Check active alerts periodically or on connect
  useEffect(() => {
    if (!wsConnected) return;

    const checkAlerts = async () => {
      try {
        const res = await api.get('/vehicle/alerts');
        const alerts = res.data || [];
        alerts.forEach((alert) => {
          if (alert.ambulanceId) {
            subscribeToAmbulance(alert.ambulanceId);
          }
        });

        if (alerts.length > 0) {
          const alert = alerts[0];
          setActiveAlert(alert);
          if (alert.ambulanceLatitude && alert.ambulanceLongitude) {
            setAmbulancePositions((prev) => ({
              ...prev,
              [alert.ambulanceId]: {
                lat: alert.ambulanceLatitude,
                lng: alert.ambulanceLongitude,
                number: alert.ambulanceNumber,
                timestamp: Date.now(),
              },
            }));
          }
        }
      } catch { /* no alerts */ }
    };

    checkAlerts();
    const interval = setInterval(checkAlerts, 2000);
    return () => clearInterval(interval);
  }, [wsConnected]);

  // Subscribe to a specific ambulance's location updates
  const subscribeToAmbulance = useCallback(
    (ambulanceId) => {
      subscribe(`/topic/ambulance/${ambulanceId}`, (data) => {
        setAmbulancePositions((prev) => ({
          ...prev,
          [data.ambulanceId]: {
            lat: data.latitude,
            lng: data.longitude,
            number: data.ambulanceNumber,
            timestamp: Date.now(),
          },
        }));
      });
    },
    [subscribe],
  );

  // Subscribe when we get an alert with a new ambulance ID
  useEffect(() => {
    if (activeAlert?.ambulanceId && wsConnected) {
      subscribeToAmbulance(activeAlert.ambulanceId);

      if (activeAlert.ambulanceLatitude && activeAlert.ambulanceLongitude) {
        setAmbulancePositions((prev) => ({
          ...prev,
          [activeAlert.ambulanceId]: {
            lat: activeAlert.ambulanceLatitude,
            lng: activeAlert.ambulanceLongitude,
            number: activeAlert.ambulanceNumber,
            timestamp: Date.now(),
          },
        }));
      }
    }
  }, [activeAlert?.ambulanceId, wsConnected, subscribeToAmbulance]);

  // Smooth interpolation of ambulance marker positions
  useEffect(() => {
    const targetPositions = { ...ambulancePositions };
    const currentAnimated = { ...animatedPositions };

    Object.keys(targetPositions).forEach((id) => {
      const target = targetPositions[id];
      const current = currentAnimated[id];

      if (!current) {
        currentAnimated[id] = { ...target };
      } else {
        const duration = 300;
        const startTime = performance.now();
        const startLat = current.lat;
        const startLng = current.lng;

        const animate = (time) => {
          const elapsed = time - startTime;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);

          setAnimatedPositions((prev) => ({
            ...prev,
            [id]: {
              ...target,
              lat: startLat + (target.lat - startLat) * eased,
              lng: startLng + (target.lng - startLng) * eased,
            },
          }));

          if (progress < 1) {
            animFrameRef.current = requestAnimationFrame(animate);
          }
        };

        animFrameRef.current = requestAnimationFrame(animate);
      }
    });

    setAnimatedPositions(currentAnimated);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [ambulancePositions]);

  // Determine status
  const hasAlert = activeAlert?.alertStatus === 'ACTIVE';
  const statusText = hasAlert ? 'Ambulance Approaching' : 'All Clear';
  const statusColor = hasAlert ? 'var(--color-danger)' : 'var(--color-success)';

  // Map center
  const mapCenter = effectivePos
    ? [effectivePos.latitude, effectivePos.longitude]
    : [20.5937, 78.9629];
  const mapZoom = effectivePos ? 14 : 5;

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <Navbar status={statusText} statusColor={statusColor} />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: 'var(--space-4)',
          gap: 'var(--space-4)',
          overflow: 'hidden',
        }}
      >
        {/* GPS / WS status warnings */}
        <LocationStatus
          gpsError={gpsError}
          wsConnected={wsConnected}
          onRetryGps={startWatching}
        />

        {/* Top Info Bar: Status Card + Location Info */}
        <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
          {/* Status Card */}
          <div
            style={{
              flex: '1 1 280px',
              padding: 'var(--space-4) var(--space-5)',
              backgroundColor: 'var(--color-neutral-0)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-1)',
              border: `1px solid ${hasAlert ? '#FECACA' : 'var(--color-neutral-200)'}`,
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-4)',
            }}
          >
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: hasAlert ? '#FEE2E2' : '#E8F5E9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {hasAlert ? (
                <span style={{ fontSize: '20px' }}>⚠️</span>
              ) : (
                <ShieldCheck size={22} color="var(--color-success)" />
              )}
            </div>
            <div>
              <h2
                style={{
                  fontSize: 'var(--font-size-h2)',
                  fontWeight: 'var(--font-weight-h2)',
                  color: hasAlert ? 'var(--color-danger)' : 'var(--color-neutral-900)',
                  margin: 0,
                }}
              >
                {hasAlert ? 'Ambulance Approaching!' : "You're all clear"}
              </h2>
              <p
                style={{
                  fontSize: 'var(--font-size-body)',
                  color: 'var(--color-neutral-400)',
                  margin: '2px 0 0',
                }}
              >
                {hasAlert
                  ? `${activeAlert.ambulanceNumber || 'Ambulance'} is on your route`
                  : 'No approaching ambulances detected'}
              </p>
            </div>
          </div>

          {/* Current Location Card with Location Name */}
          <div
            style={{
              flex: '1 1 320px',
              padding: 'var(--space-4) var(--space-5)',
              backgroundColor: 'var(--color-neutral-0)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-1)',
              border: '1px solid var(--color-neutral-200)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
              <Navigation size={16} color="var(--color-primary)" />
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-neutral-400)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Your Location Name
              </span>
            </div>
            <div style={{ fontSize: 'var(--font-size-body)', fontWeight: 600, color: 'var(--color-neutral-900)', marginBottom: 'var(--space-2)' }}>
              {locationName}
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: '12px', color: 'var(--color-neutral-400)' }} className="tabular-nums">
              <span>Lat: {effectivePos ? effectivePos.latitude.toFixed(6) : '—'}</span>
              <span>Lng: {effectivePos ? effectivePos.longitude.toFixed(6) : '—'}</span>
            </div>
          </div>
        </div>

        {/* Map */}
        <div
          style={{
            flex: 1,
            minHeight: '300px',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            border: '1px solid var(--color-neutral-200)',
          }}
        >
          <MapView center={mapCenter} zoom={mapZoom}>
            {/* Vehicle (self) marker */}
            {effectivePos && (
              <VehicleMarker
                position={[effectivePos.latitude, effectivePos.longitude]}
                label={`You (${user?.vehicleNumber || ''})`}
              />
            )}

            {/* Ambulance markers (smoothly interpolated) */}
            {Object.entries(animatedPositions).map(([id, pos]) => (
              <AmbulanceMarker
                key={id}
                position={[pos.lat, pos.lng]}
                isActive={true}
                label={`Ambulance ${pos.number || id}`}
              />
            ))}
          </MapView>
        </div>
      </div>

      {/* Danger Alert overlay */}
      <DangerAlert alert={activeAlert} />
    </div>
  );
}
