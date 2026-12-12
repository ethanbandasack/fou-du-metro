import { memo } from 'react';
import type { MapGeometry } from '@/features/map/geometry';

export interface MapDisplay {
  found: ReadonlySet<string>;
  /** Keys to emphasise (latest finds). */
  highlighted: string[];
  revealAll: boolean;
  showUnfound: boolean;
}

interface MapLayersProps extends MapDisplay {
  geometry: MapGeometry;
  width: number;
}

/** Labels appear once the visible width is below this many kilometres. */
const LABEL_MAX_WIDTH_KM = 14;
const UNFOUND_COLOR = '#9CA3AF';

/** Panning changes the SVG viewBox. Only zoom and game changes affect the drawing. */
export const MapLayers = memo(function MapLayers({
  geometry: { paths, stops, labels }, width, found, highlighted, revealAll, showUnfound,
}: MapLayersProps) {
  const dotRadius = width * 0.005;
  const showLabels = width < LABEL_MAX_WIDTH_KM;
  const recent = new Set(highlighted);

  return (
    <>
      {paths.map(({ id, points, color }) => (
        <polyline
          key={id}
          points={points}
          fill="none"
          stroke={color}
          strokeWidth={2.5}
          strokeOpacity={0.5}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {stops.map(({ stop, color, x, y }) => {
        const isFound = found.has(stop.key);
        const known = isFound || revealAll;
        if (!known && !showUnfound) return null;
        return (
          <circle
            key={`${stop.id}-${stop.order}`}
            cx={x}
            cy={y}
            r={known ? dotRadius * 1.3 : dotRadius * 0.8}
            fill={known ? color : UNFOUND_COLOR}
            fillOpacity={isFound || !known ? 1 : 0.45}
            stroke="var(--card)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          >
            <title>{known ? stop.name : '?'}</title>
          </circle>
        );
      })}

      {stops
        .filter(({ stop }) => recent.has(stop.key))
        .map(({ stop, x, y }) => (
          <circle
            key={`highlight-${stop.id}`}
            cx={x}
            cy={y}
            r={dotRadius * 3}
            fill="none"
            stroke="#16A34A"
            strokeWidth={3}
            vectorEffect="non-scaling-stroke"
            className="animate-pulse"
          />
        ))}

      {showLabels &&
        labels.map(({ stop, x, y }) => {
          if (!revealAll && !found.has(stop.key)) return null;
          return (
            <text
              key={`label-${stop.key}`}
              x={x + dotRadius * 1.6}
              y={y + dotRadius}
              fontSize={width * 0.013}
              className="font-parisine fill-foreground"
              stroke="var(--muted)"
              strokeWidth={width * 0.003}
              style={{ paintOrder: 'stroke' }}
            >
              {stop.name}
            </text>
          );
        })}
    </>
  );
});
