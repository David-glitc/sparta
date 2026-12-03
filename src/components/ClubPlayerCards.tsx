"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Star as Sparkles } from "@/components/icons";

const CLUB_META: Record<
  string,
  { abbr: string; league: string; primary: string; secondary: string; form: string }
> = {
  Arsenal: { abbr: "ARS", league: "Premier League", primary: "#DC2626", secondary: "#FFFFFF", form: "W-W-D-W" },
  "Real Madrid": { abbr: "RMA", league: "La Liga · UCL", primary: "#EAB308", secondary: "#0F172A", form: "W-W-W-W" },
  "Bayern Munich": { abbr: "FCB", league: "Bundesliga · UCL", primary: "#B91C1C", secondary: "#1D4ED8", form: "W-L-W-W" },
  Chelsea: { abbr: "CHE", league: "Premier League", primary: "#1D4ED8", secondary: "#FFFFFF", form: "W-D-W-W" },
  "Manchester City": { abbr: "MCI", league: "Premier League", primary: "#38BDF8", secondary: "#0F172A", form: "W-W-W-D" },
  "Boston Celtics": { abbr: "BOS", league: "NBA East", primary: "#15803D", secondary: "#FFFFFF", form: "8–2 L10" },
  "Los Angeles Lakers": { abbr: "LAL", league: "NBA West", primary: "#7E22CE", secondary: "#FACC15", form: "7–3 L10" },
  "Scuderia Ferrari": { abbr: "FER", league: "Formula 1", primary: "#DC2626", secondary: "#FACC15", form: "P1 Last GP" },
};

const PLAYER_META: Record<
  string,
  { club: string; role: string; stat: string; accent: string; initials: string }
> = {
  "Bukayo Saka": { club: "Arsenal", role: "RW · #7", stat: "14G / 11A", accent: "#DC2626", initials: "BS" },
  "Jayson Tatum": { club: "Boston Celtics", role: "SF · #0", stat: "28.4 PPG", accent: "#15803D", initials: "JT" },
  "Lewis Hamilton": { club: "Scuderia Ferrari", role: "F1 · #44", stat: "3 Podiums", accent: "#DC2626", initials: "LH" },
  "Carlos Alcaraz": { club: "ATP Tour", role: "World #2", stat: "82% Win", accent: "#0EA5E9", initials: "CA" },
  "Cole Palmer": { club: "Chelsea", role: "AM · #20", stat: "16G / 9A", accent: "#2563EB", initials: "CP" },
  "Ilia Topuria": { club: "UFC", role: "FW Champ", stat: "16–0 (14 Fin)", accent: "#9333EA", initials: "IT" },
  "Jude Bellingham": { club: "Real Madrid", role: "CM · #5", stat: "12G / 8A", accent: "#D97706", initials: "JB" },
  "Erling Haaland": { club: "Man City", role: "ST · #9", stat: "22 Goals", accent: "#0284C7", initials: "EH" },
};

export function ClubPlayerCards({
  clubs,
  players,
}: {
  clubs: string[];
  players: string[];
}) {
  return (
    <div className="space-y-3">
      {/* Collectible Club Cards */}
      {clubs.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
            <span>My Clubs</span>
            <span className="font-semibold normal-case text-[#4F7DF3]">Tap any card to search feed</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {clubs.map((club) => {
              const meta = CLUB_META[club] ?? {
                abbr: club.slice(0, 3).toUpperCase(),
                league: "Sports Club",
                primary: "#4F7DF3",
                secondary: "#FFFFFF",
                form: "Active",
              };
              return (
                <Link
                  key={club}
                  href={`/app?q=${encodeURIComponent(club)}`}
                  className="group relative overflow-hidden rounded-xl border border-[#D7DDE8] bg-[#F8FAFC] p-3 transition hover:-translate-y-0.5 hover:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:hover:border-[#4F7DF3]"
                >
                  <div
                    className="absolute inset-y-0 left-0 w-1.5"
                    style={{ background: meta.primary }}
                  />
                  <div className="flex items-center justify-between gap-2 pl-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/10 text-[10px] font-black shadow-xs"
                        style={{
                          background: `linear-gradient(135deg, ${meta.primary} 55%, ${meta.secondary} 55%)`,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#0C1220] dark:text-white">
                          {club}
                        </div>
                        <div className="truncate text-[10px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                          {meta.league} · {meta.form}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#6C778C] transition group-hover:text-[#4F7DF3]" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Collectible Player / Athlete Cards */}
      {players.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
            <span>Tracked Athletes</span>
            <span className="inline-flex items-center gap-1 font-semibold normal-case text-[#008A4F] dark:text-[#10D87E]">
              <Sparkles className="h-3 w-3" /> Player Cards
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {players.map((player) => {
              const meta = PLAYER_META[player] ?? {
                club: "Pro Athlete",
                role: "Starter",
                stat: "Live Form",
                accent: "#10D87E",
                initials: player
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase(),
              };
              return (
                <Link
                  key={player}
                  href={`/app?q=${encodeURIComponent(player)}`}
                  className="group relative overflow-hidden rounded-xl border border-[#D7DDE8] bg-white p-3 transition hover:-translate-y-0.5 hover:border-[#10D87E] dark:border-[#232A3E] dark:bg-[#131826] dark:hover:border-[#10D87E]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white shadow-sm"
                        style={{ backgroundColor: meta.accent }}
                      >
                        {meta.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#0C1220] dark:text-white">
                          {player}
                        </div>
                        <div className="truncate text-[10px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                          {meta.club} · {meta.role}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#E6F7EF] px-2 py-0.5 text-[10px] font-extrabold text-[#008A4F] tabular-nums dark:bg-[#0E2A22] dark:text-[#10D87E]">
                      {meta.stat}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
