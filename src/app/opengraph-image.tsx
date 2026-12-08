import { ImageResponse } from "next/og";
import { OG_HELMET, OG_WORDMARK } from "./og-brand";

export const alt = "SPARTA — Trade the Game · Social Sports Prediction";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "#070A12",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "#F8FAFC",
        }}
      >
        {/* Left Brand Column */}
        <div style={{ display: "flex", flexDirection: "column", width: "54%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> only */}
            <img src={OG_HELMET.src} width={92} height={Math.round((92 * OG_HELMET.height) / OG_HELMET.width)} alt="" />
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> only */}
              <img src={OG_WORDMARK.src} width={230} height={Math.round((230 * OG_WORDMARK.height) / OG_WORDMARK.width)} alt="SPARTA" />
              <span style={{ fontSize: "15px", color: "#60A5FA", fontWeight: 600 }}>
                All-Year Social Sports Prediction
              </span>
            </div>
          </div>

          <div
            style={{
              marginTop: "32px",
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.03,
              letterSpacing: "-0.03em",
            }}
          >
            Trade the game. Back your takes.
          </div>

          <div
            style={{
              marginTop: "18px",
              fontSize: "21px",
              color: "#94A3B8",
              lineHeight: 1.4,
            }}
          >
            1-click fills in USDC &amp; SOL · Statistical edge signals · 0.1% creator rewards.
          </div>

          <div style={{ display: "flex", gap: "12px", marginTop: "28px" }}>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: "999px",
                background: "#2563EB",
                color: "#FFFFFF",
                fontSize: "16px",
                fontWeight: 700,
              }}
            >
              Powered by World
            </div>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: "999px",
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.14)",
                color: "#E2E8F0",
                fontSize: "16px",
                fontWeight: 600,
              }}
            >
              Football · NBA · Tennis · F1 · UFC
            </div>
          </div>
        </div>

        {/* Right Floating Live Sports Card */}
        <div
          style={{
            width: "42%",
            background: "#11151F",
            borderRadius: "28px",
            padding: "28px",
            border: "1px solid rgba(96, 165, 250, 0.25)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 700 }}>
            <span style={{ color: "#94A3B8" }}>UEFA Champions League</span>
            <span style={{ color: "#FF5A52" }}>LIVE 67&apos;</span>
          </div>

          <div
            style={{
              marginTop: "18px",
              padding: "18px 20px",
              borderRadius: "18px",
              background: "#181E2E",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "24px",
              fontWeight: 800,
            }}
          >
            <span>ARS</span>
            <span style={{ fontSize: "34px" }}>2 – 1</span>
            <span>FCB</span>
          </div>

          <div style={{ marginTop: "20px", fontSize: "22px", fontWeight: 700, lineHeight: 1.3 }}>
            Arsenal to advance to the quarter-final?
          </div>

          <div style={{ display: "flex", gap: "12px", marginTop: "22px" }}>
            <div
              style={{
                flex: 1,
                padding: "14px 16px",
                borderRadius: "16px",
                background: "rgba(16, 216, 126, 0.16)",
                color: "#10D87E",
                fontSize: "20px",
                fontWeight: 800,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>YES</span>
              <span>63¢</span>
            </div>
            <div
              style={{
                flex: 1,
                padding: "14px 16px",
                borderRadius: "16px",
                background: "rgba(255, 90, 82, 0.16)",
                color: "#FF5A52",
                fontSize: "20px",
                fontWeight: 800,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>NO</span>
              <span>37¢</span>
            </div>
          </div>

          <div
            style={{
              marginTop: "20px",
              paddingTop: "14px",
              borderTop: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "14px",
              color: "#94A3B8",
              fontWeight: 600,
            }}
          >
            <span style={{ color: "#60A5FA" }}>Signal: 71% YES (+8% Edge)</span>
            <span>sparta.kierkegaard.space</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
