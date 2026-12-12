import { memo, useMemo } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import type { Line } from '@/domain/network';
import { mapGeometry } from '@/features/map/geometry';
import { MapLayers, type MapDisplay } from '@/features/map/MapLayers';
import { useMapView } from '@/features/map/useMapView';

interface StationMapProps extends MapDisplay {
  lines: Line[];
  onShowUnfoundChange: (show: boolean) => void;
}

export const StationMap = memo(function StationMap({ lines, onShowUnfoundChange, ...display }: StationMapProps) {
  const geometry = useMemo(() => mapGeometry(lines), [lines]);
  const { view, gestures, zoomBy, recenter } = useMapView(geometry.initialView);

  return (
    <section className="bg-card border border-border shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-border">
        <h3 className="text-sm font-bold">Carte</h3>
        <div className="flex items-center gap-2 text-[11px] font-bold">
          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <input type="checkbox" checked={display.showUnfound} onChange={(e) => onShowUnfoundChange(e.target.checked)} />
            Gares à trouver
          </label>
          <button onClick={() => zoomBy(1 / 1.5)} className="p-1.5 border border-border hover:bg-muted" title="Zoomer"><Plus size={14} /></button>
          <button onClick={() => zoomBy(1.5)} className="p-1.5 border border-border hover:bg-muted" title="Dézoomer"><Minus size={14} /></button>
          <button onClick={recenter} className="p-1.5 border border-border hover:bg-muted" title="Recentrer"><Maximize2 size={14} /></button>
        </div>
      </header>
      <svg
        {...gestures}
        viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
        className="w-full h-[55vh] min-h-[320px] bg-muted touch-none cursor-grab active:cursor-grabbing select-none"
        role="img"
        aria-label="Carte des gares"
      >
        <MapLayers geometry={geometry} width={view.width} {...display} />
      </svg>
    </section>
  );
});
