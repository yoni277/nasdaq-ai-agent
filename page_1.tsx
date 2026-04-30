import { createClient } from "@supabase/supabase-js";

import StockScoreChart from "@/components/StockScoreChart";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export default async function Dashboard() {
// שלב 1 — מצא את ה־created_at הכי חדש
const { data: latestRows } = await supabase
  .from("daily_recommendations")
  .select("created_at")
  .order("created_at", { ascending: false })
  .limit(1);

const latestTimestamp = latestRows?.[0]?.created_at;

if (!latestTimestamp) {
  return <main style={{ padding: 24 }}>אין נתונים</main>;
}

// שלב 2 — שלוף רק את הריצה האחרונה (אותו timestamp)
const { data, error } = await supabase
  .from("daily_recommendations")
  .select("*")
  .eq("created_at", latestTimestamp)
  .order("score", { ascending: false });

if (error) {
  return <main style={{ padding: 24 }}>Error: {error.message}</main>;
}

const selectedSymbol = data?.[0]?.symbol;
if (!data || data.length === 0) {
    return <main style={{ padding: 24 }}>אין נתונים להצגה</main>;
  }
  
  const latestAiSummary = data?.[0]?.ai_summary;
  const stocks = data || [];

  return (
    <main style={{ padding: 24, fontFamily: "Arial" }}>
      <h1>📊 Nasdaq AI Dashboard</h1>

      <section
        style={{
          border: "1px solid #ddd",
          borderRadius: 12,
          padding: 16,
          marginBottom: 24,
          background: "#f9f9f9",
        }}
      >
        <h2>🧠 סיכום AI יומי</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{latestAiSummary}</p>
      </section>

      <h2>מניות במעקב</h2>

      <div style={{ display: "grid", gap: 12 }}>
        {stocks.map((item) => (
          <div
            key={item.id}
            style={{
              border: "1px solid #ccc",
              borderRadius: 12,
              padding: 16,
            }}
          >
            <h3>{item.symbol}</h3>
            <p>Score: {item.score}/100</p>
            <p>סטטוס: {item.decision}</p>
            <p>מחיר: ${item.price}</p>
            <p>שינוי יומי: {Number(item.change_percent).toFixed(2)}%</p>
            <p>Volume: {item.volume ?? "N/A"}</p>
          </div>
        ))}
      </div>
    </main>
  );
}

<section
  style={{
    border: "1px solid #ddd",
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  }}
>
  <h2>📈 גרף Score — {selectedSymbol}</h2>
  <StockScoreChart data={chartData || []} />
</section>