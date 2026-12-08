"use client";

import React, { useEffect, useRef } from "react";

/**
 * Subtle animated bottom-right stardust backdrop — lightweight, GPU-friendly,
 * non-interactive (pointer-events-none), adds calm organic depth to the app.
 */
export function StardustBackdrop() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const W = 440;
    const H = 360;
    canvas.width = W;
    canvas.height = H;

    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: W * (0.2 + ((i * 37) % 80) / 100),
      y: H * (0.2 + ((i * 53) % 80) / 100),
      r: 0.9 + (i % 3) * 0.65,
      vx: -0.06 - (i % 4) * 0.03,
      vy: -0.09 - (i % 5) * 0.025,
      phase: i * 0.7,
      cobalt: i % 3 !== 0,
    }));

    const tick = (now: number) => {
      ctx.clearRect(0, 0, W, H);
      const t = now * 0.001;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 10) p.x = W - 10;
        if (p.y < 10) p.y = H - 10;
        const alpha = 0.16 + 0.28 * (0.5 + 0.5 * Math.sin(t * 1.4 + p.phase));
        ctx.fillStyle = p.cobalt
          ? `rgba(96, 165, 250, ${alpha.toFixed(3)})`
          : `rgba(148, 163, 184, ${(alpha * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed right-0 bottom-0 z-0 h-[360px] w-[440px] overflow-hidden opacity-80"
    >
      <div className="absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-[var(--accent)]/10 blur-[90px]" />
      <canvas ref={ref} className="h-full w-full" />
    </div>
  );
}
