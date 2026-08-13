import { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from '../components/Navbar';
import MapView from '../components/MapView';
import AmbulanceMarker from '../components/AmbulanceMarker';
import DestinationMarker from '../components/DestinationMarker';
import RoutePolyline from '../components/RoutePolyline';
import DestinationSearch from '../components/DestinationSearch';
import JourneyControls from '../components/JourneyControls';
import LocationStatus from '../components/LocationStatus';
import useGeolocation from '../hooks/useGeolocation';
import authService from '../services/authService';
import api from '../services/api';
import { reverseGeocode } from '../services/geocodingService';
import { Navigation, Loader2, Play, Square, MapPin } from 'lucide-react';

const ORS_API_KEY = import.meta.env.VITE_ORS_API_KEY || '';
const ORS_DIRECTIONS_URL = 'https://api.openrouteservice.org/v2/directions/driving-car';

/**
 * AmbulanceDashboard — with live GPS, destination search, ORS routing,
 * reverse geocoding location names, and interactive route movement simulation for multi-tab testing.
 */
export default function AmbulanceDashboard() {
  const user = authService.getUser();

  // GPS
  const {
    position: gpsPosition,
    error: gpsError,
    startWatching,
  } = useGeolocation({ autoStart: true, enableHighAccuracy: true });

  // Location Name (Reverse Geocoded)
  const [locationName, setLocationName] = useState('Fetching area name...');

  // Journey state
  const [journey, setJourney] = useState(null);
  const [journeyLoading, setJourneyLoading] = useState(false);

  // Destination + Route
  const [destination, setDestination] = useState(null);
  const [routePositions, setRoutePositions] = useState([]);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState('');

  // Simulation mode state for multi-tab demo/testing
  const [isSimulating, setIsSimulating] = useState(false);
  const [simIndex, setSimIndex] = useState(0);

  // Location sending interval ref
  const locationIntervalRef = useRef(null);
  const simulationIntervalRef = useRef(null);

  // Journey status for UI
  const journeyStatus = journey?.status || null;
  const isActive = journeyStatus === 'ACTIVE';

  const statusLabelMap = {
    NOT_STARTED: 'Route Ready',
    ACTIVE: 'Active',
    COMPLETED: 'Completed',
  };
  const statusColorMap = {
    NOT_STARTED: 'var(--color-neutral-400)',
    ACTIVE: 'var(--color-success)',
    COMPLETED: 'var(--color-neutral-200)',
  };

  // Compute current display position (simulated or real GPS)
  const currentPos = isSimulating && routePositions.length > 0
    ? {
        latitude: routePositions[simIndex][0],
        longitude: routePositions[simIndex][1],
        heading: 0,
      }
    : gpsPosition;

  // Reverse geocode whenever current latitude/longitude changes
  useEffect(() => {
    if (!currentPos?.latitude || !currentPos?.longitude) return;

    let isMounted = true;
    reverseGeocode(currentPos.latitude, currentPos.longitude).then((name) => {
      if (isMounted) setLocationName(name);
    });

    return () => {
      isMounted = false;
    };
  }, [currentPos?.latitude, currentPos?.longitude]);

  // Load current journey on mount
  useEffect(() => {
    const loadCurrentJourney = async () => {
      try {
        const res = await api.get('/ambulance/journey/current');
        if (res.data && res.data.id) {
          setJourney(res.data);
          if (res.data.routeData) {
            try {
              const coords = JSON.parse(res.data.routeData);
              setRoutePositions(coords.map((c) => [c[1], c[0]])); // ORS gives [lon, lat]
            } catch { /* invalid route data */ }
          }
          if (res.data.destination) {
            setDestination({
              label: res.data.destination,
              lat: res.data.destinationLatitude,
              lng: res.data.destinationLongitude,
            });
          }
        }
      } catch { /* no current journey */ }
    };
    loadCurrentJourney();
  }, []);

  // Send location updates to backend when journey is ACTIVE
  useEffect(() => {
    if (isActive && currentPos) {
      sendLocation(currentPos);

      // Only set timer for real GPS if NOT in simulation mode
      if (!isSimulating) {
        locationIntervalRef.current = setInterval(() => {
          if (gpsPosition) sendLocation(gpsPosition);
        }, 3000);
      }
    }

    return () => {
      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
        locationIntervalRef.current = null;
      }
    };
  }, [isActive, isSimulating, currentPos?.latitude, currentPos?.longitude]);

  // Route Simulation timer (steps through route points every 1.5s)
  useEffect(() => {
    if (isActive && isSimulating && routePositions.length > 0) {
      simulationIntervalRef.current = setInterval(() => {
        setSimIndex((prev) => {
          const next = (prev + 1) % routePositions.length;
          const pos = {
            latitude: routePositions[next][0],
            longitude: routePositions[next][1],
            heading: 0,
          };
          sendLocation(pos);
          return next;
        });
      }, 1500);
    } else {
      if (simulationIntervalRef.current) {
        clearInterval(simulationIntervalRef.current);
        simulationIntervalRef.current = null;
      }
    }

    return () => {
      if (simulationIntervalRef.current) {
        clearInterval(simulationIntervalRef.current);
      }
    };
  }, [isActive, isSimulating, routePositions]);

  const sendLocation = async (pos) => {
    try {
      await api.post('/ambulance/location', {
        latitude: pos.latitude,
        longitude: pos.longitude,
        bearing: pos.heading || 0,
      });
    } catch {
      // Silently retry next time
    }
  };

  // Calculate route via OpenRouteService
  const calculateRoute = useCallback(async () => {
    if (!gpsPosition || !destination) return;

    setRouteLoading(true);
    setRouteError('');

    try {
      const response = await fetch(
        `${ORS_DIRECTIONS_URL}?api_key=${ORS_API_KEY}&start=${gpsPosition.longitude},${gpsPosition.latitude}&end=${destination.lng},${destination.lat}`,
      );

      if (!response.ok) {
        throw new Error('Route calculation failed');
      }

      const data = await response.json();
      const coordinates = data.features?.[0]?.geometry?.coordinates;

      if (!coordinates || coordinates.length === 0) {
        throw new Error('No route found');
      }

      // Convert [lon, lat] → [lat, lon] for Leaflet
      const leafletCoords = coordinates.map((c) => [c[1], c[0]]);
      setRoutePositions(leafletCoords);
      setSimIndex(0);

      // Create journey in backend
      const journeyRes = await api.post('/ambulance/journey', {
        destination: destination.label,
        startLatitude: gpsPosition.latitude,
        startLongitude: gpsPosition.longitude,
        destinationLatitude: destination.lat,
        destinationLongitude: destination.lng,
        routeData: JSON.stringify(coordinates),
      });

      setJourney(journeyRes.data);
    } catch (err) {
      setRouteError(
        err.response?.data?.message ||
          err.message ||
          'Failed to calculate route. Please try again.',
      );
    } finally {
      setRouteLoading(false);
    }
  }, [gpsPosition, destination]);

  // Start journey
  const handleStartJourney = async () => {
    setJourneyLoading(true);
    try {
      const res = await api.post('/ambulance/journey/start');
      setJourney(res.data);
      // Auto enable simulation on start if user wants to test multi-tab
      setIsSimulating(true);
      setSimIndex(0);
    } catch (err) {
      setRouteError(err.response?.data?.message || 'Failed to start journey');
    } finally {
      setJourneyLoading(false);
    }
  };

  // Stop journey
  const handleStopJourney = async () => {
    setJourneyLoading(true);
    try {
      const res = await api.post('/ambulance/journey/stop');
      setJourney(res.data);
      setRoutePositions([]);
      setDestination(null);
      setIsSimulating(false);
      setSimIndex(0);

      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
        locationIntervalRef.current = null;
      }
      if (simulationIntervalRef.current) {
        clearInterval(simulationIntervalRef.current);
        simulationIntervalRef.current = null;
      }
    } catch (err) {
      setRouteError(err.response?.data?.message || 'Failed to stop journey');
    } finally {
      setJourneyLoading(false);
    }
  };

  // Destination selection
  const handleDestinationSelect = (place) => {
    setDestination(place);
    setRoutePositions([]);
    setRouteError('');
    setIsSimulating(false);
    setSimIndex(0);
  };

  // Map center
  const mapCenter = currentPos
    ? [currentPos.latitude, currentPos.longitude]
    : [20.5937, 78.9629];
  const mapZoom = currentPos ? 14 : 5;

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <Navbar
        status={journeyStatus ? statusLabelMap[journeyStatus] : 'No Journey'}
        statusColor={journeyStatus ? statusColorMap[journeyStatus] : 'var(--color-neutral-200)'}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          gap: 'var(--space-4)',
          padding: 'var(--space-4)',
          overflow: 'hidden',
          flexDirection: 'row',
        }}
        className="ambulance-layout"
      >
        {/* Left Panel: Controls */}
        <div
          style={{
            width: '360px',
            minWidth: '320px',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
            overflowY: 'auto',
            flexShrink: 0,
          }}
          className="ambulance-panel"
        >
          {/* GPS / Connection Warnings */}
          <LocationStatus
            gpsError={gpsError}
            wsConnected={true}
            onRetryGps={startWatching}
          />

          {/* Current Location Card with Location Name */}
          <div
            style={{
              padding: 'var(--space-5)',
              backgroundColor: 'var(--color-neutral-0)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-1)',
              border: '1px solid var(--color-neutral-200)',
            }}
          >
            <h2
              style={{
                fontSize: 'var(--font-size-h2)',
                fontWeight: 'var(--font-weight-h2)',
                color: 'var(--color-neutral-900)',
                marginBottom: 'var(--space-3)',
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
              }}
            >
              <Navigation size={18} color="var(--color-primary)" />
              Current Location
            </h2>

            {/* Address / Location Name */}
            <div
              style={{
                padding: 'var(--space-3)',
                backgroundColor: 'var(--color-neutral-100)',
                borderRadius: 'var(--radius-md)',
                marginBottom: 'var(--space-3)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 'var(--space-2)',
              }}
            >
              <MapPin size={16} color="var(--color-primary)" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-neutral-400)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Location Name
                </div>
                <div style={{ fontSize: 'var(--font-size-body)', fontWeight: 600, color: 'var(--color-neutral-900)', marginTop: '2px' }}>
                  {locationName}
                </div>
              </div>
            </div>

            {/* Coordinates */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 'var(--font-size-body)', color: 'var(--color-neutral-400)' }}>
                  Latitude
                </span>
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: 'var(--font-size-body)',
                    fontWeight: 500,
                    color: 'var(--color-neutral-900)',
                  }}
                >
                  {currentPos ? currentPos.latitude.toFixed(6) : '—'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 'var(--font-size-body)', color: 'var(--color-neutral-400)' }}>
                  Longitude
                </span>
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: 'var(--font-size-body)',
                    fontWeight: 500,
                    color: 'var(--color-neutral-900)',
                  }}
                >
                  {currentPos ? currentPos.longitude.toFixed(6) : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Destination Search */}
          <div
            style={{
              padding: 'var(--space-5)',
              backgroundColor: 'var(--color-neutral-0)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-1)',
              border: '1px solid var(--color-neutral-200)',
            }}
          >
            <h2
              style={{
                fontSize: 'var(--font-size-h2)',
                fontWeight: 'var(--font-weight-h2)',
                color: 'var(--color-neutral-900)',
                marginBottom: 'var(--space-3)',
              }}
            >
              Destination
            </h2>
            <DestinationSearch
              onSelect={handleDestinationSelect}
              apiKey={ORS_API_KEY}
              disabled={isActive}
            />

            {/* Calculate Route button */}
            {destination && !journey && (
              <button
                onClick={calculateRoute}
                disabled={routeLoading || !gpsPosition}
                style={{
                  width: '100%',
                  height: '44px',
                  marginTop: 'var(--space-3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 'var(--space-2)',
                  fontSize: 'var(--font-size-body)',
                  fontWeight: 'var(--font-weight-body-lg)',
                  color: 'white',
                  backgroundColor: routeLoading
                    ? 'var(--color-primary-dark)'
                    : 'var(--color-primary)',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  cursor: routeLoading || !gpsPosition ? 'not-allowed' : 'pointer',
                  transition: 'all var(--duration-micro) var(--ease-standard)',
                  opacity: !gpsPosition ? 0.5 : 1,
                }}
              >
                {routeLoading ? (
                  <>
                    <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                    Calculating…
                  </>
                ) : (
                  'Calculate Route'
                )}
              </button>
            )}

            {/* Route error */}
            {routeError && (
              <p
                style={{
                  marginTop: 'var(--space-2)',
                  fontSize: 'var(--font-size-caption)',
                  color: 'var(--color-danger)',
                  animation: 'slideUpIn 150ms var(--ease-entrance)',
                }}
              >
                {routeError}
              </p>
            )}
          </div>

          {/* Simulation Toggle for Multi-Tab Testing */}
          {isActive && routePositions.length > 0 && (
            <div
              style={{
                padding: 'var(--space-4)',
                backgroundColor: isSimulating ? '#EFF6FF' : 'var(--color-neutral-100)',
                border: `1.5px solid ${isSimulating ? 'var(--color-primary)' : 'var(--color-neutral-200)'}`,
                borderRadius: 'var(--radius-lg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: 'var(--font-size-body)', fontWeight: 600, color: 'var(--color-neutral-900)' }}>
                  Movement Simulation
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-neutral-400)' }}>
                  Auto-travel route for 2-tab testing
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSimulating(!isSimulating)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: 'none',
                  backgroundColor: isSimulating ? 'var(--color-danger)' : 'var(--color-primary)',
                  color: 'white',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                {isSimulating ? (
                  <>
                    <Square size={14} fill="currentColor" /> Pause
                  </>
                ) : (
                  <>
                    <Play size={14} fill="currentColor" /> Simulate
                  </>
                )}
              </button>
            </div>
          )}

          {/* Journey Controls */}
          <JourneyControls
            status={journeyStatus}
            onStart={handleStartJourney}
            onStop={handleStopJourney}
            loading={journeyLoading}
            disabled={!journey}
          />
        </div>

        {/* Map Area */}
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
            {/* Ambulance position */}
            {currentPos && (
              <AmbulanceMarker
                position={[currentPos.latitude, currentPos.longitude]}
                isActive={isActive}
                label={`Ambulance ${user?.vehicleNumber || ''}`}
              />
            )}

            {/* Route polyline */}
            {routePositions.length > 0 && (
              <RoutePolyline positions={routePositions} animate={true} />
            )}

            {/* Destination marker */}
            {destination && (
              <DestinationMarker
                position={[destination.lat, destination.lng]}
                label={destination.label}
              />
            )}
          </MapView>
        </div>
      </div>

      {/* Responsive styles */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @media (max-width: 768px) {
          .ambulance-layout {
            flex-direction: column !important;
          }
          .ambulance-panel {
            width: 100% !important;
            min-width: unset !important;
            max-height: 40vh;
            flex-shrink: 1 !important;
          }
        }
      `}</style>
    </div>
  );
}
