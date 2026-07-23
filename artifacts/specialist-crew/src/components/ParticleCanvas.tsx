import { useEffect, useRef } from "react";

interface Particle {
  rx: number;    // home X as fraction of width  (0–1)
  ry: number;    // home Y as fraction of height (0–1)
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseOpacity: number;
  isAccent: boolean;
  phase: number;   // individual wave phase offset
  orbitR: number;  // idle orbit radius
  orbitSpeed: number;
}

interface Props {
  style?: React.CSSProperties;
  className?: string;
}

export default function ParticleCanvas({ style, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0, h = 0;
    let animId: number;
    let particles: Particle[] = [];
    let t = 0;

    // Pointer state — starts far away so idle animation runs immediately
    const pointer = { x: -9999, y: -9999 };

    // ── Config ────────────────────────────────────────────
    const CFG = {
      count:          120,
      repelRadius:    160,
      repelStrength:  9,
      returnSpeed:    0.04,   // spring constant
      friction:       0.85,
      connectDist:    120,
      connectAlpha:   0.18,
      idleOrbitScale: 1.0,    // multiplier for idle orbit (reduced when cursor active)
      dark:           "30, 30, 40",
      accent:         "248, 65, 37",
      accentRatio:    0.08,
    };

    // ── Build particles ───────────────────────────────────
    const build = () => {
      const density = Math.max(60, Math.min(CFG.count, Math.floor((w * h) / 4500)));
      particles = Array.from({ length: density }, () => {
        const rx = 0.04 + Math.random() * 0.92;
        const ry = 0.04 + Math.random() * 0.92;
        return {
          rx,
          ry,
          homeX: rx * w,
          homeY: ry * h,
          x: rx * w,
          y: ry * h,
          vx: 0,
          vy: 0,
          radius:      1.8 + Math.random() * 2.4,        // 1.8–4.2 px
          baseOpacity: 0.22 + Math.random() * 0.38,      // 0.22–0.60
          isAccent:    Math.random() < CFG.accentRatio,
          phase:       Math.random() * Math.PI * 2,
          orbitR:      6 + Math.random() * 14,           // idle orbit radius px
          orbitSpeed:  0.3 + Math.random() * 0.5,        // radians/sec
        };
      });
    };

    // ── Resize ────────────────────────────────────────────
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
        // Rescale home positions proportionally
        particles.forEach(p => {
          p.homeX = p.rx * w;
          p.homeY = p.ry * h;
        });
      }
    };

    const obs = new ResizeObserver(resize);
    obs.observe(canvas);
    resize();

    // ── Physics update per particle ───────────────────────
    const update = (p: Particle) => {
      const dt = t * p.orbitSpeed + p.phase;

      // Idle orbit target — always active, attenuates when cursor is close
      const idleX = p.homeX + Math.sin(dt) * p.orbitR * CFG.idleOrbitScale;
      const idleY = p.homeY + Math.cos(dt * 0.73) * p.orbitR * 0.6 * CFG.idleOrbitScale;

      // 1. Cursor repulsion
      const dx   = p.x - pointer.x;
      const dy   = p.y - pointer.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < CFG.repelRadius && dist > 1) {
        const force = Math.pow((CFG.repelRadius - dist) / CFG.repelRadius, 2);
        p.vx += (dx / dist) * force * CFG.repelStrength;
        p.vy += (dy / dist) * force * CFG.repelStrength;
        // Dampen idle orbit while being repelled
        CFG.idleOrbitScale = Math.max(0, CFG.idleOrbitScale - 0.05);
      } else {
        CFG.idleOrbitScale = Math.min(1, CFG.idleOrbitScale + 0.005);
      }

      // 2. Spring toward idle-orbit target
      p.vx += (idleX - p.x) * CFG.returnSpeed;
      p.vy += (idleY - p.y) * CFG.returnSpeed;

      // 3. Friction
      p.vx *= CFG.friction;
      p.vy *= CFG.friction;

      // 4. Integrate
      p.x += p.vx;
      p.y += p.vy;
    };

    // ── Connection lines ──────────────────────────────────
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

    // ── Main loop ─────────────────────────────────────────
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

    // ── Mouse events ──────────────────────────────────────
    const onMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    };
    const onLeave = () => { pointer.x = -9999; pointer.y = -9999; };

    // ── Touch events ──────────────────────────────────────
    const onTouch = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const r  = canvas.getBoundingClientRect();
      const t0 = e.touches[0];
      pointer.x = t0.clientX - r.left;
      pointer.y = t0.clientY - r.top;
    };
    const onTouchEnd = () => { pointer.x = -9999; pointer.y = -9999; };

    // Attach to parent element so cursor doesn't need to be exactly on canvas
    const parent = canvas.parentElement ?? canvas;
    parent.addEventListener("mousemove", onMove);
    parent.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("touchmove",  onTouch,    { passive: true });
    canvas.addEventListener("touchend",   onTouchEnd);

    return () => {
      cancelAnimationFrame(animId);
      obs.disconnect();
      parent.removeEventListener("mousemove", onMove);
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
        pointerEvents: "none",   // let clicks pass through to hero
        ...style,
      }}
    />
  );
}
