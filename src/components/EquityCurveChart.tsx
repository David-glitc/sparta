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
    { label: "03:00", value: 1138.2 },
    { label: "06:00", value: 1114.8 },
    { label: "09:00", value: 1162.5 },
    { label: "12:00", value: 1189.0 },
    { label: "15:00", value: 1215.4 },
    { label: "18:00", value: 1198.2 },
    { label: "21:00", value: 1236.9 },
    { label: "Now", value: 1248.6 },
  ],
  "7D": [
    { label: "Mon", value: 940.0 },
    { label: "Tue", value: 982.5 },
    { label: "Wed", value: 965.2 },
    { label: "Thu", value: 1044.8 },
    { label: "Fri", value: 1118.4 },
    { label: "Sat", value: 1192.0 },
    { label: "Sun", value: 1248.6 },
  ],
  "30D": [
    { label: "W1", value: 780.0 },
    { label: "W1+", value: 845.3 },
    { label: "W2", value: 812.6 },
    { label: "W2+", value: 920.4 },
    { label: "W3", value: 1015.0 },
    { label: "W3+", value: 1094.2 },
    { label: "W4", value: 1182.8 },
    { label: "Now", value: 1248.6 },
  ],
  ALL: [
    { label: "Sep", value: 500.0 },
    { label: "Oct", value: 642.5 },
    { label: "Nov", value: 834.0 },
    { label: "Dec", value: 1248.6 },
  ],
};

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

  const width = 460;
  const height = compact ? 132 : 168;
  const padX = 8;
  const padY = 14;

  const { linePath, areaPath, coords, baseY } = useMemo(() => {
    const vals = activeSeries.map((p) => p.value);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);
    const pts = activeSeries.map((p, i) => {
      const x =
        activeSeries.length === 1
          ? width / 2
          : padX + (i / (activeSeries.length - 1)) * (width - padX * 2);
      const y = height - padY - ((p.value - minV) / span) * (height - padY * 2);
      return { x, y, ...p };
    });

    const d = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    const area =
      pts.length > 0
        ? `${d} L${pts[pts.length - 1].x.toFixed(1)},${height} L${pts[0].x.toFixed(1)},${height} Z`
        : "";
    const refY = height - padY - ((startVal - minV) / span) * (height - padY * 2);
    return { linePath: d, areaPath: area, coords: pts, baseY: refY };
  }, [activeSeries, height, startVal]);

  const activeCoord = coords[displayIdx];
  const gradId = `eq-grad-${tf}-${isPositive ? "up" : "dn"}`;

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
      {/* Header Row: Big USD Value + Timeframe Pills */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="tabular-nums">
          <div className="text-3xl font-extrabold tracking-[-0.03em] text-[#0C1220] dark:text-white">
            $
            {displayPoint.value.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs font-bold">
            <span className={isPositive ? "text-[#00B86B] dark:text-[#10D87E]" : "text-[#F04438] dark:text-[#FF5A52]"}>
              {isPositive ? "+" : "-"}${Math.abs(deltaUsd).toFixed(2)} ({isPositive ? "+" : ""}
              {deltaPct.toFixed(1)}%)
            </span>
            <span className="text-[#6C778C] dark:text-[#7E879E]">
              {hoverIdx !== null ? displayPoint.label : subtitle ?? tf.toLowerCase()}
            </span>
          </div>
        </div>

        <div className="inline-flex items-center rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] p-0.5 dark:border-[#1F2536] dark:bg-[#0B0D14]">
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

      {/* Interactive SVG Equity Curve */}
      <div
        className="relative mt-3 select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full overflow-visible"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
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
          }}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Dashed starting baseline */}
          <line
            x1={padX}
            x2={width - padX}
            y1={baseY}
            y2={baseY}
            stroke="currentColor"
            className="text-[#CBD5E1] dark:text-[#232A3E]"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Soft vertical fill */}
          <path d={areaPath} fill={`url(#${gradId})`} />

          {/* Razor-sharp equity line */}
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Hover vertical scrubber + live node */}
          {activeCoord && (
            <>
              {hoverIdx !== null && (
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={padY / 2}
                  y2={height}
                  stroke={strokeColor}
                  strokeOpacity="0.35"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
              )}
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="5.5"
                fill={strokeColor}
                fillOpacity="0.22"
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="3"
                fill={strokeColor}
                stroke="#0B0D14"
                strokeWidth="1.2"
              />
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
