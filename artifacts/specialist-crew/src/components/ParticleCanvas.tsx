import { useEffect, useRef } from "react";

/** Fractional rectangle (0-1) that particles must avoid */
export interface ExcludeRect {
  x1: number; y1: number;
  x2: number; y2: number;
}

interface Particle {
  rx: number;
  ry: number;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseOpacity: number;
  isAccent: boolean;
  phase: number;
  orbitR: number;
  orbitSpeed: number;
}

interface Props {
  style?: React.CSSProperties;
  className?: string;
  /**
   * Fractional (0-1) zone the text occupies — particles won't home here.
   * Defaults to the approx. hero-text area: left 78%, bottom 68%.
   */
  exclude?: ExcludeRect;
}

const DEFAULT_EXCLUDE: ExcludeRect = {
  x1: 0.0,  // from left edge
  y1: 0.32, // from 32% top downward
  x2: 0.78, // to 78% of width
  y2: 0.96, // to near bottom
};

/** Returns true if (rx,ry) falls inside the exclude zone */
const inExclude = (rx: number, ry: number, ex: ExcludeRect) =>
  rx >= ex.x1 && rx <= ex.x2 && ry >= ex.y1 && ry <= ex.y2;

/** Generate a safe home position outside the excluded zone */
const safePos = (ex: ExcludeRect): { rx: number; ry: number } => {
  // Two guaranteed-safe sub-zones, weighted by area
  const topH  = ex.y1;                        // e.g. 0.32  — top band height
  const rightW = 1 - ex.x2;                   // e.g. 0.22  — right column width
  // If both bands are negligible, fall back to random
  if (topH + rightW < 0.05) {
    return { rx: Math.random(), ry: Math.random() };
  }
  const topArea   = topH * 1;
  const rightArea = rightW * 1;
  const useTop = Math.random() < topArea / (topArea + rightArea);

  if (useTop) {
    // Full width, above text
    return {
      rx: 0.03 + Math.random() * 0.94,
      ry: 0.03 + Math.random() * (topH - 0.03),
    };
  } else {
    // Right margin, full height
    return {
      rx: ex.x2 + 0.01 + Math.random() * (rightW - 0.01),
      ry: 0.03 + Math.random() * 0.94,
    };
  }
};

