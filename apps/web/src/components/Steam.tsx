import { useEffect, useRef } from 'react';

interface Props {
  /** Where steam rises from, as fractions of the box (0–1). */
  originX?: number;
  originY?: number;
  /** Horizontal spread of the source, as a fraction of width. */
  spread?: number;
  density?: number;
  className?: string;
  /** Warm ember sparks mixed in. */
  embers?: boolean;
}

interface Puff {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  life: number;
  max: number;
  ember: boolean;
}

/** Soft rising steam drawn on a canvas. Pauses off-screen and respects reduced motion. */
export function Steam({ originX = 0.5, originY = 0.8, spread = 0.35, density = 34, className = '', embers = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const spawn = (warm = false): Puff => {
      const ember = embers && Math.random() < 0.18;
      return {
        x: w * originX + (Math.random() - 0.5) * w * spread,
        y: h * originY + (warm ? -Math.random() * h * 0.6 : Math.random() * 10),
        r: ember ? 1 + Math.random() * 1.6 : 14 + Math.random() * 22,
        vy: ember ? 0.5 + Math.random() * 0.7 : 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        life: warm ? Math.random() * 300 : 0,
        max: 260 + Math.random() * 220,
        ember,
      };
    };
    const puffs: Puff[] = Array.from({ length: density }, () => spawn(true));

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        p.life += 1;
        p.y -= p.vy;
        p.x += Math.sin(p.phase + p.life / 38) * (p.ember ? 0.5 : 0.28);
        if (!p.ember) p.r += 0.07;
        const t = p.life / p.max;
        if (t >= 1 || p.y < -40) {
          puffs[i] = spawn();
          continue;
        }
        const alpha = Math.sin(Math.PI * t);
        if (p.ember) {
          ctx.fillStyle = `rgba(255, ${150 + Math.floor(60 * (1 - t))}, 60, ${alpha * 0.9})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(255, 246, 232, ${alpha * 0.16})`);
          g.addColorStop(1, 'rgba(255, 246, 232, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (visible && !reduce) raf = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(draw);
    });
    io.observe(canvas);
    draw();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [originX, originY, spread, density, embers]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
