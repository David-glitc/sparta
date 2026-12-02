import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const FONT = "'Onest', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

const CrestLogo: React.FC<{ size?: number }> = ({ size = 112 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="vCobalt" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="55%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#1D4ED8" />
      </linearGradient>
    </defs>
    <rect x="3" y="3" width="58" height="58" rx="18" fill="url(#vCobalt)" />
    <path
      d="M16 20.5C21 13 31 10.5 41 14C45.5 15.5 49 18.5 51 22.2C45.5 19.4 38.5 18.2 32 19.4C25.5 20.6 20.5 23.4 16 20.5Z"
      fill="#FFFFFF"
      fillOpacity="0.94"
    />
    <path d="M32 19.5L46 47.5L38.6 49.5L32 34.8L25.4 49.5L18 47.5L32 19.5Z" fill="#FFFFFF" />
    <path d="M32 40L36.4 46.2L32 51.6L27.6 46.2L32 40Z" fill="#10D87E" />
  </svg>
);

const ClubFlag: React.FC<{ colors: [string, string, string]; code: string }> = ({ colors, code }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
    <div
      style={{
        width: 52,
        height: 52,
        borderRadius: "50%",
        overflow: "hidden",
        display: "flex",
        boxShadow: "0 4px 12px rgba(0,0,0,0.16)",
      }}
    >
      <div style={{ flex: 1, background: colors[0] }} />
      <div style={{ flex: 1, background: colors[1] }} />
      <div style={{ flex: 1, background: colors[2] }} />
    </div>
    <span style={{ fontSize: 30, fontWeight: 800, color: "#0C1220" }}>{code}</span>
  </div>
);

const AsciiBackdrop: React.FC<{ dark?: boolean }> = ({ dark = false }) => {
  const frame = useCurrentFrame();
  const shift = Math.sin(frame / 25) * 18;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: dark
          ? "radial-gradient(circle at 25% 25%, #16213E 0%, #07090E 65%)"
          : "radial-gradient(circle at 22% 20%, #E7EEFC 0%, #F4F6FB 60%, #EDF1F8 100%)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: -40,
          transform: `translate(${shift}px, ${shift * 0.5}px)`,
          opacity: dark ? 0.14 : 0.12,
          backgroundImage: dark
            ? "radial-gradient(#94A3B8 1.5px, transparent 1.5px)"
            : "radial-gradient(#0F172A 1.5px, transparent 1.5px)",
          backgroundSize: "34px 34px",
        }}
      />
    </div>
  );
};

/* Scene 1 (0–105): Kinetic Hook */
const SceneHook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s1 = spring({ frame, fps, config: { damping: 14 } });
  const s2 = spring({ frame: frame - 24, fps, config: { damping: 14 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT }}>
      <AsciiBackdrop dark />
      <div style={{ position: "relative", textAlign: "center", padding: "0 120px" }}>
        <div
          style={{
            opacity: s1,
            transform: `translateY(${(1 - s1) * 40}px)`,
            fontSize: 82,
            fontWeight: 800,
            color: "#F8FAFC",
            letterSpacing: "-0.03em",
          }}
        >
          Scores have no stakes.
        </div>
        <div
          style={{
            marginTop: 22,
            opacity: s2,
            transform: `translateY(${(1 - s2) * 40}px)`,
            fontSize: 82,
            fontWeight: 800,
            color: "#60A5FA",
            letterSpacing: "-0.03em",
          }}
        >
          Hot takes have no payoff.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* Scene 2 (105–225): Exotic SPARTA Crest Reveal */
const SceneReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const scale = spring({ frame, fps, config: { damping: 12, stiffness: 120 } });
  const textIn = spring({ frame: frame - 16, fps, config: { damping: 14 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT }}>
      <AsciiBackdrop />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ transform: `scale(${scale})` }}>
          <CrestLogo size={140} />
        </div>
        <div
          style={{
            marginTop: 34,
            opacity: textIn,
            transform: `translateY(${(1 - textIn) * 30}px)`,
            fontSize: 96,
            fontWeight: 800,
            letterSpacing: "0.14em",
            color: "#0C1220",
          }}
        >
          SPARTA
        </div>
        <div
          style={{
            marginTop: 14,
            opacity: textIn,
            fontSize: 38,
            fontWeight: 700,
            color: "#2563EB",
          }}
        >
          Trade the game. Back your takes.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* Scene 3 (225–375): X-Like Feed + 1-Click Instant Fill */
