import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import StockScoreChart from "@/components/StockScoreChart";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const th = {
  border: "1px solid #ddd",
  padding: 10,
  textAlign: "left" as const,
};

const td = {
  border: "1px solid #ddd",
  padding: 10,
};

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string }>;
}) {
  const params = await searchParams;

  const { data: latestRunRows } = await supabase
    .from("daily_recommendations")
    .select("run_id")
    .not("run_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1);

  const runId = latestRunRows?.[0]?.run_id;

  if (!runId) {
    return <main style={{ padding: 24 }}>אין נתונים להצגה</main>;
  }

  const { data, error } = await supabase
    .from("daily_recommendations")
    .select("*")
    .eq("run_id", runId)
    .order("score", { ascending: false });

  if (error || !data || data.length === 0) {
    return <main style={{ padding: 24 }}>אין נתונים להצגה</main>;
  }

  const { data: moversData } = await supabase
    .from("daily_movers")
    .select("*")
    .eq("run_id", runId)
    .order("rank", { ascending: true });

  const selectedSymbol = params.symbol || data[0]?.symbol;
  const latestAiSummary = data[0]?.ai_summary;

  const positiveMovers =
    moversData?.filter((item) => item.direction === "positive") || [];

  const negativeMovers =
    moversData?.filter((item) => item.direction === "negative") || [];

  const { data: priceHistory } = await supabase
    .from("stock_price_history")
    .select("date, close")
    .eq("symbol", selectedSymbol)
    .order("date", { ascending: true });

  const { data: scoreHistory } = await supabase
    .from("daily_recommendations")
    .select("scan_date, score")
    .eq("symbol", selectedSymbol)
    .order("scan_date", { ascending: true });

  const scoreByDate = new Map(
    (scoreHistory || []).map((item) => [item.scan_date, item.score])
  );

  const chartData =
    priceHistory?.map((item) => ({
      date: item.date,
      close: Number(item.close),
      score: scoreByDate.get(item.date),
    })) || [];

  return (
    <main style={{ padding: 24, fontFamily: "Arial" }}>
      <h1>📊 Nasdaq AI Dashboard</h1>

      <section style={{ marginBottom: 24 }}>
        <h2>🧠 סיכום AI יומי</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{latestAiSummary}</p>
      </section>

      <section
        style={{
          border: "1px solid #ddd",
          borderRadius: 12,
          padding: 16,
          marginBottom: 24,
        }}
      >
        <h2>📈 גרף מחיר + Score — {selectedSymbol}</h2>
        <StockScoreChart data={chartData} />
      </section>

      <h2>🚀 Movers — Top Positive</h2>
      <MoversTable items={positiveMovers} />

      <h2 style={{ marginTop: 32 }}>📉 Movers — Top Negative</h2>
      <MoversTable items={negativeMovers} />

      <h2 style={{ marginTop: 32 }}>מניות במעקב</h2>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 16 }}>
        <thead>
          <tr style={{ background: "#f3f3f3" }}>
            <th style={th}>Symbol</th>
            <th style={th}>Score</th>
            <th style={th}>סטטוס</th>
            <th style={th}>מחיר</th>
            <th style={th}>שינוי יומי</th>
            <th style={th}>Volume</th>
          </tr>
        </thead>

        <tbody>
          {data.map((item) => (
            <tr key={item.id}>
              <td style={td}>
                <Link href={`/dashboard?symbol=${item.symbol}`}>
                  {item.symbol}
                </Link>
              </td>
              <td style={td}>{item.score}/100</td>
              <td style={td}>{item.decision}</td>
              <td style={td}>${item.price}</td>
              <td style={td}>{Number(item.change_percent).toFixed(2)}%</td>
              <td style={td}>{item.volume ?? "N/A"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

function MoversTable({ items }: { items: any[] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
      <thead>
        <tr style={{ background: "#f3f3f3" }}>
          <th style={th}>Rank</th>
          <th style={th}>Symbol</th>
          <th style={th}>Change %</th>
          <th style={th}>Score</th>
          <th style={th}>Price</th>
        </tr>
      </thead>

      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td style={td}>{item.rank}</td>
            <td style={td}>
              <Link href={`/dashboard?symbol=${item.symbol}`}>
                {item.symbol}
              </Link>
            </td>
            <td style={td}>{Number(item.change_percent).toFixed(2)}%</td>
            <td style={td}>{item.score}/100</td>
            <td style={td}>${item.price}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}