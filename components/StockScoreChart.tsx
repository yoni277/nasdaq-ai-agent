"use client";

import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from "recharts";

type ChartPoint = {
  date: string;
  close?: number;
  score?: number;
};

type Range = "day" | "week" | "month" | "year" | "all";

const ranges: { label: string; value: Range; days?: number }[] = [
  { label: "יום", value: "day", days: 1 },
  { label: "שבוע", value: "week", days: 7 },
  { label: "חודש", value: "month", days: 30 },
  { label: "שנה", value: "year", days: 365 },
  { label: "כל ההיסטוריה", value: "all" },
];

export default function StockScoreChart({ data }: { data: ChartPoint[] }) {
  const [range, setRange] = useState<Range>("month");

  const filteredData = useMemo(() => {
    if (!data || data.length === 0) return [];
    if (range === "all") return data;

    const selectedRange = ranges.find((r) => r.value === range);
    if (!selectedRange?.days) return data;

    const latestDate = new Date(data[data.length - 1].date);
    const fromDate = new Date(latestDate);
    fromDate.setDate(fromDate.getDate() - selectedRange.days);

    return data.filter((item) => new Date(item.date) >= fromDate);
  }, [data, range]);

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {ranges.map((item) => (
          <button
            key={item.value}
            onClick={() => setRange(item.value)}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid #ccc",
              cursor: "pointer",
              background: range === item.value ? "#111" : "#fff",
              color: range === item.value ? "#fff" : "#111",
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div style={{ width: "100%", height: 320 }}>
        <ResponsiveContainer>
          <LineChart data={filteredData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis yAxisId="left" domain={["auto", "auto"]} />
            <YAxis yAxisId="right" orientation="right" domain={[0, 100]} />
            <Tooltip />
            <Legend />

            <Line
              yAxisId="left"
              type="monotone"
              dataKey="close"
              name="מחיר סגירה"
              strokeWidth={2}
              dot={false}
            />

            <Line
              yAxisId="right"
              type="monotone"
              dataKey="score"
              name="Score"
              strokeWidth={2}
              dot
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}