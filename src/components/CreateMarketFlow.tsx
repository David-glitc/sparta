"use client";

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Flame, ShieldCheck, Sparkles } from "lucide-react";
import { ClubBadge } from "./ClubBadge";

interface CreateMarketFlowProps {
  initialQuestion?: string;
  initialRule?: string;
  creatorHandle: string;
  submitting: boolean;
  onPublish: (payload: {
    question: string;
    league: string;
    resolutionRule: string;
    resolutionSource: string;
    launchMode: "direct_pool" | "commit_vault";
    initialYesPrice: number;
    seedCollateralUsd: number;
  }) => Promise<void>;
}

const PRESETS = [
  {
    club: "MCI",
    league: "Premier League",
    question: "Erling Haaland to score 2+ goals this weekend?",
    rule: "Resolves YES if Erling Haaland scores 2 or more official goals in regular time.",
    source: "PremierLeague.com Official Match Report",
  },
  {
    club: "BOS",
    league: "NBA",
    question: "Jayson Tatum 30+ points vs Lakers?",
    rule: "Resolves YES if Jayson Tatum finishes with 30+ points per NBA.com official box score.",
    source: "NBA.com Official Box Score",
  },
  {
    club: "ALC",
    league: "ATP Tennis Open",
    question: "Carlos Alcaraz to win in straight sets?",
    rule: "Resolves YES if Carlos Alcaraz wins 2-0 per ATPTour.com official umpire feed.",
    source: "ATPTour.com Official",
  },
  {
    club: "FER",
    league: "Formula 1",
    question: "Lewis Hamilton podium finish at Abu Dhabi GP?",
    rule: "Resolves YES if Lewis Hamilton classifies P1–P3 per FIA official race results.",
    source: "FIA.com Official Classification",
  },
];

