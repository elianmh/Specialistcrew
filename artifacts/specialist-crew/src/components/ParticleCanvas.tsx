import { useEffect, useRef } from "react";

interface Particle {
  rx: number; ry: number;
  homeX: number; homeY: number;
  x: number; y: number;
  vx: number; vy: number;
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
    let idleScale = 1.0;
    const pointer = { x: -9999, y: -9999 };

    const CFG = {
      count:         120,
      repelRadius:   155,
      repelStrength: 8,
      returnSpeed:   0.038,
      friction:      0.86,
      connectDist:   115,
      connectAlpha:  0.16,
      dark:          "30, 30, 40",
      accent:        "248, 65, 37",
      accentRatio:   0.08,
    };

    const build = () => {
      const density = Math.max(60, Math.min(CFG.count, Math.floor((w * h) / 4500)));
      particles = Array.from({ length: density }, () => {
        const rx = 0.03 + Math.random() * 0.94;
        const ry = 0.03 + Math.random() * 0.94;
        return {
          rx, ry,
          homeX: rx * w, homeY: ry * h,
          x: rx * w,     y: ry * h,
          vx: 0, vy: 0,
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
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width  = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      if (prevW === 0) {
        build();
      } else {
        particles.forEach(p => {
          p.homeX = p.rx * w;
          p.homeY = p.ry * h;
        });
      }
    };

    const obs = new ResizeObserver(resize);
    obs.observe(canvas);
    resize();

    const update = (p: Particle) => {
      const dt = t * p.orbitSpeed + p.phase;
      const idleX = p.homeX + Math.sin(dt)        * p.orbitR * idleScale;
      const idleY = p.homeY + Math.cos(dt * 0.73) * p.orbitR * 0.6 * idleScale;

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

      p.vx += (idleX - p.x) * CFG.returnSpeed;
      p.vy += (idleY - p.y) * CFG.returnSpeed;
      p.vx *= CFG.friction;
      p.vy *= CFG.friction;
      p.x  += p.vx;
      p.y  += p.vy;
    };

    const drawConnections = () => {
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i], b = particles[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const d  = Math.sqrt(dx * dx + dy * dy);
          if (d < CFG.connectDist) {
            const alpha = Math.pow(1 - d / CFG.connectDist, 2) * CFG.connectAlpha;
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
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.isAccent ? CFG.accent : CFG.dark},${p.baseOpacity})`;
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
    const onLeave    = () => { pointer.x = -9999; pointer.y = -9999; };
    const onTouch    = (e: TouchEvent) => {
      if (!e.touches.length) return;
      const r = canvas.getBoundingClientRect();
      pointer.x = e.touches[0].clientX - r.left;
      pointer.y = e.touches[0].clientY - r.top;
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
