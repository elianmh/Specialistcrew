import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/** Width preference persisted per user in localStorage. Returns the preferred width (unclamped). */
export function usePaneWidth(storageKey: string | null, def: number, min: number, max: number) {
  const read = useCallback(() => {
    if (!storageKey) return def;
    try {
      const v = Number(localStorage.getItem(storageKey));
      return Number.isFinite(v) && v >= min && v <= max ? v : def;
    } catch { return def; }
  }, [storageKey, def, min, max]);
  const [width, setW] = useState(read);
  useEffect(() => { setW(read()); }, [read]);
  const setWidth = useCallback((w: number) => {
    const n = Math.round(Math.min(max, Math.max(min, w)));
    setW(n);
    if (storageKey) { try { localStorage.setItem(storageKey, String(n)); } catch { /* ignore */ } }
  }, [storageKey, min, max]);
  const reset = useCallback(() => {
    setW(def);
    if (storageKey) { try { localStorage.removeItem(storageKey); } catch { /* ignore */ } }
  }, [storageKey, def]);
  return { width, setWidth, reset };
}

/** Observe the content-box width of an element. */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width;
      if (w != null) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

type HandleProps = {
  /** Current effective (clamped) width of the controlled pane. */
  value: number;
  min: number;
  /** Effective max given available space. */
  max: number;
  onChange: (w: number) => void;
  onReset: () => void;
  /** +1 when dragging right grows the pane (pane is left of handle), -1 when pane is right of handle. */
  direction?: 1 | -1;
  label: string;
  className?: string;
  testId?: string;
  /** Optional absolute left offset (px) when the handle is positioned over a grid. */
  offset?: number;
};

/** Accessible vertical separator: pointer drag, arrows (Shift = 40px), Home/End, Enter/double-click resets. */
export function ResizeHandle({ value, min, max, onChange, onReset, direction = 1, label, className, testId, offset }: HandleProps) {
  const drag = useRef<{ x: number; w: number; id: number; prevCursor: string; prevSelect: string } | null>(null);
  const [active, setActive] = useState(false);
  const hi = Math.max(min, max);

  const end = useCallback((el: HTMLElement | null) => {
    const d = drag.current;
    if (!d) return;
    try { el?.releasePointerCapture(d.id); } catch { /* ignore */ }
    document.body.style.cursor = d.prevCursor;
    document.body.style.userSelect = d.prevSelect;
    drag.current = null;
    setActive(false);
  }, []);

  useEffect(() => () => {
    const d = drag.current;
    if (d) { document.body.style.cursor = d.prevCursor; document.body.style.userSelect = d.prevSelect; }
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, w: value, id: e.pointerId, prevCursor: document.body.style.cursor, prevSelect: document.body.style.userSelect };
    // Only suppress selection while dragging; restored on up/cancel.
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    setActive(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    onChange(Math.min(hi, Math.max(min, d.w + (e.clientX - d.x) * direction)));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 12;
    let n: number | null = null;
    if (e.key === "ArrowLeft") n = value - step * direction;
    else if (e.key === "ArrowRight") n = value + step * direction;
    else if (e.key === "Home") n = min;
    else if (e.key === "End") n = hi;
    else if (e.key === "Enter") { e.preventDefault(); onReset(); return; }
    if (n == null) return;
    e.preventDefault();
    onChange(Math.min(hi, Math.max(min, n)));
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={Math.round(hi)}
      tabIndex={0}
      title={`${label}. Arrastra o usa las flechas; doble clic o Enter restablece.`}
      className={className}
      style={offset != null ? { left: offset } : undefined}
      data-dragging={active ? "true" : undefined}
      data-testid={testId}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={e => end(e.currentTarget)}
      onPointerCancel={e => end(e.currentTarget)}
      onLostPointerCapture={e => end(e.currentTarget)}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
    />
  );
}
