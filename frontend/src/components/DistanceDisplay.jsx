/**
 * DistanceDisplay — shows the distance in km with tabular numerals.
 * Prevents jitter as digits change (1.8 KM → 1.2 KM).
 *
 * Props:
 *   distance: number — distance in meters
 */
export default function DistanceDisplay({ distance }) {
  if (distance == null) return null;

  const km = (distance / 1000).toFixed(1);

  return (
    <span
      className="tabular-nums"
      style={{
        fontSize: '2rem',
        fontWeight: 700,
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '-0.02em',
        color: 'var(--color-danger)',
        lineHeight: 1,
      }}
    >
      {km}
      <span
        style={{
          fontSize: '0.875rem',
          fontWeight: 600,
          marginLeft: '4px',
          color: 'var(--color-neutral-700)',
        }}
      >
        KM
      </span>
    </span>
  );
}
