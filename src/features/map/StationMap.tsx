import { memo, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { zoomViewBox, type Point, type ViewBox } from '@/domain/geo';
import type { Line } from '@/domain/network';
import { mapGeometry } from '@/features/map/geometry';
import { MapLayers, type MapDisplay } from '@/features/map/MapLayers';

interface StationMapProps extends MapDisplay {
  lines: Line[];
  onShowUnfoundChange: (show: boolean) => void;
}

function toSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number, matrix?: DOMMatrix): Point {
  const inverse = matrix ?? svg.getScreenCTM()?.inverse();
  const point = new DOMPoint(clientX, clientY).matrixTransform(inverse);
  return { x: point.x, y: point.y };
}

export const StationMap = memo(function StationMap({ lines, onShowUnfoundChange, ...display }: StationMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ origin: Point; view: ViewBox; inverse: DOMMatrix } | null>(null);

  const geometry = useMemo(() => mapGeometry(lines), [lines]);
  const { initialView } = geometry;
  const [view, setView] = useState(initialView);
  // Reframe when the lines in play change.
  const [framed, setFramed] = useState(initialView);
  if (framed !== initialView) {
    setFramed(initialView);
    setView(initialView);
  }

  // Wheel zoom needs a non-passive listener to keep the page from scrolling.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const center = toSvgPoint(svg, event.clientX, event.clientY);
      setView(v => zoomViewBox(v, event.deltaY > 0 ? 1.2 : 1 / 1.2, center));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const zoomBy = (factor: number) =>
    setView(v => zoomViewBox(v, factor, { x: v.x + v.width / 2, y: v.y + v.height / 2 }));

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const inverse = svg?.getScreenCTM()?.inverse();
    if (!svg || !inverse) return;
    svg.setPointerCapture(event.pointerId);
    drag.current = { origin: toSvgPoint(svg, event.clientX, event.clientY, inverse), view, inverse };
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const start = drag.current;
    if (!svg || !start) return;
    const current = toSvgPoint(svg, event.clientX, event.clientY, start.inverse);
    setView({ ...start.view, x: start.view.x - (current.x - start.origin.x), y: start.view.y - (current.y - start.origin.y) });
  };

  const endDrag = () => { drag.current = null; };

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
          <button onClick={() => setView(initialView)} className="p-1.5 border border-border hover:bg-muted" title="Recentrer"><Maximize2 size={14} /></button>
        </div>
      </header>
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
        className="w-full h-[55vh] min-h-[320px] bg-muted touch-none cursor-grab active:cursor-grabbing select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={(e) => svgRef.current && setView(v => zoomViewBox(v, 1 / 2, toSvgPoint(svgRef.current!, e.clientX, e.clientY)))}
        role="img"
        aria-label="Carte des gares"
      >
        <MapLayers geometry={geometry} width={view.width} {...display} />
      </svg>
    </section>
  );
});
