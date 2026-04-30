import path from "path";
import dotenv from "dotenv";

dotenv.config({
  path: path.resolve(process.cwd(), ".env.local"),
});

import axios from "axios";
import { NASDAQ_SYMBOLS } from "../lib/nasdaqSymbols";
import { sendTelegramMessage } from "./utilsTelegram";
import { supabase } from "../lib/supabase";

type Mover = {
  symbol: string;
  price: number;
  previousClose: number;
  changePercent: number;
  volume: number;
  score: number;
  decision: string;
};

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getQuote(symbol: string) {
  const apiKey = process.env.FINNHUB_API_KEY;

  if (!apiKey) {
    throw new Error("Missing FINNHUB_API_KEY");
  }

  const url = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${apiKey}`;
  const res = await axios.get(url);

  return res.data;
}

function calculateMoverScore(changePercent: number, volume: number) {
  let score = 50;

  const absChange = Math.abs(changePercent);

  if (absChange >= 1) score += 10;
  if (absChange >= 2) score += 15;
  if (absChange >= 4) score += 15;
  if (absChange >= 7) score += 10;

  if (volume > 5_000_000) score += 10;
  if (volume > 20_000_000) score += 10;

  return Math.max(0, Math.min(100, score));
}

function getDecision(changePercent: number, score: number) {
  if (changePercent > 0 && score >= 80) return "עלייה חזקה — מעניין למעקב";
  if (changePercent > 0 && score >= 65) return "עלייה חיובית — לבדיקה";
  if (changePercent < 0 && score >= 80) return "ירידה חריגה — לבדוק סיבה";
  if (changePercent < 0 && score >= 65) return "ירידה משמעותית — מעקב סיכון";
  return "ניטרלי";
}

async function scanSymbol(symbol: string): Promise<Mover | null> {
  try {
    const quote = await getQuote(symbol);

    const price = quote.c;
    const previousClose = quote.pc;
    const volume = quote.v || 0;

    if (!price || !previousClose) return null;

    const changePercent = ((price - previousClose) / previousClose) * 100;
    const score = calculateMoverScore(changePercent, volume);
    const decision = getDecision(changePercent, score);

    return {
      symbol,
      price,
      previousClose,
      changePercent,
      volume,
      score,
      decision,
    };
  } catch (error: any) {
    console.log(`${symbol}: failed ${error.message}`);
    return null;
  }
}

async function main() {
  const results: Mover[] = [];
  const runId = new Date().toISOString();

  for (const symbol of NASDAQ_SYMBOLS) {
    const result = await scanSymbol(symbol);

    if (result) {
      results.push(result);
      console.log(
        `${symbol}: ${result.changePercent.toFixed(2)}% | Score ${result.score}`
      );
    }

    await sleep(1500);
  }

  const topPositive = results
    .filter((item) => item.changePercent > 0)
    .sort((a, b) => b.score - a.score || b.changePercent - a.changePercent)
    .slice(0, 20);

  const topNegative = results
    .filter((item) => item.changePercent < 0)
    .sort((a, b) => b.score - a.score || a.changePercent - b.changePercent)
    .slice(0, 20);

  // 🔥 שמירה ל-Supabase
  const rowsToInsert = [
    ...topPositive.map((item, index) => ({
      run_id: runId,
      symbol: item.symbol,
      price: item.price,
      previous_close: item.previousClose,
      change_percent: item.changePercent,
      volume: item.volume,
      score: item.score,
      decision: item.decision,
      direction: "positive",
      rank: index + 1,
    })),
    ...topNegative.map((item, index) => ({
      run_id: runId,
      symbol: item.symbol,
      price: item.price,
      previous_close: item.previousClose,
      change_percent: item.changePercent,
      volume: item.volume,
      score: item.score,
      decision: item.decision,
      direction: "negative",
      rank: index + 1,
    })),
  ];

  if (supabase) {
    const { error } = await supabase
      .from("daily_movers")
      .insert(rowsToInsert);

    if (error) {
      console.error("Supabase movers insert error:", error);
    } else {
      console.log("Saved movers to Supabase");
    }
  } else {
    console.log("Supabase not configured — skipping movers save");
  }

  // 📩 הודעת טלגרם
  const positiveText = topPositive
    .map(
      (item, index) =>
        `${index + 1}. 🟢 ${item.symbol} | ${item.changePercent.toFixed(
          2
        )}% | Score ${item.score}/100 | $${item.price}
${item.decision}`
    )
    .join("\n\n");

  const negativeText = topNegative
    .map(
      (item, index) =>
        `${index + 1}. 🔴 ${item.symbol} | ${item.changePercent.toFixed(
          2
        )}% | Score ${item.score}/100 | $${item.price}
${item.decision}`
    )
    .join("\n\n");

  const message = `📊 Nasdaq Movers + Score

🟢 Top 20 Positive Movers:
${positiveText || "אין נתונים"}

🔴 Top 20 Negative Movers:
${negativeText || "אין נתונים"}

⚠️ מידע למחקר בלבד, לא ייעוץ השקעות.`;

  console.log(message);
  await sendTelegramMessage(message);
}

main().catch((error) => {
  console.error("Scan failed:", error);
  process.exit(1);
});