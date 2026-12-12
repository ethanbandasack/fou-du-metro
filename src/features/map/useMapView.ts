import { useCallback, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { panViewBox, zoomViewBox, type Point, type ViewBox } from '@/domain/geo';

interface Adjustment {
  frame: ViewBox;
  view: ViewBox;
}

// A change of lines creates a new frame. Discard adjustments made to the old one.
function viewFor(frame: ViewBox, adjustment?: Adjustment): ViewBox {
  return adjustment?.frame === frame ? adjustment.view : frame;
}

function toSvgPoint(event: { clientX: number; clientY: number }, inverse?: DOMMatrix): Point {
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
  return { x, y };
}

export function useMapView(frame: ViewBox) {
  const [adjustment, setAdjustment] = useState<Adjustment>();
  const view = viewFor(frame, adjustment);
  const drag = useRef<{ origin: Point; view: ViewBox; inverse: DOMMatrix } | null>(null);

  const zoomBy = useCallback((factor: number, center?: Point) => {
    setAdjustment(previous => ({ frame, view: zoomViewBox(viewFor(frame, previous), factor, center) }));
  }, [frame]);

  // A non-passive wheel listener keeps the page still while zooming.
  const ref = useCallback((svg: SVGSVGElement | null) => {
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomBy(event.deltaY > 0 ? 1.2 : 1 / 1.2, toSvgPoint(event, svg.getScreenCTM()?.inverse()));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  function onDoubleClick(event: MouseEvent<SVGSVGElement>) {
    zoomBy(0.5, toSvgPoint(event, event.currentTarget.getScreenCTM()?.inverse()));
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    const inverse = event.currentTarget.getScreenCTM()?.inverse();
    if (!inverse) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { origin: toSvgPoint(event, inverse), view, inverse };
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current;
    if (!start) return;
    const current = toSvgPoint(event, start.inverse);
    setAdjustment({ frame, view: panViewBox(start.view, start.origin, current) });
  }

  const endDrag = () => { drag.current = null; };
  const gestures = { ref, onDoubleClick, onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag };
  return { view, gestures, zoomBy, recenter: () => setAdjustment(undefined) };
}
