import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, MapPin, X } from 'lucide-react';

const ORS_GEOCODE_URL = 'https://api.openrouteservice.org/geocode/autocomplete';

/**
 * DestinationSearch — autocomplete search bar using OpenRouteService geocoding.
 *
 * Props:
 *   onSelect: (place: { label, lat, lng }) => void — called when a result is chosen
 *   apiKey: string — OpenRouteService API key
 *   disabled: boolean — disables input when a journey is active
 */
export default function DestinationSearch({ onSelect, apiKey, disabled = false }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const debounceRef = useRef(null);
  const containerRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchPlaces = useCallback(
    async (text) => {
      if (!text || text.length < 3 || !apiKey) {
        setResults([]);
        setIsOpen(false);
        return;
      }

      setLoading(true);
      try {
        const response = await fetch(
          `${ORS_GEOCODE_URL}?api_key=${apiKey}&text=${encodeURIComponent(text)}&size=5`,
        );
        const data = await response.json();
        if (data.features && data.features.length > 0) {
          const places = data.features.map((f) => ({
            label: f.properties.label,
            lat: f.geometry.coordinates[1],
            lng: f.geometry.coordinates[0],
          }));
          setResults(places);
          setIsOpen(true);
        } else {
          setResults([]);
          setIsOpen(true);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [apiKey],
  );

  const handleInputChange = (e) => {
    const value = e.target.value;
    setQuery(value);
    setSelected(null);

    // Debounce 300ms
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchPlaces(value), 300);
  };

  const handleSelect = (place) => {
    setQuery(place.label);
    setSelected(place);
    setIsOpen(false);
    setResults([]);
    onSelect?.(place);
  };

  const handleClear = () => {
    setQuery('');
    setSelected(null);
    setResults([]);
    setIsOpen(false);
    onSelect?.(null);
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      {/* Search input */}
      <div style={{ position: 'relative' }}>
        <Search
          size={18}
          style={{
            position: 'absolute',
            left: '12px',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--color-neutral-400)',
            pointerEvents: 'none',
          }}
        />
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          disabled={disabled}
          placeholder="Search for a destination..."
          aria-label="Search destination"
          style={{
            width: '100%',
            height: '48px',
            padding: '0 40px 0 40px',
            fontSize: 'var(--font-size-body)',
            color: 'var(--color-neutral-900)',
            backgroundColor: disabled ? 'var(--color-neutral-100)' : 'var(--color-neutral-0)',
            border: '1.5px solid var(--color-neutral-200)',
            borderRadius: 'var(--radius-md)',
            outline: 'none',
            transition: 'border-color var(--duration-micro) var(--ease-standard)',
            cursor: disabled ? 'not-allowed' : 'text',
          }}
          onFocus={(e) => {
            if (!disabled) e.target.style.borderColor = 'var(--color-primary)';
            if (results.length > 0) setIsOpen(true);
          }}
          onBlur={(e) => {
            e.target.style.borderColor = 'var(--color-neutral-200)';
          }}
        />
        {/* Clear button */}
        {query && !disabled && (
          <button
            onClick={handleClear}
            aria-label="Clear search"
            style={{
              position: 'absolute',
              right: '8px',
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              border: 'none',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--color-neutral-100)',
              color: 'var(--color-neutral-400)',
              cursor: 'pointer',
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Dropdown results */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            backgroundColor: 'var(--color-neutral-0)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-2)',
            border: '1px solid var(--color-neutral-200)',
            zIndex: 50,
            maxHeight: '240px',
            overflowY: 'auto',
            animation: 'fadeIn 150ms var(--ease-entrance)',
          }}
        >
          {loading && (
            <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-neutral-400)', fontSize: 'var(--font-size-body)' }}>
              Searching...
            </div>
          )}

          {!loading && results.length === 0 && query.length >= 3 && (
            <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-neutral-400)', fontSize: 'var(--font-size-body)' }}>
              No results found
            </div>
          )}

          {!loading &&
            results.map((place, index) => (
              <button
                key={index}
                onClick={() => handleSelect(place)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-3)',
                  width: '100%',
                  padding: 'var(--space-3) var(--space-4)',
                  border: 'none',
                  borderBottom:
                    index < results.length - 1
                      ? '1px solid var(--color-neutral-100)'
                      : 'none',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: 'var(--font-size-body)',
                  color: 'var(--color-neutral-900)',
                  transition: 'background-color var(--duration-micro) var(--ease-standard)',
                  minHeight: '44px',
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = 'var(--color-neutral-100)')
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = 'transparent')
                }
              >
                <MapPin size={16} color="var(--color-neutral-400)" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {place.label}
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
