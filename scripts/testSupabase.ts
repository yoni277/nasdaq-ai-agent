import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log("URL:", url);
console.log("KEY START:", key?.slice(0, 10));

if (!url || !key) {
  throw new Error("Missing Supabase env variables");
}

const supabase = createClient(url, key);

async function test() {
  const { data, error } = await supabase
    .from("daily_recommendations")
    .insert({
      symbol: "TEST",
      price: 123,
      previous_close: 120,
      change_percent: 2.5,
      volume: 1000000,
      score: 75,
      decision: "בדיקת חיבור",
      ai_summary: "בדיקה",
    })
    .select();

  console.log("DATA:", data);
  console.log("ERROR:", error);
}

test();
