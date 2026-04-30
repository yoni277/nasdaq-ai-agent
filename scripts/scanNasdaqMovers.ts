import path from "path";
import dotenv from "dotenv";

dotenv.config({
  path: path.resolve(process.cwd(), ".env.local"),
});

import axios from "axios";
import { sendTelegramMessage } from "./utilsTelegram";

import { NASDAQ_SYMBOLS } from "../lib/nasdaqSymbols";

const SYMBOLS = NASDAQ_SYMBOLS;

type Mover = {
  symbol: string;
  price: number;
  previousClose: number;
  changePercent: number;
};

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getQuote(symbol: string): Promise<Mover | null> {
  const apiKey = process.env.FINNHUB_API_KEY;

  if (!apiKey) {
    throw new Error("Missing FINNHUB_API_KEY");
  }

  try {
    const url = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${apiKey}`;
    const res = await axios.get(url);

    const price = res.data.c;
    const previousClose = res.data.pc;

    if (!price || !previousClose) return null;

    const changePercent = ((price - previousClose) / previousClose) * 100;

    return {
      symbol,
      price,
      previousClose,
      changePercent,
    };
  } catch (error: any) {
    console.log(`${symbol}: failed`, error.message);
    return null;
  }
}

async function main() {
  const results: Mover[] = [];

  for (const symbol of SYMBOLS) {
    const quote = await getQuote(symbol);

    if (quote) {
      results.push(quote);
      console.log(`${symbol}: ${quote.changePercent.toFixed(2)}%`);
    }

    await sleep(1500);
  }

  const gainers = [...results]
    .filter((item) => item.changePercent > 0)
    .sort((a, b) => b.changePercent - a.changePercent)
    .slice(0, 20);

  const losers = [...results]
    .filter((item) => item.changePercent < 0)
    .sort((a, b) => a.changePercent - b.changePercent)
    .slice(0, 20);

  const gainersText = gainers
    .map(
      (item, index) =>
        `${index + 1}. 🟢 ${item.symbol} | $${item.price} | ${item.changePercent.toFixed(2)}%`
    )
    .join("\n");

  const losersText = losers
    .map(
      (item, index) =>
        `${index + 1}. 🔴 ${item.symbol} | $${item.price} | ${item.changePercent.toFixed(2)}%`
    )
    .join("\n");

  const message = `📊 Nasdaq Daily Movers

🟢 Top 20 Positive Movers:
${gainersText || "אין נתונים"}

🔴 Top 20 Negative Movers:
${losersText || "אין נתונים"}

⚠️ מידע למחקר בלבד, לא ייעוץ השקעות.`;

  console.log(message);
  await sendTelegramMessage(message);
}

main().catch((error) => {
  console.error("Scan failed:", error);
  process.exit(1);
});