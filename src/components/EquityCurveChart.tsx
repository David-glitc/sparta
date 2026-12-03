"use client";

import React, { useMemo, useState } from "react";
import { playClickSound } from "@/lib/sound";

export type TimeframeKey = "24H" | "7D" | "30D" | "ALL";

interface CurvePoint {
  label: string;
  value: number;
}

const DEFAULT_SERIES: Record<TimeframeKey, CurvePoint[]> = {
  "24H": [
    { label: "00:00", value: 1120.4 },
    { label: "03:00", value: 1144.2 },
    { label: "06:00", value: 1108.8 },
    { label: "09:00", value: 1168.5 },
    { label: "12:00", value: 1194.0 },
    { label: "15:00", value: 1222.4 },
    { label: "18:00", value: 1196.2 },
    { label: "21:00", value: 1239.9 },
    { label: "Now", value: 1248.6 },
  ],
  "7D": [
    { label: "Mon", value: 940.0 },
    { label: "Tue", value: 988.5 },
    { label: "Wed", value: 962.2 },
    { label: "Thu", value: 1052.8 },
    { label: "Fri", value: 1124.4 },
    { label: "Sat", value: 1198.0 },
    { label: "Sun", value: 1248.6 },
  ],
  "30D": [
    { label: "W1", value: 780.0 },
    { label: "W1+", value: 854.3 },
    { label: "W2", value: 816.6 },
    { label: "W2+", value: 928.4 },
    { label: "W3", value: 1022.0 },
    { label: "W3+", value: 1104.2 },
    { label: "W4", value: 1188.8 },
    { label: "Now", value: 1248.6 },
  ],
  ALL: [
    { label: "Sep", value: 500.0 },
    { label: "Oct", value: 642.5 },
    { label: "Nov", value: 858.0 },
    { label: "Dec", value: 1248.6 },
  ],
};

function buildCatmullRom(pts: Array<{ x: number; y: number }>): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

interface EquityCurveChartProps {
  currentValueUsd?: number;
  subtitle?: string;
  series?: Record<TimeframeKey, CurvePoint[]>;
  compact?: boolean;
}

