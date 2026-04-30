const runId = new Date().toISOString();

import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { supabase } from "../lib/supabase";

import axios from "axios";
import OpenAI from "openai";

import { SYMBOLS } from "../lib/symbols";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

type StockResult = {
  symbol: string;
  currentPrice: number;
  previousClose: number;
  changePercent: number;
  volume: number;
  analyst: any;
  score: number;
  decision: string;
};

async function getAnalystRecommendations(symbol: string) {
  const apiKey = process.env.FINNHUB_API_KEY;

  if (!apiKey) {
    throw new Error("Missing FINNHUB_API_KEY");
  }

  const url = `https://finnhub.io/api/v1/stock/recommendation?symbol=${symbol}&token=${apiKey}`;
  const response = await axios.get(url);

  return response.data?.[0] || null;
}
async function sendTelegramMessage(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    throw new Error("Missing Telegram env variables");
  }

  await axios.post(`https://api.telegram.org/bot${token}/sendMessage`, {
    chat_id: chatId,
    text,
  });
}

async function getStockQuote(symbol: string) {
  const apiKey = process.env.FINNHUB_API_KEY;

  if (!apiKey) {
    throw new Error("Missing FINNHUB_API_KEY");
  }

  const url = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${apiKey}`;
  const response = await axios.get(url);

  return response.data;
}

function calculateScore(
  changePercent: number,
  volume: number,
  analyst: any
) {
  let momentumScore = 50;

  if (changePercent >= 5) momentumScore = 90;
  else if (changePercent >= 3) momentumScore = 80;
  else if (changePercent >= 1) momentumScore = 65;
  else if (changePercent >= 0) momentumScore = 55;
  else if (changePercent >= -1) momentumScore = 45;
  else if (changePercent >= -3) momentumScore = 30;
  else momentumScore = 20;

  let volumeScore = 50;
  if (volume > 50_000_000) volumeScore = 90;
  else if (volume > 20_000_000) volumeScore = 75;
  else if (volume > 5_000_000) volumeScore = 60;

  let analystScore = 50;

  if (analyst) {
    const strongBuy = analyst.strongBuy || 0;
    const buy = analyst.buy || 0;
    const hold = analyst.hold || 0;
    const sell = analyst.sell || 0;
    const strongSell = analyst.strongSell || 0;

    const total = strongBuy + buy + hold + sell + strongSell;

    if (total > 0) {
      const positive = strongBuy + buy;
      const negative = sell + strongSell;
      analystScore = 50 + ((positive - negative) / total) * 50;
    }
  }

  const finalScore =
    momentumScore * 0.45 +
    volumeScore * 0.2 +
    analystScore * 0.35;

  return Math.round(Math.max(0, Math.min(100, finalScore)));
}

function getDecision(score: number) {
  if (score >= 80) return "מעניין מאוד למעקב";
  if (score >= 65) return "מעניין למעקב";
  if (score >= 50) return "ניטרלי";
  return "חלש / להיזהר";
}

async function generateAiSummary(results: StockResult[]) {
  if (!process.env.OPENAI_API_KEY) {
    return "OPENAI_API_KEY חסר — מוצגים נתונים מספריים בלבד.";
  }

  const prompt = `
אתה עוזר מחקר שוק הון.
נתח את נתוני המניות הבאים בעברית.

חשוב:
- אל תיתן ייעוץ השקעות אישי.
- אל תגיד "לקנות עכשיו".
- תן סיכום למחקר בלבד.
- הדגש סיכונים.
- כתוב קצר וברור.

נתונים:
${JSON.stringify(results, null, 2)}

החזר בפורמט:
1. המניה הכי מעניינת למעקב
2. למה היא בולטת
3. מה הסיכון המרכזי
4. מה כדאי לבדוק מחר
`;

  const response = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [{ role: "user", content: prompt }],
  });

  return response.choices[0].message.content || "לא התקבל סיכום AI.";
}

async function main() {
  const results: StockResult[] = [];

  for (const symbol of SYMBOLS) {
    const quote = await getStockQuote(symbol);

    const currentPrice = quote.c;
    const previousClose = quote.pc;
    const change = currentPrice - previousClose;
    const changePercent = (change / previousClose) * 100;
    const volume = quote.v || 0;
    const analyst = await getAnalystRecommendations(symbol);
    const score = calculateScore(changePercent, volume, analyst);
    const decision = getDecision(score);
    

    results.push({
      symbol,
      currentPrice,
      previousClose,
      changePercent,
      volume,
      analyst,
      score,
      decision,
    });
  }

  results.sort((a, b) => b.score - a.score);

  const lines = results.map((item, index) => {
    const emoji = item.changePercent >= 0 ? "🟢" : "🔴";

    return `${index + 1}. ${emoji} ${item.symbol}
מחיר: $${item.currentPrice}
שינוי יומי: ${item.changePercent.toFixed(2)}%
Score: ${item.score}/100
סטטוס: ${item.decision}`;
  });

  results.sort((a, b) => b.score - a.score);

  const aiSummary = await generateAiSummary(results);
  
  const rowsToInsert = results.map((item) => ({
    run_id: runId,
    symbol: item.symbol,
    price: item.currentPrice,
    previous_close: item.previousClose,
    change_percent: item.changePercent,
    volume: item.volume,
    score: item.score,
    decision: item.decision,
    analyst: item.analyst,
    ai_summary: aiSummary,
  }));

  if (supabase) {
    const { error } = await supabase
      .from("daily_recommendations")
      .insert(rowsToInsert);

    if (error) {
      console.error("Supabase insert error:", error);
    } else {
      console.log("Saved results to Supabase");
    }
  } else {
    console.log("Supabase not configured — skipping database save");
  }

  const message = `📊 Nasdaq AI Agent — Daily AI Score

${lines.join("\n\n")}

🧠 סיכום AI:
${aiSummary}

⚠️ מידע למחקר בלבד, לא ייעוץ השקעות.`;

  console.log(message);
  await sendTelegramMessage(message);
}

main().catch((error) => {
  console.error("Error:", error.message);
});

console.log("SUPABASE:", process.env.SUPABASE_URL);
