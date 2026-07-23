import { useEffect, useRef } from "react";

interface Particle {
  rx: number;   // home X as fraction of width  (0–1)
  ry: number;   // home Y as fraction of height (0–1)
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  isAccent: boolean;
  phase: number;  // for mobile ambient wave
}

interface Props {
  count?: number;
  style?: React.CSSProperties;
  className?: string;
}

const isMobile = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

export default function ParticleCanvas({ count = 110, style, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let animId: number;
    let particles: Particle[] = [];
    let mobile = isMobile();
    let t = 0; // time counter for ambient animation

    const pointer = { x: -9999, y: -9999, active: false };

    // ── Config ───────────────────────────────────────────
    const CFG = {
      repelRadius:   mobile ? 80 : 130,
      repelStrength: mobile ? 3  : 6,
      returnSpeed:   0.045,   // spring constant — pulls back to home
      friction:      0.87,    // velocity damping each frame
      connectDist:   mobile ? 70 : 110,
      connectAlpha:  0.12,
      dotColorDark:  "56, 62, 72",      // dark neutral
      dotColorAccent: "248, 65, 37",    // brand orange
      accentRatio:   0.06,              // 6% of dots are orange
    };

    // ── Build particles from relative positions ──────────
    const buildParticles = (newW: number, newH: number) => {
      const density = Math.min(count, Math.floor((newW * newH) / 4800));
      particles = Array.from({ length: density }, () => {
        const rx = Math.random();
        const ry = Math.random();
        return {
          rx,
          ry,
          homeX: rx * newW,
          homeY: ry * newH,
          x: rx * newW,
          y: ry * newH,
          vx: 0,
          vy: 0,
          radius: Math.random() * 2.2 + 1,
          opacity: Math.random() * 0.28 + 0.08,
          isAccent: Math.random() < CFG.accentRatio,
          phase: Math.random() * Math.PI * 2,
        };
      });
    };

    // ── Rescale home positions on resize ─────────────────
    const rescaleParticles = (newW: number, newH: number) => {
      particles.forEach((p) => {
        p.homeX = p.rx * newW;
        p.homeY = p.ry * newH;
        // Clamp position so they don't fly off screen
        p.x = Math.min(p.x, newW);
        p.y = Math.min(p.y, newH);
      });
    };

    // ── Resize handler ────────────────────────────────────
    const resize = () => {
      const prevW = w;
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      mobile = isMobile();
      CFG.repelRadius   = mobile ? 80 : 130;
      CFG.repelStrength = mobile ? 3 : 6;
      CFG.connectDist   = mobile ? 70 : 110;

      if (prevW === 0) {
        buildParticles(w, h);
      } else {
        rescaleParticles(w, h);
      }
    };

    const obs = new ResizeObserver(resize);
    obs.observe(canvas);
    resize();

    // ── Physics update ────────────────────────────────────
    const update = (p: Particle) => {
      if (mobile) {
        // Ambient sine-wave drift around home (no mouse needed)
        const waveX = Math.sin(t * 0.6 + p.phase) * 6;
        const waveY = Math.cos(t * 0.45 + p.phase * 1.3) * 4;
        const tx = p.homeX + waveX;
        const ty = p.homeY + waveY;
        p.vx += (tx - p.x) * CFG.returnSpeed;
        p.vy += (ty - p.y) * CFG.returnSpeed;
      } else {
        // 1. Repel from cursor
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < CFG.repelRadius && dist > 0) {
          const force = ((CFG.repelRadius - dist) / CFG.repelRadius) ** 2;
          p.vx += (dx / dist) * force * CFG.repelStrength;
          p.vy += (dy / dist) * force * CFG.repelStrength;
        }

        // 2. Spring back to home
        p.vx += (p.homeX - p.x) * CFG.returnSpeed;
        p.vy += (p.homeY - p.y) * CFG.returnSpeed;
      }

      // 3. Friction damping
      p.vx *= CFG.friction;
      p.vy *= CFG.friction;

      // 4. Integrate
      p.x += p.vx;
      p.y += p.vy;
    };

    // ── Draw single dot ───────────────────────────────────
    const drawDot = (p: Particle) => {
      const color = p.isAccent ? CFG.dotColorAccent : CFG.dotColorDark;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color}, ${p.opacity})`;
      ctx.fill();
    };

    // ── Draw connection lines ─────────────────────────────
    const drawConnections = () => {
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < CFG.connectDist) {
            const alpha = ((1 - dist / CFG.connectDist) ** 2) * CFG.connectAlpha;
            const color = (a.isAccent || b.isAccent) ? CFG.dotColorAccent : CFG.dotColorDark;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${color}, ${alpha})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }
    };

    // ── Animation loop ────────────────────────────────────
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      t += 0.016; // ~60fps increment

      drawConnections();
      for (const p of particles) {
        update(p);
        drawDot(p);
      }

      animId = requestAnimationFrame(draw);
    };

    draw();

    // ── Pointer events (desktop) ──────────────────────────
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
      pointer.active = false;
    };

    // ── Touch events (mobile) ─────────────────────────────
    const onTouch = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const rect = canvas.getBoundingClientRect();
      const t0 = e.touches[0];
      pointer.x = t0.clientX - rect.left;
      pointer.y = t0.clientY - rect.top;
      CFG.repelRadius   = 100;
      CFG.repelStrength = 5;
    };
    const onTouchEnd = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("touchmove", onTouch, { passive: true });
    canvas.addEventListener("touchend", onTouchEnd);

    return () => {
      cancelAnimationFrame(animId);
      obs.disconnect();
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("touchmove", onTouch);
      canvas.removeEventListener("touchend", onTouchEnd);
    };
  }, [count]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "auto", // capture mouse events
        zIndex: 2,
        cursor: "default",
        ...style,
      }}
    />
  );
}
