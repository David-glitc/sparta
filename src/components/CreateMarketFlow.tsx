"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clock, Flame, Shield as ShieldCheck, Star as Sparkles, TrendingDown, TrendingUp, Zap } from "@/components/icons";
import { playClickSound } from "@/lib/sound";
import type { Market } from "@/lib/types";

export interface CreateMarketPrefill {
  question: string;
  league: string;
  sport?: Market["sport"];
  initialYesPrice?: number;
  oracleAdapter?: string;
  resolutionRule?: string;
  sourceMarketId?: string;
  sourceLabel?: string;
}

interface CreateMarketFlowProps {
  initialQuestion?: string;
  initialRule?: string;
  prefill?: CreateMarketPrefill | null;
  creatorHandle: string;
  submitting: boolean;
  onPublish: (payload: {
    question: string;
    league: string;
    sport?: Market["sport"];
    resolutionRule: string;
    resolutionSource: string;
    oracleAdapter: string;
    closeAt: string;
    launchMode: "direct_pool" | "commit_vault";
    initialYesPrice: number;
    seedCollateralUsd: number;
    sourceMarketId?: string;
  }) => Promise<void>;
}

type SportCategory = "Football" | "Basketball" | "Formula 1" | "Tennis" | "Boxing / UFC";

interface OutcomeShape {
  id: string;
  label: string;
  defaultSubject: string;
  defaultTarget: string;
  unit: string;
  showTarget: boolean;
  buildQuestion: (subject: string, target: string, timeframe: string) => string;
  buildRule: (subject: string, target: string, timeframe: string) => string;
}

const SPORT_CONFIG: Record<
  SportCategory,
  {
    league: string;
    verifier: string;
    shapes: [OutcomeShape, ...OutcomeShape[]];
  }
