import { useEffect, useState, useRef } from 'react';
import { Polyline, useMap } from 'react-leaflet';

/**
 * RoutePolyline — renders the route with a progressive draw animation.
 *
 * The polyline is revealed segment by segment over ~600ms when `positions`
 * changes, rather than snapping in instantly.
 *
 * Props:
 *   positions: [[lat, lng], ...] — full route coordinates
 *   color: string — line color
 *   animate: boolean — whether to animate the draw
 */
export default function RoutePolyline({
  positions = [],
  color = '#1857E8',
  animate = true,
}) {
  const [visiblePositions, setVisiblePositions] = useState([]);
  const animFrameRef = useRef(null);
  const map = useMap();

  useEffect(() => {
    if (!positions || positions.length === 0) {
      setVisiblePositions([]);
      return;
    }

    if (!animate) {
      setVisiblePositions(positions);
      // Fit map to route bounds
      if (positions.length > 1) {
        map.fitBounds(positions, { padding: [50, 50] });
      }
      return;
    }

    // Animate: reveal positions progressively over ~600ms
    const totalPoints = positions.length;
    const duration = 600; // ms
    const startTime = performance.now();

    const step = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Use ease-out for smooth deceleration
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const pointsToShow = Math.max(2, Math.floor(totalPoints * easedProgress));

      setVisiblePositions(positions.slice(0, pointsToShow));

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        setVisiblePositions(positions);
        // Fit map to full route
        if (positions.length > 1) {
          map.fitBounds(positions, { padding: [50, 50] });
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [positions, animate, map]);

  if (!visiblePositions || visiblePositions.length < 2) return null;

  return (
    <Polyline
      positions={visiblePositions}
      pathOptions={{
        color,
        weight: 5,
        opacity: 0.8,
        lineCap: 'round',
        lineJoin: 'round',
      }}
    />
  );
}
