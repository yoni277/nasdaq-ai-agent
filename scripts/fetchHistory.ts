import path from "path";
import dotenv from "dotenv";

dotenv.config({
  path: path.resolve(process.cwd(), ".env.local"),
});

import axios from "axios";
import { supabase } from "../lib/supabase";
import { SYMBOLS } from "../lib/symbols";

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchHistoryForSymbol(symbol: string) {
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY;

  if (!apiKey) {
    throw new Error("Missing ALPHA_VANTAGE_API_KEY");
  }

  if (!supabase) {
    throw new Error("Supabase not configured");
  }

  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=compact&apikey=${apiKey}`;

  const response = await axios.get(url);
  const timeSeries = response.data["Time Series (Daily)"];

  if (!timeSeries) {
    console.log(`${symbol}: no history data`, response.data);
    return;
  }

  const rows = Object.entries(timeSeries).map(([date, values]: any) => ({
    symbol,
    date,
    open: Number(values["1. open"]),
    high: Number(values["2. high"]),
    low: Number(values["3. low"]),
    close: Number(values["4. close"]),
    volume: Number(values["5. volume"]),
  }));

  const { error } = await supabase
    .from("stock_price_history")
    .upsert(rows, { onConflict: "symbol,date" });

  if (error) {
    console.error(`${symbol}: Supabase error`, error);
  } else {
    console.log(`${symbol}: saved ${rows.length} historical rows`);
  }
}

async function main() {
  for (const symbol of SYMBOLS) {
    await fetchHistoryForSymbol(symbol);

    // Alpha Vantage free tier is rate-limited, so go slowly.
    await sleep(15_000);
  }

  console.log("Historical data import completed");
}

main().catch((error) => {
  console.error("History import failed:", error);
  process.exit(1);
});