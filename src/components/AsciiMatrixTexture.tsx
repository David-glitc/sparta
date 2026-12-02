"use client";

import React, { useEffect, useRef } from "react";

/**
 * Tiny Monochrome ASCII-Matrix Background Texture
 * Renders a whisper-soft drifting grid of `. · : + / \ Λ` glyphs that adapts to Light & Dark modes.
 */
export function AsciiMatrixTexture({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const glyphs = [".", "·", ":", "+", "/", "Λ", "·", "."];
    let raf = 0;
    let tick = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const isDark = document.documentElement.classList.contains("dark");
      const w = canvas.clientWidth || 1200;
      const h = canvas.clientHeight || 800;
      ctx.clearRect(0, 0, w, h);

      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      const gap = 28;

      for (let y = 14; y < h; y += gap) {
        for (let x = 12; x < w; x += gap) {
          const wave = Math.sin(x * 0.014 + tick * 0.6) * Math.cos(y * 0.014 - tick * 0.45);
          if (wave < 0.05) continue;
          const idx = Math.abs(Math.floor((x + y + tick * 12) / 17)) % glyphs.length;
          const alpha = (isDark ? 0.09 : 0.085) * wave;
          ctx.fillStyle = isDark
            ? `rgba(226, 232, 240, ${alpha.toFixed(3)})`
            : `rgba(15, 23, 42, ${alpha.toFixed(3)})`;
          ctx.fillText(glyphs[idx], x, y);
        }
      }

      if (!reduced) {
        tick += 0.015;
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.removeEventListener("resize", resize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 h-full w-full ${className}`}
    />
  );
}
