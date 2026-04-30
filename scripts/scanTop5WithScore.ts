import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import axios from "axios";

const SYMBOLS = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL"];

type StockResult = {
  symbol: string;
  currentPrice: number;
  previousClose: number;
  changePercent: number;
  score: number;
  decision: string;
};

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

function calculateScore(changePercent: number) {
  let score = 50;

  if (changePercent > 0) score += 10;
  if (changePercent >= 1) score += 10;
  if (changePercent >= 2) score += 15;
  if (changePercent >= 4) score += 15;

  if (changePercent < 0) score -= 10;
  if (changePercent <= -2) score -= 15;
  if (changePercent <= -4) score -= 20;

  return Math.max(0, Math.min(100, score));
}

function getDecision(score: number) {
  if (score >= 80) return "מעניין מאוד למעקב";
  if (score >= 65) return "מעניין למעקב";
  if (score >= 50) return "ניטרלי";
  return "חלש / להיזהר";
}

async function main() {
  const results: StockResult[] = [];

  for (const symbol of SYMBOLS) {
    const quote = await getStockQuote(symbol);

    const currentPrice = quote.c;
    const previousClose = quote.pc;
    const change = currentPrice - previousClose;
    const changePercent = (change / previousClose) * 100;
    const score = calculateScore(changePercent);
    const decision = getDecision(score);

    results.push({
      symbol,
      currentPrice,
      previousClose,
      changePercent,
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

  const message = `📊 Nasdaq AI Agent — Daily Score

${lines.join("\n\n")}

⚠️ מידע למחקר בלבד, לא ייעוץ השקעות.`;

  console.log(message);
  await sendTelegramMessage(message);
}

main().catch((error) => {
  console.error("Error:", error.message);
});