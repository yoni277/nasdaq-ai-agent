import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY");
}

const supabase = createClient(url, anonKey);

async function test() {
  const { data, error } = await supabase
    .from("daily_recommendations")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(5);

  console.log("ERROR:", error);
  console.log("ROWS:", data?.length ?? 0);
  if (data?.length) {
    console.log("FIRST ROW:", data[0]);
  }
}

test();