export default function ParticleCanvas({ style, className, exclude = DEFAULT_EXCLUDE }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const excludeRef = useRef<ExcludeRect>(exclude);
  excludeRef.current = exclude;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0;
    let animId: number;
    let particles: Particle[] = [];
    let t = 0;
    let idleScale = 1.0;

    const pointer = { x: -9999, y: -9999 };

    const CFG = {
      count:         110,
      repelRadius:   155,
      repelStrength: 8,
      returnSpeed:   0.038,
      friction:      0.86,
      connectDist:   115,
      connectAlpha:  0.16,
      dark:          "30, 30, 40",
      accent:        "248, 65, 37",
      accentRatio:   0.08,
      // Soft-zone repulsion: push particles out of text area
      zoneRepel:     0.6,
    };

    const build = () => {
      const ex = excludeRef.current;
      const density = Math.max(55, Math.min(CFG.count, Math.floor((w * h) / 4500)));
      particles = Array.from({ length: density }, () => {
        const { rx, ry } = safePos(ex);
        return {
          rx,
          ry,
          homeX: rx * w,
          homeY: ry * h,
          x:     rx * w,
          y:     ry * h,
          vx: 0,
          vy: 0,
          radius:      1.8 + Math.random() * 2.4,
          baseOpacity: 0.22 + Math.random() * 0.38,
          isAccent:    Math.random() < CFG.accentRatio,
          phase:       Math.random() * Math.PI * 2,
          orbitR:      5 + Math.random() * 13,
          orbitSpeed:  0.28 + Math.random() * 0.5,
        };
      });
    };

    const resize = () => {
      const prevW = w;
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      if (w === 0 || h === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width  = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      if (prevW === 0) {
        build();
      } else {
        const ex = excludeRef.current;
        particles.forEach(p => {
          // If home would land in exclude zone, regenerate a safe one
          if (inExclude(p.rx, p.ry, ex)) {
            const pos = safePos(ex);
            p.rx = pos.rx; p.ry = pos.ry;
          }
          p.homeX = p.rx * w;
          p.homeY = p.ry * h;
        });
      }
    };

    const obs = new ResizeObserver(resize);
    obs.observe(canvas);
    resize();

    const update = (p: Particle) => {
      const ex = excludeRef.current;
      const dt = t * p.orbitSpeed + p.phase;

      // Idle orbit around home
      const idleX = p.homeX + Math.sin(dt)        * p.orbitR * idleScale;
      const idleY = p.homeY + Math.cos(dt * 0.73) * p.orbitR * 0.6 * idleScale;

      // 1. Cursor repulsion
      const dx   = p.x - pointer.x;
      const dy   = p.y - pointer.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < CFG.repelRadius && dist > 1) {
        const force = Math.pow((CFG.repelRadius - dist) / CFG.repelRadius, 2);
        p.vx += (dx / dist) * force * CFG.repelStrength;
        p.vy += (dy / dist) * force * CFG.repelStrength;
        idleScale = Math.max(0, idleScale - 0.04);
      } else {
        idleScale = Math.min(1, idleScale + 0.004);
      }

      // 2. Soft zone repulsion — push particle OUT of text area if it strayed in
      const fx = p.x / w;
      const fy = p.y / h;
      if (inExclude(fx, fy, ex)) {
        // Find nearest edge and push toward it
        const toLeft   = (fx - ex.x1) * w;   // dist to left edge
        const toRight  = (ex.x2 - fx) * w;   // dist to right edge
        const toTop    = (fy - ex.y1) * h;   // dist to top edge
        const toBottom = (ex.y2 - fy) * h;   // dist to bottom edge
        const minD = Math.min(toLeft, toRight, toTop, toBottom);

        if (minD === toTop)    p.vy -= CFG.zoneRepel;
        else if (minD === toRight) p.vx += CFG.zoneRepel;
        else if (minD === toLeft)  p.vx -= CFG.zoneRepel;
        else                   p.vy += CFG.zoneRepel;
      }

      // 3. Spring back to idle target
      p.vx += (idleX - p.x) * CFG.returnSpeed;
      p.vy += (idleY - p.y) * CFG.returnSpeed;

      // 4. Friction
      p.vx *= CFG.friction;
      p.vy *= CFG.friction;

      // 5. Integrate
      p.x += p.vx;
      p.y += p.vy;
    };

    const drawConnections = () => {
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i], b = particles[j];
          const dx   = a.x - b.x;
          const dy   = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < CFG.connectDist) {
            const frac  = 1 - dist / CFG.connectDist;
            const alpha = frac * frac * CFG.connectAlpha;
            const col   = (a.isAccent || b.isAccent) ? CFG.accent : CFG.dark;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${col},${alpha})`;
            ctx.lineWidth   = 0.6;
            ctx.stroke();
          }
        }
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      t += 0.016;

      drawConnections();
      for (const p of particles) {
        update(p);
        const col = p.isAccent ? CFG.accent : CFG.dark;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${col},${p.baseOpacity})`;
        ctx.fill();
      }

      animId = requestAnimationFrame(draw);
    };

    draw();

    const onMove  = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    };
    const onLeave = () => { pointer.x = -9999; pointer.y = -9999; };
    const onTouch = (e: TouchEvent) => {
      if (!e.touches.length) return;
      const r  = canvas.getBoundingClientRect();
      const t0 = e.touches[0];
      pointer.x = t0.clientX - r.left;
      pointer.y = t0.clientY - r.top;
    };
    const onTouchEnd = () => { pointer.x = -9999; pointer.y = -9999; };

    const parent = canvas.parentElement ?? canvas;
    parent.addEventListener("mousemove",  onMove);
    parent.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("touchmove",  onTouch,    { passive: true });
    canvas.addEventListener("touchend",   onTouchEnd);

    return () => {
      cancelAnimationFrame(animId);
      obs.disconnect();
      parent.removeEventListener("mousemove",  onMove);
      parent.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("touchmove",  onTouch);
      canvas.removeEventListener("touchend",   onTouchEnd);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        position:      "absolute",
        inset:         0,
        width:         "100%",
        height:        "100%",
        pointerEvents: "none",
        ...style,
      }}
    />
  );
}