> = {
  Football: {
    league: "Premier League / UCL",
    verifier: "Opta / Official League Match Report",
    shapes: [
      {
        id: "player_goals",
        label: "Player Scores X+ Goals",
        defaultSubject: "Erling Haaland",
        defaultTarget: "2",
        unit: "goals",
        showTarget: true,
        buildQuestion: (s, t, tf) => `${s} to score ${t}+ goals (${tf})?`,
        buildRule: (s, t, tf) =>
          `Resolves YES if ${s} scores ${t} or more official goals within ${tf} per Opta & official match report.`,
      },
      {
        id: "match_winner",
        label: "Match Winner (1X2)",
        defaultSubject: "Arsenal",
        defaultTarget: "",
        unit: "",
        showTarget: false,
        buildQuestion: (s, _t, tf) => `${s} to win the match (${tf})?`,
        buildRule: (s, _t, tf) =>
          `Resolves YES if ${s} wins in ${tf} per official competition result.`,
      },
      {
        id: "total_goals",
        label: "Total Goals Over X.5",
        defaultSubject: "Arsenal vs Bayern",
        defaultTarget: "2.5",
        unit: "goals",
        showTarget: true,
        buildQuestion: (s, t, tf) => `${s}: Over ${t} total goals (${tf})?`,
        buildRule: (s, t, tf) =>
          `Resolves YES if combined official goals in ${s} exceed ${t} during ${tf}.`,
      },
    ],
  },
  Basketball: {
    league: "NBA",
    verifier: "NBA.com Official Box Score",
    shapes: [
      {
        id: "player_pts",
        label: "Player Scores X+ Points",
        defaultSubject: "Jayson Tatum",
        defaultTarget: "30",
        unit: "pts",
        showTarget: true,
        buildQuestion: (s, t, tf) => `${s} to score ${t}+ points (${tf})?`,
        buildRule: (s, t, tf) =>
          `Resolves YES if ${s} records ${t} or more points in ${tf} per NBA.com official box score.`,
      },
      {
        id: "spread",
        label: "Point Spread (-X.5)",
        defaultSubject: "Boston Celtics",
        defaultTarget: "5.5",
        unit: "pts",
        showTarget: true,
        buildQuestion: (s, t, tf) => `${s} to win by ${t}+ points (${tf})?`,
        buildRule: (s, t, tf) =>
          `Resolves YES if ${s} finishes ahead by more than ${t} points in ${tf}.`,
      },
    ],
  },
  "Formula 1": {
    league: "Formula 1 Grand Prix",
    verifier: "FIA.com Official Classification",
    shapes: [
      {
        id: "podium",
        label: "Podium Finish (Top 3)",
        defaultSubject: "Lewis Hamilton",
        defaultTarget: "3",
        unit: "Top P",
        showTarget: true,
        buildQuestion: (s, t, tf) => `${s} to finish Top ${t} (${tf})?`,
        buildRule: (s, t, tf) =>
          `Resolves YES if ${s} classifies P1–P${t} in FIA official final classification (${tf}).`,
      },
      {
        id: "pole_or_win",
        label: "Race Winner / Pole (P1)",
        defaultSubject: "Max Verstappen",
        defaultTarget: "1",
        unit: "P1",
        showTarget: false,
        buildQuestion: (s, _t, tf) => `${s} to finish P1 (${tf})?`,
        buildRule: (s, _t, tf) =>
          `Resolves YES if ${s} is officially classified P1 by FIA (${tf}).`,
      },
      {
        id: "fastest_lap",
        label: "Fastest Lap",
        defaultSubject: "Charles Leclerc",
        defaultTarget: "",
        unit: "",
        showTarget: false,
        buildQuestion: (s, _t, tf) => `${s} to set the Fastest Lap (${tf})?`,
        buildRule: (s, _t, tf) =>
          `Resolves YES if ${s} holds the official FIA fastest race lap (${tf}).`,
      },
    ],
  },
  Tennis: {
    league: "ATP / WTA Tour",
    verifier: "ATPTour.com Official Umpire Feed",
    shapes: [
      {
        id: "straight_sets",
        label: "Win in Straight Sets (2-0 / 3-0)",
        defaultSubject: "Carlos Alcaraz",
        defaultTarget: "2-0",
        unit: "sets",
        showTarget: false,
        buildQuestion: (s, _t, tf) => `${s} to win in straight sets (${tf})?`,
        buildRule: (s, _t, tf) =>
          `Resolves YES if ${s} wins without dropping a set (${tf}) per official umpire feed.`,
      },
      {
        id: "total_games",
        label: "Total Games Over X.5",
        defaultSubject: "Alcaraz vs Sinner",
        defaultTarget: "22.5",
        unit: "games",
        showTarget: true,
        buildQuestion: (s, t, tf) => `${s}: Over ${t} total games (${tf})?`,
        buildRule: (s, t, tf) =>
          `Resolves YES if total completed games in ${s} exceed ${t} (${tf}).`,
      },
    ],
  },
  "Boxing / UFC": {
    league: "UFC / Championship Boxing",
    verifier: "UFCStats / Official Athletic Commission",
    shapes: [
      {
        id: "method_ko",
        label: "Win by KO / TKO / Sub",
        defaultSubject: "Ilia Topuria",
        defaultTarget: "",
        unit: "",
        showTarget: false,
        buildQuestion: (s, _t, tf) => `${s} to win inside the distance (${tf})?`,
        buildRule: (s, _t, tf) =>
          `Resolves YES if ${s} wins by KO, TKO, or Submission (${tf}) per official bout result.`,
      },
      {
        id: "rounds_ou",
        label: "Fight Over X.5 Rounds",
        defaultSubject: "Main Event Bout",
        defaultTarget: "2.5",
        unit: "rounds",
        showTarget: true,
        buildQuestion: (s, t, tf) => `${s} to go Over ${t} rounds (${tf})?`,
        buildRule: (s, t, tf) =>
          `Resolves YES if the bout surpasses ${t} rounds (${tf}) per official timekeeper.`,
      },
    ],
  },
};

const TIMEFRAMES: [string, ...string[]] = [
  "Full Time (90m)",
  "1st Half / Q1",
  "This Matchday",
  "Next 72 Hours",
  "End of Month",
  "End of Season",
];

function marketSportToCategory(sport?: Market["sport"]): SportCategory {
  switch (sport) {
    case "basketball":
      return "Basketball";
    case "motorsport":
      return "Formula 1";
    case "tennis":
      return "Tennis";
    case "esports":
      return "Boxing / UFC";
    default:
      return "Football";
  }
}

function categoryToMarketSport(cat: SportCategory): Market["sport"] {
  switch (cat) {
    case "Basketball":
      return "basketball";
    case "Formula 1":
      return "motorsport";
    case "Tennis":
      return "tennis";
    case "Boxing / UFC":
      return "esports";
    default:
      return "football";
  }
}