export function CreateMarketFlow({
  initialQuestion,
  initialRule,
  creatorHandle,
  submitting,
  onPublish,
}: CreateMarketFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [question, setQuestion] = useState(initialQuestion || PRESETS[0].question);
  const [league, setLeague] = useState(PRESETS[0].league);
  const [rule, setRule] = useState(initialRule || PRESETS[0].rule);
  const [source, setSource] = useState(PRESETS[0].source);
  const [launchMode, setLaunchMode] = useState<"direct_pool" | "commit_vault">("direct_pool");
  const [odds, setOdds] = useState(50);
  const [seedUsd, setSeedUsd] = useState(100);

  const steps = [
    { n: 1, label: "Pick Angle" },
    { n: 2, label: "Question & Verifier" },
    { n: 3, label: "Odds & Launch" },
  ] as const;

  const handleSubmit = async () => {
    await onPublish({
      question,
      league,
      resolutionRule: rule,
      resolutionSource: source,
      launchMode,
      initialYesPrice: odds / 100,
      seedCollateralUsd: seedUsd,
    });
  };

  return (
    <div className="gloss-card squircle-lg p-6">
      {/* Header + Animated Flowing Step Path */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-xs font-bold text-[var(--gold)]">
          <Flame className="h-3.5 w-3.5" /> Creator Rewards · 0.1% of Volume
        </span>
        <span className="text-xs font-bold text-[var(--muted)]">@{creatorHandle}</span>
      </div>

      {/* Animated Flowing Progress Path */}
      <div className="mt-5">
        <div className="relative flex items-center justify-between">
          <div className="absolute inset-x-6 top-4 h-1 rounded-full bg-[var(--surface-3)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-500 ease-out"
              style={{ width: step === 1 ? "0%" : step === 2 ? "50%" : "100%" }}
            />
          </div>

          {steps.map((s) => {
            const done = step > s.n;
            const active = step === s.n;
            return (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n)}
                className="relative z-10 flex flex-col items-center gap-1.5"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold transition-all duration-300 ${
                    done
                      ? "bg-[var(--yes)] text-white shadow-sm"
                      : active
                        ? "bg-[var(--accent)] text-white ring-4 ring-[var(--accent-soft)]"
                        : "bg-[var(--surface-2)] text-[var(--muted)]"
                  }`}
                >
                  {done ? <Check className="h-4 w-4" /> : s.n}
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    active ? "text-[var(--ink)]" : "text-[var(--muted)]"
                  }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 1: Pick Sport / Hot Take Preset */}
      {step === 1 && (
        <div key="s1" className="animate-step-in mt-6 space-y-4">
          <div>
            <h2 className="text-xl font-extrabold text-[var(--ink)]">
              Start from a live fixture or your own call
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Tap a preset below or customize your own question next.
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {PRESETS.map((p) => (
              <button
                key={p.question}
                type="button"
                onClick={() => {
                  setQuestion(p.question);
                  setLeague(p.league);
                  setRule(p.rule);
                  setSource(p.source);
                  setStep(2);
                }}
                className="gloss-surface squircle-md flex items-start gap-3 p-3.5 text-left transition hover:-translate-y-0.5 hover:bg-[var(--surface-3)]"
              >
                <ClubBadge code={p.club} size={28} showCode={false} />
                <div>
                  <div className="text-[11px] font-bold text-[var(--accent)]">{p.league}</div>
                  <div className="mt-0.5 text-xs font-bold text-[var(--ink)]">{p.question}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold"
            >
              Custom Question <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Frame Question & Official Verifier */}
      {step === 2 && (
        <div key="s2" className="animate-step-in mt-6 space-y-4">
          <div>
            <label className="text-xs font-bold text-[var(--muted)]">Market Question (Yes / No)</label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="squircle-sm mt-1 w-full bg-[var(--surface-2)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-[var(--muted)]">League / Competition</label>
              <input
                type="text"
                value={league}
                onChange={(e) => setLeague(e.target.value)}
                className="squircle-sm mt-1 w-full bg-[var(--surface-2)] px-3.5 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--muted)]">Oracle Verifier Source</label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="squircle-sm mt-1 w-full bg-[var(--surface-2)] px-3.5 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--muted)]">Clear Settlement Rule</label>
            <textarea
              rows={2}
              value={rule}
              onChange={(e) => setRule(e.target.value)}
              className="squircle-sm mt-1 w-full bg-[var(--surface-2)] px-3.5 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold"
            >
              Set Odds &amp; Launch <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Opening Odds & Launch */}
      {step === 3 && (
        <div key="s3" className="animate-step-in mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setLaunchMode("direct_pool")}
              className={`squircle-md p-3.5 text-left transition ${
                launchMode === "direct_pool"
                  ? "bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]"
                  : "bg-[var(--surface-2)]"
              }`}
            >
              <div className="text-xs font-extrabold text-[var(--ink)]">Instant Market</div>
              <div className="mt-0.5 text-[11px] text-[var(--muted)]">Open for 1-click bets immediately</div>
            </button>
            <button
              type="button"
              onClick={() => setLaunchMode("commit_vault")}
              className={`squircle-md p-3.5 text-left transition ${
                launchMode === "commit_vault"
                  ? "bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]"
                  : "bg-[var(--surface-2)]"
              }`}
            >
              <div className="text-xs font-extrabold text-[var(--ink)]">Community Launch</div>
              <div className="mt-0.5 text-[11px] text-[var(--muted)]">Crowd sets opening odds together</div>
            </button>
          </div>

          <div className="gloss-surface squircle-md grid gap-4 p-4 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-xs font-bold tabular-nums">
                <span className="text-[var(--yes)]">YES {odds}¢</span>
                <span className="text-[var(--no)]">NO {100 - odds}¢</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                value={odds}
                onChange={(e) => setOdds(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--accent)]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--muted)]">Starting Pool (USDC)</label>
              <input
                type="number"
                min={10}
                value={seedUsd}
                onChange={(e) => setSeedUsd(Number(e.target.value))}
                className="squircle-sm mt-1 w-full bg-[var(--surface)] px-3 py-1.5 text-sm font-extrabold text-[var(--ink)] tabular-nums outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-[var(--yes-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--yes)]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Verified by {source} · You earn 0.1% on every trade.</span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-6 py-2.5 text-sm font-bold"
            >
              <Sparkles className="h-4 w-4" />
              {submitting ? "Launching..." : "Launch Market & Post to Feed"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
