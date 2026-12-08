import { ImageResponse } from "next/og";
import { OG_HELMET, OG_WORDMARK } from "../../og-brand";

export const alt = "SPARTA Public Profile & Referral Card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ProfileOgImage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const clean = decodeURIComponent(handle).replace(/^@/, "");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 72px",
          background: "#070A12",
          color: "#F8FAFC",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> only */}
            <img src={OG_HELMET.src} width={64} height={Math.round((64 * OG_HELMET.height) / OG_HELMET.width)} alt="" />
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> only */}
            <img src={OG_WORDMARK.src} width={190} height={Math.round((190 * OG_WORDMARK.height) / OG_WORDMARK.width)} alt="SPARTA" />
          </div>
          <div
            style={{
              padding: "10px 22px",
              borderRadius: "999px",
              background: "rgba(59,130,246,0.2)",
              color: "#93C5FD",
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            Invite &amp; Creator Profile
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "32px" }}>
          <div
            style={{
              width: "120px",
              height: "120px",
              borderRadius: "60px",
              background: "#2563EB",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "48px",
              fontWeight: 800,
              color: "#FFFFFF",
            }}
          >
            {clean.slice(0, 2).toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: "64px", fontWeight: 800, lineHeight: 1.05 }}>{`@${clean}`}</div>
            <div style={{ marginTop: "10px", fontSize: "26px", color: "#94A3B8", fontWeight: 600 }}>
              Trade live sports takes in 1 click · USDC &amp; SOL
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: "24px",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            fontSize: "20px",
            color: "#CBD5E1",
            fontWeight: 700,
          }}
        >
          <span>All-Year Sports · Edge Signals · 0.1% Creator Rewards</span>
          <span style={{ color: "#60A5FA" }}>{`sparta.kierkegaard.space/u/${clean}`}</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
