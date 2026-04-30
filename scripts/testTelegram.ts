import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import axios from "axios";

async function sendTest() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  console.log("CHAT:", chatId);

  if (!token || !chatId) {
    throw new Error("Missing Telegram env variables");
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  const res = await axios.post(url, {
    chat_id: chatId,
    text: "🚀 Nasdaq AI Agent עובד!",
  });

  console.log("Response:", res.data);
}

sendTest().catch(console.error);
