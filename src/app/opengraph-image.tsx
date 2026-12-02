import { ImageResponse } from "next/og";

export const runtime = "edge";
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
          background: "linear-gradient(135deg, #F5F7FB 0%, #E8EEF8 55%, #F8FAFC 100%)",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "#0C1220",
        }}
      >
        {/* Left Brand Column */}
        <div style={{ display: "flex", flexDirection: "column", width: "54%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "20px",
                background: "linear-gradient(135deg, #1E293B 0%, #0C1220 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "2px solid #F5B23B",
                color: "#F5B23B",
                fontSize: "34px",
                fontWeight: 800,
              }}
            >
              Λ
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "0.14em" }}>
                SPARTA
              </span>
              <span style={{ fontSize: "15px", color: "#6C778C", fontWeight: 600 }}>
                Social Sports Prediction
              </span>
            </div>
          </div>

          <div
            style={{
              marginTop: "32px",
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.03,
              letterSpacing: "-0.03em",
            }}
          >
            Trade the game. Back your takes.
          </div>

          <div
            style={{
              marginTop: "20px",
              fontSize: "22px",
              color: "#3D485C",
              lineHeight: 1.4,
            }}
          >
            1-click fills in USDC &amp; SOL. Turn hot takes into live markets and earn 0.1% creator rewards.
          </div>

          <div style={{ display: "flex", gap: "12px", marginTop: "28px" }}>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: "999px",
                background: "#2563EB",
                color: "#FFFFFF",
                fontSize: "17px",
                fontWeight: 700,
              }}
            >
              Powered by World
            </div>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: "999px",
                background: "#FFFFFF",
                border: "1px solid rgba(15,23,42,0.12)",
                color: "#0C1220",
                fontSize: "17px",
                fontWeight: 600,
              }}
            >
              USDC · SOL
            </div>
          </div>
        </div>

        {/* Right Floating Glossy Card */}
        <div
          style={{
            width: "42%",
            background: "#FFFFFF",
            borderRadius: "28px",
            padding: "28px",
            border: "1px solid rgba(15, 23, 42, 0.1)",
            boxShadow: "0 24px 60px -16px rgba(15, 23, 42, 0.18)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 700 }}>
            <span style={{ color: "#6C778C" }}>Champions League</span>
            <span style={{ color: "#F04438" }}>● LIVE 67&apos;</span>
          </div>

          <div
            style={{
              marginTop: "18px",
              padding: "18px 20px",
              borderRadius: "18px",
              background: "#F5F7FB",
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
                background: "rgba(0, 184, 107, 0.12)",
                color: "#009958",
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
                background: "rgba(240, 68, 56, 0.12)",
                color: "#D92D20",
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
              borderTop: "1px solid rgba(15,23,42,0.08)",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "14px",
              color: "#6C778C",
              fontWeight: 600,
            }}
          >
            <span>Created by @touchline</span>
            <span style={{ color: "#D98A12" }}>0.1% Creator Reward</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
