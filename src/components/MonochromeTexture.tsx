"use client";

import React, { useEffect, useRef } from "react";

interface MonochromeTextureProps {
  className?: string;
  intensity?: number;
}

/**
 * Animated Monochrome Hue Background Texture
 * Adapts automatically to Light Mode (pearl/silver silk contours) and Dark Mode (obsidian/titanium contours).
 */
export function MonochromeTexture({
  className = "",
  intensity = 1,
}: MonochromeTextureProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let t = 0;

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
      const h = canvas.clientHeight || 720;

      ctx.clearRect(0, 0, w, h);

      const orbs = isDark
        ? [
            { x: w * (0.24 + 0.1 * Math.sin(t * 0.25)), y: h * (0.26 + 0.1 * Math.cos(t * 0.2)), r: Math.max(w, h) * 0.5, a: 0.09 * intensity, c: "226, 232, 240" },
            { x: w * (0.78 + 0.08 * Math.cos(t * 0.22)), y: h * (0.38 + 0.1 * Math.sin(t * 0.24)), r: Math.max(w, h) * 0.45, a: 0.07 * intensity, c: "148, 163, 184" },
          ]
        : [
            { x: w * (0.24 + 0.1 * Math.sin(t * 0.25)), y: h * (0.26 + 0.1 * Math.cos(t * 0.2)), r: Math.max(w, h) * 0.5, a: 0.14 * intensity, c: "148, 163, 184" },
            { x: w * (0.78 + 0.08 * Math.cos(t * 0.22)), y: h * (0.38 + 0.1 * Math.sin(t * 0.24)), r: Math.max(w, h) * 0.45, a: 0.11 * intensity, c: "100, 116, 139" },
          ];

      for (const orb of orbs) {
        const g = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        g.addColorStop(0, `rgba(${orb.c}, ${orb.a})`);
        g.addColorStop(0.55, `rgba(${orb.c}, ${orb.a * 0.35})`);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Smooth flowing monochrome contour lines
      ctx.lineWidth = 1.1;
      const lineCount = 14;
      for (let i = 0; i < lineCount; i++) {
        const ratio = i / lineCount;
        const baseY = h * (0.06 + ratio * 0.88);
        const alpha = (isDark ? 0.055 : 0.07) * (0.65 + 0.35 * Math.sin(t * 0.45 + i)) * intensity;
        ctx.strokeStyle = isDark
          ? `rgba(248, 250, 252, ${alpha})`
          : `rgba(15, 23, 42, ${alpha})`;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 26) {
          const w1 = Math.sin(x * 0.003 + t * 0.42 + i * 0.52) * 26;
          const w2 = Math.cos(x * 0.0065 - t * 0.28 + i * 0.78) * 11;
          const y = baseY + w1 + w2;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      if (!reducedMotion) {
        t += 0.011;
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.removeEventListener("resize", resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [intensity]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      <svg className="absolute inset-0 h-full w-full opacity-[0.045] mix-blend-overlay">
        <filter id="spartaSilkGrain">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#spartaSilkGrain)" />
      </svg>
    </div>
  );
}