const SceneOneClick: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cardIn = spring({ frame, fps, config: { damping: 14 } });
  const tapped = frame > 55;
  const toastIn = spring({ frame: frame - 58, fps, config: { damping: 13 } });
  const yesPrice = tapped ? 65 : 63;

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT }}>
      <AsciiBackdrop />
      <div
        style={{
          position: "relative",
          width: 1120,
          background: "#FFFFFF",
          borderRadius: 38,
          padding: 52,
          boxShadow: "0 36px 80px -24px rgba(15,23,42,0.22)",
          transform: `scale(${0.92 + cardIn * 0.08}) translateY(${(1 - cardIn) * 50}px)`,
          opacity: cardIn,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "#2563EB",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 24,
                fontWeight: 800,
              }}
            >
              MV
            </div>
            <div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#0C1220" }}>
                Marcus Vance <span style={{ color: "#6C778C", fontWeight: 600 }}>@touchline</span>
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: "#00B86B" }}>
                Backed YES @ 52¢ · Winnings private
              </div>
            </div>
          </div>
          <div
            style={{
              padding: "10px 22px",
              borderRadius: 999,
              background: "rgba(240,68,56,0.12)",
              color: "#F04438",
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            ● LIVE 67&apos;
          </div>
        </div>

        <div style={{ marginTop: 28, fontSize: 30, fontWeight: 600, color: "#0C1220", lineHeight: 1.35 }}>
          Saka&apos;s goal broke Bayern&apos;s press wide open. Backing Arsenal in 1 click.
        </div>

        <div
          style={{
            marginTop: 28,
            background: "#F4F6FB",
            borderRadius: 26,
            padding: 34,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <ClubFlag colors={["#EF0107", "#FFFFFF", "#D4AF37"]} code="ARS" />
            <div style={{ fontSize: 48, fontWeight: 800, color: "#0C1220" }}>2 – 1</div>
            <ClubFlag colors={["#DC052D", "#FFFFFF", "#0066B2"]} code="FCB" />
          </div>

          <div style={{ marginTop: 24, fontSize: 30, fontWeight: 800, color: "#0C1220" }}>
            Arsenal to advance to the quarter-final?
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 24 }}>
            <div
              style={{
                padding: "22px 28px",
                borderRadius: 20,
                background: tapped ? "#00B86B" : "rgba(0,184,107,0.14)",
                color: tapped ? "#FFFFFF" : "#00A15D",
                fontSize: 30,
                fontWeight: 800,
                display: "flex",
                justifyContent: "space-between",
                transform: tapped && frame < 66 ? "scale(0.97)" : "scale(1)",
              }}
            >
              <span>⚡ YES · $25 USDC</span>
              <span>{yesPrice}¢</span>
            </div>
            <div
              style={{
                padding: "22px 28px",
                borderRadius: 20,
                background: "rgba(240,68,56,0.12)",
                color: "#D92D20",
                fontSize: 30,
                fontWeight: 800,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>⚡ NO · $25 USDC</span>
              <span>{100 - yesPrice}¢</span>
            </div>
          </div>
        </div>

        {tapped && (
          <div
            style={{
              marginTop: 24,
              padding: "18px 28px",
              borderRadius: 20,
              background: "#0C1220",
              color: "#FFFFFF",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 24,
              fontWeight: 700,
              opacity: toastIn,
              transform: `translateY(${(1 - toastIn) * 20}px)`,
            }}
          >
            <span style={{ color: "#10D87E" }}>✓ Instant Fill · 39.6 YES shares @ 63¢</span>
            <span style={{ color: "#F5B23B" }}>@touchline earned 0.1%</span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/* Scene 4 (375–495): Hot Take -> Market + 0.1% Creator Rewards */
const SceneCreatorRewards: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14 } });
  const vol = Math.round(interpolate(frame, [10, 95], [12000, 480000], { extrapolateRight: "clamp" }));
  const reward = Math.round(vol * 0.001);

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT }}>
      <AsciiBackdrop dark />
      <div
        style={{
          position: "relative",
          textAlign: "center",
          opacity: pop,
          transform: `scale(${0.94 + pop * 0.06})`,
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "12px 28px",
            borderRadius: 999,
            background: "rgba(245,178,59,0.16)",
            color: "#F5B23B",
            fontSize: 24,
            fontWeight: 800,
          }}
        >
          CREATOR REWARDS · 0.1% OF VOLUME
        </div>
        <div
          style={{
            marginTop: 28,
            fontSize: 78,
            fontWeight: 800,
            color: "#FFFFFF",
            letterSpacing: "-0.03em",
          }}
        >
          Turn any hot take into a live market.
        </div>

        <div style={{ marginTop: 48, display: "flex", gap: 36, justifyContent: "center" }}>
          <div
            style={{
              width: 440,
              padding: 40,
              borderRadius: 30,
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <div style={{ fontSize: 22, color: "#8B96AB", fontWeight: 700 }}>Market Volume</div>
            <div style={{ marginTop: 10, fontSize: 64, fontWeight: 800, color: "#FFFFFF" }}>
              ${vol.toLocaleString()}
            </div>
          </div>
          <div
            style={{
              width: 440,
              padding: 40,
              borderRadius: 30,
              background: "rgba(16,216,126,0.12)",
              border: "1px solid rgba(16,216,126,0.3)",
            }}
          >
            <div style={{ fontSize: 22, color: "#10D87E", fontWeight: 700 }}>Creator Payout (USDC)</div>
            <div style={{ marginTop: 10, fontSize: 64, fontWeight: 800, color: "#10D87E" }}>
              ${reward.toLocaleString()}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* Scene 5 (495–615): Market Viability & Edge over Fantasy Sports */
const SceneViability: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT }}>
      <AsciiBackdrop />
      <div
        style={{
          position: "relative",
          width: 1420,
          opacity: s,
          transform: `translateY(${(1 - s) * 35}px)`,
        }}
      >
        <div style={{ fontSize: 24, fontWeight: 800, color: "#2563EB", textTransform: "uppercase", letterSpacing: "0.1em" }}>
          Why SPARTA Beats Fantasy Football
        </div>
        <div style={{ marginTop: 12, fontSize: 72, fontWeight: 800, color: "#0C1220", letterSpacing: "-0.03em" }}>
          $147B/mo prediction boom. 70% sports.
        </div>

        <div style={{ marginTop: 42, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 28 }}>
          {[
            { title: "Instant Payouts", desc: "Settled at full-time in USDC & SOL — no 9-month fantasy lockup.", color: "#00B86B" },
            { title: "Top 5 Sports Live", desc: "Football, NBA, ATP Tennis, Formula 1 & UFC seasons in one feed.", color: "#2563EB" },
            { title: "Powered by World", desc: "Live Solana sports liquidity now. Polymarket & Kalshi coming soon.", color: "#D98A12" },
          ].map((c) => (
            <div
              key={c.title}
              style={{
                background: "#FFFFFF",
                borderRadius: 30,
                padding: 38,
                boxShadow: "0 20px 50px -20px rgba(15,23,42,0.14)",
              }}
            >
              <div style={{ fontSize: 32, fontWeight: 800, color: c.color }}>{c.title}</div>
              <div style={{ marginTop: 14, fontSize: 24, fontWeight: 600, color: "#3D485C", lineHeight: 1.4 }}>
                {c.desc}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* Scene 6 (615–720): Final Outro */
const SceneOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT }}>
      <AsciiBackdrop dark />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: s,
          transform: `scale(${0.92 + s * 0.08})`,
        }}
      >
        <CrestLogo size={132} />
        <div style={{ marginTop: 28, fontSize: 88, fontWeight: 800, color: "#FFFFFF", letterSpacing: "0.14em" }}>
          SPARTA
        </div>
        <div style={{ marginTop: 12, fontSize: 34, fontWeight: 700, color: "#10D87E" }}>
          Trade the game. Back your takes.
        </div>
        <div
          style={{
            marginTop: 32,
            padding: "14px 36px",
            borderRadius: 999,
            background: "#2563EB",
            color: "#FFFFFF",
            fontSize: 26,
            fontWeight: 800,
          }}
        >
          sparta.kierkegaard.space · Live on Solana
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const SpartaLaunchVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#07090E" }}>
      <Sequence from={0} durationInFrames={105}>
        <SceneHook />
      </Sequence>
      <Sequence from={105} durationInFrames={120}>
        <SceneReveal />
      </Sequence>
      <Sequence from={225} durationInFrames={150}>
        <SceneOneClick />
      </Sequence>
      <Sequence from={375} durationInFrames={120}>
        <SceneCreatorRewards />
      </Sequence>
      <Sequence from={495} durationInFrames={120}>
        <SceneViability />
      </Sequence>
      <Sequence from={615} durationInFrames={105}>
        <SceneOutro />
      </Sequence>
    </AbsoluteFill>
  );
};
