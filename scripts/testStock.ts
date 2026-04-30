import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import axios from "axios";

async function sendTelegramMessage(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    throw new Error("Missing Telegram env variables");
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  await axios.post(url, {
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
  const symbol = "AAPL";
  const quote = await getStockQuote(symbol);

  const currentPrice = quote.c;
  const previousClose = quote.pc;
  const change = currentPrice - previousClose;
  const changePercent = (change / previousClose) * 100;

  const message = `
📈 Nasdaq AI Agent

מניה: ${symbol}
מחיר נוכחי: $${currentPrice}
סגירה קודמת: $${previousClose}
שינוי: ${changePercent.toFixed(2)}%
`;

  console.log(message);
  await sendTelegramMessage(message);
}

main().catch((error) => {
  console.error("Error:", error.message);
});