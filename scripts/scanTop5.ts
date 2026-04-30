import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import axios from "axios";

const SYMBOLS = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL"];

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

async function main() {
  const results = [];

  for (const symbol of SYMBOLS) {
    const quote = await getStockQuote(symbol);

    const currentPrice = quote.c;
    const previousClose = quote.pc;
    const change = currentPrice - previousClose;
    const changePercent = (change / previousClose) * 100;

    results.push({
      symbol,
      currentPrice,
      previousClose,
      changePercent,
    });
  }

  results.sort((a, b) => b.changePercent - a.changePercent);

  const lines = results.map((item, index) => {
    const emoji = item.changePercent >= 0 ? "🟢" : "🔴";

    return `${index + 1}. ${emoji} ${item.symbol}
מחיר: $${item.currentPrice}
שינוי יומי: ${item.changePercent.toFixed(2)}%`;
  });

  const message = `📊 Nasdaq AI Agent — Daily Top 5

${lines.join("\n\n")}`;

  console.log(message);
  await sendTelegramMessage(message);
}

main().catch((error) => {
  console.error("Error:", error.message);
});