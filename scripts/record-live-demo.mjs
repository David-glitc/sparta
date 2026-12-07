#!/usr/bin/env node
/**
 * SPARTA Live Demo Video Capture Script (Playwright 1280x720)
 *
 * Records clean 720p walkthrough clips of https://sparta.kierkegaard.space
 * into ./demo-clips/ for assembly with ffmpeg into the 3-minute hackathon demo.
 *
 * Usage:
 *   node scripts/record-live-demo.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE_URL = process.env.SPARTA_DEMO_URL || "https://sparta.kierkegaard.space";
const OUT_DIR = path.resolve(process.cwd(), "demo-clips");

async function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function smoothScroll(page, pixels = 600, steps = 12) {
  const step = Math.round(pixels / steps);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, step);
    await wait(90);
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: OUT_DIR, size: { width: 1280, height: 720 } },
  });

  const page = await context.newPage();

  // Scene 1: Landing Page
  console.log("Recording Scene 1: Landing Page...");
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await wait(1800);
  await smoothScroll(page, 700, 14);
  await wait(1200);

  // Scene 2: Live App Feed
  console.log("Recording Scene 2: Live App Feed...");
  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await wait(2200);
  await smoothScroll(page, 800, 16);
  await wait(1500);

  // Scene 3: First Live Market Detail & Full-Width Match Centre
  console.log("Recording Scene 3: Live Market & Full-Width Match Centre...");
  const feedRes = await fetch(`${BASE_URL}/api/feed`);
  const feedData = await feedRes.json();
  const firstMarketId = feedData?.markets?.[0]?.id;
  if (firstMarketId) {
    await page.goto(`${BASE_URL}/app/market/${encodeURIComponent(firstMarketId)}`, {
      waitUntil: "networkidle",
    });
    await wait(2200);
    await smoothScroll(page, 900, 18);
    await wait(1800);
  }

  // Scene 4: Pitch Deck & Whitepaper
  console.log("Recording Scene 4: Deck...");
  await page.goto(`${BASE_URL}/deck`, { waitUntil: "networkidle" });
  await wait(2000);

  const videoPath = await page.video()?.path();
  await context.close();
  await browser.close();

  console.log("Demo capture complete:", videoPath || OUT_DIR);
}

main().catch((err) => {
  console.error("Demo capture failed:", err);
  process.exit(1);
});