export function CreateMarketFlow({
  initialQuestion,
  initialRule,
  prefill,
  creatorHandle,
  submitting,
  onPublish,
}: CreateMarketFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(prefill ? 3 : 1);
  const [sport, setSport] = useState<SportCategory>(
    prefill?.sport ? marketSportToCategory(prefill.sport) : "Football"
  );
  const [shapeIdx, setShapeIdx] = useState(0);
  const [subject, setSubject] = useState(SPORT_CONFIG.Football.shapes[0].defaultSubject);
  const [target, setTarget] = useState(SPORT_CONFIG.Football.shapes[0].defaultTarget);
  const [timeframe, setTimeframe] = useState(TIMEFRAMES[0]);

  const [question, setQuestion] = useState(
    prefill?.question ||
      initialQuestion ||
      SPORT_CONFIG.Football.shapes[0].buildQuestion("Erling Haaland", "2", TIMEFRAMES[0])
  );
  const [league, setLeague] = useState(prefill?.league || SPORT_CONFIG.Football.league);
  const [rule, setRule] = useState(
    prefill?.resolutionRule ||
      initialRule ||
      SPORT_CONFIG.Football.shapes[0].buildRule("Erling Haaland", "2", TIMEFRAMES[0])
  );
  const [source, setSource] = useState(SPORT_CONFIG.Football.verifier);
  const [launchMode, setLaunchMode] = useState<"direct_pool" | "commit_vault">("direct_pool");
  const [odds, setOdds] = useState(
    prefill?.initialYesPrice !== undefined
      ? Math.min(90, Math.max(10, Math.round(prefill.initialYesPrice * 100)))
      : 50
  );
  const [seedUsd, setSeedUsd] = useState(100);

  const activeConfig = SPORT_CONFIG[sport];
  const activeShape = activeConfig.shapes[shapeIdx] ?? activeConfig.shapes[0];

  const applyTemplate = (
    nextSport: SportCategory,
    nextShapeIdx: number,
    nextSubject: string,
    nextTarget: string,
    nextTimeframe: string
  ) => {
    const cfg = SPORT_CONFIG[nextSport];
    const sh = cfg.shapes[nextShapeIdx] ?? cfg.shapes[0];
    setLeague(cfg.league);
    setSource(cfg.verifier);
    setQuestion(sh.buildQuestion(nextSubject || sh.defaultSubject, nextTarget || sh.defaultTarget, nextTimeframe));
    setRule(sh.buildRule(nextSubject || sh.defaultSubject, nextTarget || sh.defaultTarget, nextTimeframe));
  };

  useEffect(() => {
    if (initialQuestion && !prefill) setQuestion(initialQuestion);
    if (initialRule && !prefill) setRule(initialRule);
  }, [initialQuestion, initialRule, prefill]);

  const steps = [
    { n: 1, label: "Sport & Shape" },
    { n: 2, label: "Question & Rule" },
    { n: 3, label: "Review & Launch" },
  ] as const;

  const [oracleAdapter, setOracleAdapter] = useState<string>(
    prefill?.oracleAdapter || "ESPN Official Box Score"
  );
  const [settlementDays, setSettlementDays] = useState<number>(3);

  useEffect(() => {
    if (!prefill) return;
    const nextCat = marketSportToCategory(prefill.sport);
    setSport(nextCat);
    setQuestion(prefill.question);
    setLeague(prefill.league || SPORT_CONFIG[nextCat].league);
    setSource(SPORT_CONFIG[nextCat].verifier);
    setRule(
      prefill.resolutionRule ||
        `Resolves YES if "${prefill.question.replace(/\?$/, "")}" occurs per verified ${prefill.oracleAdapter || "ESPN Official Box Score"} results before market close.`
    );
    if (prefill.oracleAdapter) {
      setOracleAdapter(prefill.oracleAdapter);
    }
    if (prefill.initialYesPrice !== undefined) {
      setOdds(Math.min(90, Math.max(10, Math.round(prefill.initialYesPrice * 100))));
    }
    setLaunchMode("direct_pool");
    setStep(3);
  }, [prefill]);

  const handleSubmit = async () => {
    const closeAt = new Date(Date.now() + settlementDays * 86_400_000).toISOString();
    await onPublish({
      question,
      league,
      sport: prefill?.sport ?? categoryToMarketSport(sport),
      resolutionRule: rule,
      resolutionSource: `${oracleAdapter} · SPARTA`,
      oracleAdapter,
      closeAt,
      launchMode,
      initialYesPrice: odds / 100,
      seedCollateralUsd: seedUsd,
      sourceMarketId: prefill?.sourceMarketId,
    });
  };

  const previewYesPayout = Math.round(25 / Math.max(0.05, odds / 100));
  const previewNoPayout = Math.round(25 / Math.max(0.05, (100 - odds) / 100));
  const effectiveSeedUsd = launchMode === "direct_pool" ? seedUsd : 0;

  return (
    <div className="rounded-2xl border border-[#D7DDE8] bg-white p-5 shadow-sm sm:p-6 dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
      {/* Clean Solid Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-4 dark:border-[#1E2332]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFF4DE] px-2.5 py-1 text-[11px] font-extrabold text-[#B76E00] dark:bg-[#2A200D] dark:text-[#F5B23B]">
            <Flame className="h-3.5 w-3.5" /> 0.1% Creator Pool Fee
          </span>
          <span className="hidden rounded-lg bg-[#E6F7EF] px-2.5 py-1 text-[11px] font-extrabold text-[#008A4F] sm:inline-flex dark:bg-[#0E2A22] dark:text-[#10D87E]">
            0% Registered MM Fees
          </span>
        </div>
        <span className="text-xs font-bold text-[#6C778C] dark:text-[#7E879E]">@{creatorHandle}</span>
      </div>

      {/* Crisp Step Progress Bar */}
      <div className="mt-5 grid grid-cols-3 gap-2">
        {steps.map((s) => {
          const done = step > s.n;
          const active = step === s.n;
          return (
            <button
              key={s.n}
              type="button"
              onClick={() => {
                playClickSound();
                setStep(s.n);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                active
                  ? "border-[#4F7DF3] bg-[#4F7DF3] text-white"
                  : done
                    ? "border-[#10D87E]/40 bg-[#E6F7EF] text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]"
                    : "border-[#E4E7EC] bg-[#F3F5FA] text-[#6C778C] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-[#7E879E]"
              }`}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/15 text-[11px]">
                {done ? <Check className="h-3 w-3" /> : s.n}
              </span>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* STEP 1: SPORT-NATIVE OUTCOME SHAPE + PLAYER STAT + TIMEFRAME */}
      {step === 1 && (
        <div key="s1" className="animate-step-in mt-6 space-y-5">
          <div>
            <h2 className="text-lg font-extrabold text-[#0C1220] dark:text-white">
              Pick sport, outcome shape &amp; timeframe
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[#6C778C] dark:text-[#7E879E]">
              Every sport uses its native outcome format — goals, points, podiums, sets, or rounds.
            </p>
          </div>

          {/* Sport Selector */}
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(SPORT_CONFIG) as SportCategory[]).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => {
                  playClickSound();
                  setSport(sp);
                  setShapeIdx(0);
                  const first = SPORT_CONFIG[sp].shapes[0];
                  setSubject(first.defaultSubject);
                  setTarget(first.defaultTarget);
                  applyTemplate(sp, 0, first.defaultSubject, first.defaultTarget, timeframe);
                }}
                className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                  sport === sp
                    ? "border-[#0C1220] bg-[#0C1220] text-white dark:border-[#4F7DF3] dark:bg-[#4F7DF3] dark:text-white"
                    : "border-[#D7DDE8] bg-[#F3F5FA] text-[#3D485C] hover:text-[#0C1220] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-[#A9B3C9] dark:hover:text-white"
                }`}
              >
                {sp}
              </button>
            ))}
          </div>

          {/* Outcome Shape Selector */}
          <div className="space-y-2">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
              Outcome Shape ({sport})
            </label>
            <div className="grid gap-2 sm:grid-cols-3">
              {activeConfig.shapes.map((sh, idx) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setShapeIdx(idx);
                    setSubject(sh.defaultSubject);
                    setTarget(sh.defaultTarget);
                    applyTemplate(sport, idx, sh.defaultSubject, sh.defaultTarget, timeframe);
                  }}
                  className={`rounded-xl border p-3 text-left text-xs font-extrabold transition ${
                    shapeIdx === idx
                      ? "border-[#4F7DF3] bg-[#EEF3FE] text-[#1D4ED8] dark:border-[#4F7DF3] dark:bg-[#17213B] dark:text-white"
                      : "border-[#D7DDE8] bg-[#F8FAFC] text-[#3D485C] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-[#A9B3C9]"
                  }`}
                >
                  {sh.label}
                </button>
              ))}
            </div>
          </div>

          {/* Player / Team + Target X + Timeframe */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className={activeShape.showTarget ? "sm:col-span-5" : "sm:col-span-7"}>
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                Player / Team / Bout
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  applyTemplate(sport, shapeIdx, e.target.value, target, timeframe);
                }}
                className="mt-1 w-full rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
              />
            </div>

            {activeShape.showTarget && (
              <div className="sm:col-span-3">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                  Target ({activeShape.unit})
                </label>
                <input
                  type="text"
                  value={target}
                  onChange={(e) => {
                    setTarget(e.target.value);
                    applyTemplate(sport, shapeIdx, subject, e.target.value, timeframe);
                  }}
                  className="mt-1 w-full rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-extrabold text-[#0C1220] tabular-nums outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
                />
              </div>
            )}

            <div className={activeShape.showTarget ? "sm:col-span-4" : "sm:col-span-5"}>
              <label className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                <Clock className="h-3 w-3" /> Timeframe
              </label>
              <select
                value={timeframe}
                onChange={(e) => {
                  setTimeframe(e.target.value);
                  applyTemplate(sport, shapeIdx, subject, target, e.target.value);
                }}
                className="mt-1 w-full rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] px-3 py-2.5 text-sm font-bold text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
              >
                {TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>
                    {tf}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live NLP Preview Box */}
          <div className="rounded-xl border border-[#D7DDE8] bg-[#F3F5FA] p-3.5 dark:border-[#232A3E] dark:bg-[#0B0D14]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#4F7DF3]">
              Auto-Framed Market Question
            </div>
            <div className="mt-1 text-sm font-extrabold text-[#0C1220] dark:text-white">
              {question}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setStep(2);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F7DF3] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
            >
              Review Question &amp; Rule <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: QUESTION & VERIFIER */}
      {step === 2 && (
        <div key="s2" className="animate-step-in mt-6 space-y-4">
          <div>
            <label className="text-xs font-extrabold text-[#6C778C] dark:text-[#7E879E]">
              Market Question (Yes / No)
            </label>
            <input
              type="text"
              value={question}
              onChange={(e) => { setQuestion(e.target.value); }}
              className="mt-1 w-full rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-extrabold text-[#6C778C] dark:text-[#7E879E]">
                League / Competition
              </label>
              <input
                type="text"
                value={league}
                onChange={(e) => { setLeague(e.target.value); }}
                className="mt-1 w-full rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-extrabold text-[#6C778C] dark:text-[#7E879E]">
                Official Verifier Source
              </label>
              <input
                type="text"
                value={source}
                onChange={(e) => { setSource(e.target.value); }}
                className="mt-1 w-full rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-extrabold text-[#6C778C] dark:text-[#7E879E]">
              Settlement Rule
            </label>
            <textarea
              rows={2}
              value={rule}
              onChange={(e) => { setRule(e.target.value); }}
              className="mt-1 w-full rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] px-3.5 py-2 text-sm font-medium text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setStep(1);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D7DDE8] bg-[#F3F5FA] px-4 py-2 text-xs font-extrabold text-[#0C1220] dark:border-[#232A3E] dark:bg-[#171C2B] dark:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setStep(3);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F7DF3] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
            >
              Set Odds &amp; Launch <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: REVIEW & LAUNCH SUMMARY (LIVE PREVIEW + COST BREAKDOWN + SIGN) */}
      {step === 3 && (
        <div key="s3" className="animate-step-in mt-6 space-y-5">
          {prefill?.sourceLabel && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#4F7DF3]/30 bg-[#EEF3FE] px-3.5 py-2.5 text-xs dark:border-[#4F7DF3]/40 dark:bg-[#17213B]">
              <span className="font-bold text-[#1D4ED8] dark:text-[#93B4FF]">
                Pre-filled from {prefill.sourceLabel} · review details or edit any field before signing
              </span>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setStep(2);
                }}
                className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#1D4ED8] shadow-xs transition hover:bg-[#F3F5FA] dark:bg-[#0B0D14] dark:text-white"
              >
                Edit Question
              </button>
            </div>
          )}

          {/* LIVE MARKET PREVIEW CARD */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
              <span>Live SPARTA Feed Preview</span>
              <span className="text-[#008A4F] dark:text-[#10D87E]">Renders identically in feed</span>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-extrabold uppercase tracking-wider text-[var(--accent)]">
                    {league || "Sports"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2 py-0.5 font-extrabold text-[var(--yes-ink)]">
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
                    SPARTA · Live
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-semibold text-[var(--muted)]">
                  <ShieldCheck className="h-3 w-3 text-[var(--yes-ink)]" />
                  {oracleAdapter}
                </span>
              </div>

              <div className="mt-2.5 text-[15px] font-bold leading-snug text-[var(--ink)]">
                {question || "Enter a market question..."}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 tabular-nums">
                <div className="gloss-pill-yes flex items-center gap-2.5 rounded-xl px-3 py-2 text-left">
                  <span className="outcome-icon inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
                    <TrendingUp className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline justify-between gap-2 text-sm font-extrabold">
                      <span>Yes</span>
                      <span>{odds}¢</span>
                    </span>
                    <span className="text-[11px] font-medium opacity-85">
                      $25 pays <span className="font-bold">${previewYesPayout}</span>
                    </span>
                  </span>
                </div>
                <div className="gloss-pill-no flex items-center gap-2.5 rounded-xl px-3 py-2 text-left">
                  <span className="outcome-icon inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
                    <TrendingDown className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline justify-between gap-2 text-sm font-extrabold">
                      <span>No</span>
                      <span>{100 - odds}¢</span>
                    </span>
                    <span className="text-[11px] font-medium opacity-85">
                      $25 pays <span className="font-bold">${previewNoPayout}</span>
                    </span>
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                <span className="inline-flex items-center gap-1 text-[var(--ink-2)]">
                  <Flame className="h-3 w-3 text-[var(--gold)]" />
                  @{creatorHandle || "spartan"} · earns 0.10%
                </span>
                <span>
                  Seed ${effectiveSeedUsd.toFixed(0)} · Closes in {settlementDays}d
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setLaunchMode("direct_pool");
              }}
              className={`rounded-xl border p-3.5 text-left transition ${
                launchMode === "direct_pool"
                  ? "border-[#4F7DF3] bg-[#EEF3FE] dark:bg-[#17213B]"
                  : "border-[#D7DDE8] bg-[#F8FAFC] dark:border-[#232A3E] dark:bg-[#0B0D14]"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0C1220] dark:text-white">
                <Zap className="h-3.5 w-3.5 text-[#4F7DF3]" />
                Instant Live Pool
              </div>
              <p className="mt-1 text-[11px] font-medium text-[#6C778C] dark:text-[#7E879E]">
                Seed liquidity and open 1-click Buy/Sell trading immediately.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setLaunchMode("commit_vault");
              }}
              className={`rounded-xl border p-3.5 text-left transition ${
                launchMode === "commit_vault"
                  ? "border-[#4F7DF3] bg-[#EEF3FE] dark:bg-[#17213B]"
                  : "border-[#D7DDE8] bg-[#F8FAFC] dark:border-[#232A3E] dark:bg-[#0B0D14]"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0C1220] dark:text-white">
                <Sparkles className="h-3.5 w-3.5 text-[#10D87E]" />
                Crowd Commit Vault
              </div>
              <p className="mt-1 text-[11px] font-medium text-[#6C778C] dark:text-[#7E879E]">
                Let traders commit YES/NO first before opening live trading.
              </p>
            </button>
          </div>

          {/* Opening Probability Slider */}
          <div className="rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] p-4 dark:border-[#232A3E] dark:bg-[#0B0D14]">
            <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
              <span className="text-[#00B86B] dark:text-[#10D87E]">YES {odds}¢</span>
              <span className="text-[#6C778C] dark:text-[#7E879E]">Opening Odds</span>
              <span className="text-[#F04438] dark:text-[#FF5A52]">NO {100 - odds}¢</span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              value={odds}
              onChange={(e) => { setOdds(Number(e.target.value)); }}
              className="mt-3 w-full accent-[#4F7DF3]"
            />
          </div>

          {/* Initial Seed Liquidity */}
          {launchMode === "direct_pool" && (
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-[#6C778C] dark:text-[#7E879E]">
                Initial Pool Seed (USDC)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[50, 100, 250, 500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setSeedUsd(amt);
                    }}
                    className={`rounded-xl border py-2 text-xs font-extrabold tabular-nums transition ${
                      seedUsd === amt
                        ? "border-[#0C1220] bg-[#0C1220] text-white dark:border-[#4F7DF3] dark:bg-[#4F7DF3]"
                        : "border-[#D7DDE8] bg-[#F8FAFC] text-[#3D485C] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-[#A9B3C9]"
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Verified Oracle Adapter & Settlement Window */}
          <div className="space-y-3 rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] p-4 dark:border-[#232A3E] dark:bg-[#0B0D14]">
            <div>
              <div className="text-xs font-extrabold text-[#0C1220] dark:text-white">
                Verified Oracle Adapter
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  "ESPN Official Box Score",
                  "Chainlink Data Streams + CRE",
                  "UMA Optimistic Oracle",
                  "Pyth Sports Feed",
                ].map((adapter) => (
                  <button
                    key={adapter}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setOracleAdapter(adapter);
                    }}
                    className={`rounded-lg border px-3 py-2 text-left text-[11px] font-bold transition ${
                      oracleAdapter === adapter
                        ? "border-[#4F7DF3] bg-[#EEF3FE] text-[#1D4ED8] dark:bg-[#17213B] dark:text-white"
                        : "border-[#D7DDE8] bg-white text-[#3D485C] dark:border-[#232A3E] dark:bg-[#11141E] dark:text-[#A9B3C9]"
                    }`}
                  >
                    {adapter}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs font-bold text-[#6C778C] dark:text-[#7E879E]">
                Clear Settlement Window
              </span>
              <div className="flex gap-1.5">
                {[
                  { d: 1, label: "24h" },
                  { d: 3, label: "3 Days" },
                  { d: 7, label: "7 Days" },
                  { d: 14, label: "14 Days" },
                ].map((opt) => (
                  <button
                    key={opt.d}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setSettlementDays(opt.d);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      settlementDays === opt.d
                        ? "border-[#0C1220] bg-[#0C1220] text-white dark:border-[#4F7DF3] dark:bg-[#4F7DF3]"
                        : "border-[#D7DDE8] bg-white text-[#3D485C] dark:border-[#232A3E] dark:bg-[#11141E] dark:text-[#A9B3C9]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* On-Chain Cost & Charge Breakdown Box */}
          <div className="rounded-xl border border-[#D7DDE8] bg-[#F3F5FA] p-4 text-xs dark:border-[#232A3E] dark:bg-[#0B0D14]">
            <div className="flex items-center justify-between gap-2 border-b border-[#D7DDE8] pb-2.5 dark:border-[#232A3E]">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0C1220] dark:text-white">
                <ShieldCheck className="h-4 w-4 text-[#10D87E]" />
                On-Chain Cost &amp; Charge Breakdown
              </span>
              <span className="rounded-full bg-[#E6F7EF] px-2 py-0.5 text-[10px] font-extrabold text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]">
                Solana Devnet Live Pool
              </span>
            </div>
            <div className="mt-3 space-y-2 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#6C778C] dark:text-[#7E879E]">
                  Seed Liquidity Charged
                </span>
                <span className="font-extrabold text-[#0C1220] dark:text-white">
                  ${effectiveSeedUsd.toFixed(2)} SPARTA Devnet USDC
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#6C778C] dark:text-[#7E879E]">
                  Solana Devnet Network Fee
                </span>
                <span className="font-bold text-[#0C1220] dark:text-white">
                  ~0.003 Devnet SOL
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#6C778C] dark:text-[#7E879E]">
                  Creator Fee Share
                </span>
                <span className="font-extrabold text-[#008A4F] dark:text-[#10D87E]">
                  0.10% of all trading volume
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#6C778C] dark:text-[#7E879E]">
                  Program
                </span>
                <span className="font-bold text-[#0C1220] dark:text-white">
                  Solana Devnet Live Pool
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setStep(2);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D7DDE8] bg-[#F3F5FA] px-4 py-2 text-xs font-extrabold text-[#0C1220] dark:border-[#232A3E] dark:bg-[#171C2B] dark:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <button
              type="button"
              disabled={submitting || !question.trim()}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4F7DF3] px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6] disabled:opacity-50 tabular-nums"
            >
              <Zap className="h-3.5 w-3.5" />
              {submitting
                ? "Creating & Signing..."
                : `Create & Sign Market ($${effectiveSeedUsd} USDC)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