export function EquityCurveChart({
  currentValueUsd,
  subtitle,
  series,
  compact = false,
}: EquityCurveChartProps) {
  const [tf, setTf] = useState<TimeframeKey>("24H");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const activeSeries = useMemo(() => {
    const base = (series ?? DEFAULT_SERIES)[tf];
    if (typeof currentValueUsd !== "number" || base.length === 0) return base;
    const last = base[base.length - 1].value || 1;
    const scale = currentValueUsd / last;
    return base.map((pt, i) => ({
      ...pt,
      value: i === base.length - 1 ? currentValueUsd : Number((pt.value * scale).toFixed(2)),
    }));
  }, [series, tf, currentValueUsd]);

  const startVal = activeSeries[0]?.value ?? 0;
  const displayIdx = hoverIdx ?? activeSeries.length - 1;
  const displayPoint = activeSeries[displayIdx] ?? { label: tf.toLowerCase(), value: 0 };
  const deltaUsd = displayPoint.value - startVal;
  const deltaPct = startVal > 0 ? (deltaUsd / startVal) * 100 : 0;
  const isPositive = deltaUsd >= 0;
  const strokeColor = isPositive ? "#10D87E" : "#FF5A52";

  const width = 480;
  const height = compact ? 148 : 186;
  const padL = 8;
  const padR = 54;
  const padT = 18;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { linePath, areaPath, coords, baseY, minV, maxV, midV, highPt, lowPt } = useMemo(() => {
    const vals = activeSeries.map((p) => p.value);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = Math.max(1, maxVal - minVal);
    const pts = activeSeries.map((p, i) => {
      const x =
        activeSeries.length === 1
          ? padL + plotW / 2
          : padL + (i / (activeSeries.length - 1)) * plotW;
      const y = padT + (1 - (p.value - minVal) / span) * plotH;
      return { x, y, ...p };
    });

    const d = buildCatmullRom(pts);
    const bottomY = height - padB;
    const area =
      pts.length > 0
        ? `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${bottomY} L ${pts[0].x.toFixed(1)} ${bottomY} Z`
        : "";
    const refY = padT + (1 - (startVal - minVal) / span) * plotH;

    let hi = pts[0];
    let lo = pts[0];
    for (const p of pts) {
      if (p.value > hi.value) hi = p;
      if (p.value < lo.value) lo = p;
    }

    return {
      linePath: d,
      areaPath: area,
      coords: pts,
      baseY: refY,
      minV: minVal,
      maxV: maxVal,
      midV: (minVal + maxVal) / 2,
      highPt: hi,
      lowPt: lo,
    };
  }, [activeSeries, height, plotH, plotW, startVal]);

  const activeCoord = coords[displayIdx];
  const gradId = `eq-grad-${tf}-${isPositive ? "up" : "dn"}`;

  const scrubFromClientX = (clientX: number, el: SVGSVGElement) => {
    const rect = el.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    let best = 0;
    let bestDist = Infinity;
    coords.forEach((c, i) => {
      const dist = Math.abs(c.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    setHoverIdx(best);
  };

  return (
    <div className="rounded-2xl border border-[#D7DDE8] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
      {/* Header Row: Big USD Value + Timeframe Pills */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="tabular-nums">
          <div className="flex items-center gap-2">
            <span className="text-3xl font-extrabold tracking-[-0.03em] text-[#0C1220] dark:text-white">
              $
              {displayPoint.value.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                isPositive
                  ? "bg-[#E6F7EF] text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]"
                  : "bg-[#FEECEB] text-[#D92D20] dark:bg-[#2E1418] dark:text-[#FF5A52]"
              }`}
            >
              {isPositive ? "+" : ""}
              {deltaPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs font-bold">
            <span className={isPositive ? "text-[#00B86B] dark:text-[#10D87E]" : "text-[#F04438] dark:text-[#FF5A52]"}>
              {isPositive ? "+" : "-"}${Math.abs(deltaUsd).toFixed(2)}
            </span>
            <span className="text-[#6C778C] dark:text-[#7E879E]">
              {hoverIdx !== null ? `@ ${displayPoint.label}` : subtitle ?? tf.toLowerCase()}
            </span>
          </div>
        </div>

        <div className="inline-flex items-center rounded-xl border border-[#D7DDE8] bg-[#F3F5FA] p-0.5 dark:border-[#1F2536] dark:bg-[#0B0D14]">
          {(["24H", "7D", "30D", "ALL"] as TimeframeKey[]).map((key) => {
            const active = tf === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playClickSound();
                  setTf(key);
                  setHoverIdx(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                  active
                    ? "bg-[#0C1220] text-white dark:bg-[#232A3E] dark:text-white"
                    : "text-[#6C778C] hover:text-[#0C1220] dark:text-[#7E879E] dark:hover:text-white"
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Smooth Catmull-Rom SVG Chart with Mouse + Touch Scrubbing */}
      <div
        className="relative mt-3 select-none touch-pan-y"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full overflow-visible"
          onMouseMove={(e) => scrubFromClientX(e.clientX, e.currentTarget)}
          onTouchStart={(e) => {
            if (e.touches[0]) scrubFromClientX(e.touches[0].clientX, e.currentTarget);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) scrubFromClientX(e.touches[0].clientX, e.currentTarget);
          }}
          onTouchEnd={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="65%" stopColor={strokeColor} stopOpacity="0.06" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle Horizontal Gridlines + Right-Axis USD Ticks */}
          {[
            { y: padT, v: maxV },
            { y: padT + plotH / 2, v: midV },
            { y: height - padB, v: minV },
          ].map((g, i) => (
            <g key={i}>
              <line
                x1={padL}
                x2={width - padR}
                y1={g.y}
                y2={g.y}
                stroke="currentColor"
                className="text-[#E2E8F0] dark:text-[#1D2334]"
                strokeWidth="1"
              />
              <text
                x={width - padR + 8}
                y={g.y + 3.5}
                fill="currentColor"
                className="text-[#6C778C] dark:text-[#64708A]"
                fontSize="10"
                fontWeight="700"
              >
                ${g.v >= 1000 ? `${(g.v / 1000).toFixed(2)}k` : g.v.toFixed(0)}
              </text>
            </g>
          ))}

          {/* Dashed starting baseline */}
          <line
            x1={padL}
            x2={width - padR}
            y1={baseY}
            y2={baseY}
            stroke={strokeColor}
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Layered Gradient Area */}
          <path d={areaPath} fill={`url(#${gradId})`} />

          {/* Smooth Catmull-Rom Curve */}
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Peak High & Low Micro-Markers */}
          {highPt && lowPt && hoverIdx === null && (
            <>
              <circle cx={highPt.x} cy={highPt.y} r="2.6" fill={strokeColor} opacity="0.8" />
              <text
                x={Math.min(width - padR - 26, Math.max(padL + 4, highPt.x - 14))}
                y={Math.max(10, highPt.y - 6)}
                fill={strokeColor}
                fontSize="9.5"
                fontWeight="800"
              >
                H ${highPt.value.toFixed(0)}
              </text>
              <circle cx={lowPt.x} cy={lowPt.y} r="2.4" fill="#64708A" opacity="0.7" />
            </>
          )}

          {/* Bottom X-axis start/mid/end labels */}
          {coords.length >= 2 && (
            <>
              <text x={padL} y={height - 4} fill="currentColor" className="text-[#6C778C] dark:text-[#64708A]" fontSize="9.5" fontWeight="700">
                {coords[0].label}
              </text>
              <text
                x={coords[Math.floor(coords.length / 2)].x}
                y={height - 4}
                textAnchor="middle"
                fill="currentColor"
                className="text-[#6C778C] dark:text-[#64708A]"
                fontSize="9.5"
                fontWeight="700"
              >
                {coords[Math.floor(coords.length / 2)].label}
              </text>
              <text
                x={width - padR}
                y={height - 4}
                textAnchor="end"
                fill="currentColor"
                className="text-[#6C778C] dark:text-[#64708A]"
                fontSize="9.5"
                fontWeight="700"
              >
                {coords[coords.length - 1].label}
              </text>
            </>
          )}

          {/* Crosshair + Floating Tooltip + Pulsing Live Beacon */}
          {activeCoord && (
            <>
              {hoverIdx !== null && (
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={padT / 2}
                  y2={height - padB}
                  stroke={strokeColor}
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                  strokeDasharray="2 3"
                />
              )}
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="7.5"
                fill={strokeColor}
                fillOpacity="0.2"
                className={hoverIdx === null ? "live-dot" : ""}
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="3.6"
                fill={strokeColor}
                stroke="#0B0D14"
                strokeWidth="1.4"
              />
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
