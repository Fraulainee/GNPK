import React from "react";
import {
  ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ReferenceLine,
} from "recharts";
import { fmtLevel } from "./waterData";
import { timeLabel, dayLabel, hourTicks } from "./liveFeed";

// Area chart of 5-minute averages: data = [{ ts, v }]
export default function LevelChart({ data, stepHours, id, name = "5-min average" }) {
  const days = stepHours >= 24;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 18, left: -8, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f766e" stopOpacity=".22" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#e3ece8" />
        <XAxis
          dataKey="ts" type="number" domain={["dataMin", "dataMax"]}
          ticks={hourTicks(data, stepHours)} tickFormatter={days ? dayLabel : timeLabel}
          tick={{ fontSize: 13, fill: "#64748b" }} tickLine={false} axisLine={false}
        />
        <YAxis
          domain={["auto", "auto"]} tickFormatter={(v) => fmtLevel(v)}
          tick={{ fontSize: 13, fill: "#64748b" }} tickLine={false} axisLine={false}
        />
        <Tooltip
          labelFormatter={(ts) => `${dayLabel(ts)} · ${timeLabel(ts)} PHT`}
          formatter={(v) => [`${fmtLevel(v)} m`, name]}
        />
        <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" />
        <Area isAnimationActive={false} type="monotone" dataKey="v" stroke="#0f766e" strokeWidth={2.5} fill={`url(#${id})`} dot={data.length < 2} activeDot={{ r: 4 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
