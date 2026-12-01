import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { collectionQuery, today } from "@/lib/plant-data";
import {
  glassSelectClass,
  Heading,
  HEALTH_STYLES,
  Panel,
  Ring,
  meta,
} from "@/components/app/primitives";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => meta("Analytics", "Trends from your recorded plant care."),
  component: Analytics,
});

const ax = { tick: { fill: "#929B92", fontSize: 10 }, axisLine: false, tickLine: false };
const tip = {
  contentStyle: {
    background: "rgba(23,27,24,0.92)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 14,
    fontSize: 12,
  },
};
const HEALTH_COLORS: Record<string, string> = {
  healthy: "#4ADE80",
  monitoring: "#F5B841",
  attention: "#F26464",
  unassessed: "#929B92",
};

function Analytics() {
  const { data } = useQuery(collectionQuery);
  const [months, setMonths] = useState(6);
  const [plant, setPlant] = useState("");

  const keys = Array.from({ length: months }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - months + 1 + i);
    return d.toISOString().slice(0, 7);
  });

  const plants = (data?.plants ?? []).filter((p) => !p.archived && (!plant || p.id === plant));
  const acts = (data?.activities ?? []).filter((a) => !plant || a.plant_id === plant);
  const monthly = keys.map((k) => ({
    m: k.slice(5),
    watering: acts.filter(
      (a) => a.created_at.startsWith(k) && ["watering", "soil_check"].includes(a.type),
    ).length,
    fertilizing: acts.filter((a) => a.created_at.startsWith(k) && a.type === "fertilizing").length,
    scans: (data?.scans ?? []).filter(
      (s) => s.created_at.startsWith(k) && (!plant || s.plant_id === plant),
    ).length,
    added: (data?.plants ?? []).filter(
      (p) => p.created_at.startsWith(k) && (!plant || p.id === plant),
    ).length,
  }));

  const tasks = (data?.tasks ?? []).filter((t) => !plant || t.plant_id === plant);
  const rate = tasks.length
    ? Math.round((tasks.filter((t) => t.completed_at).length / tasks.length) * 100)
    : 0;
  const growth = (data?.entries ?? [])
    .filter((g) => g.height_cm != null && (!plant || g.plant_id === plant))
    .map((g) => ({ d: g.recorded_on, h: Number(g.height_cm) }));
  const overdue = tasks.filter((t) => !t.completed_at && t.due_date < today()).length;
  const resolved = (data?.issues ?? []).filter(
    (i) => i.status === "resolved" && (!plant || i.plant_id === plant),
  ).length;
  const healthDist = Object.keys(HEALTH_COLORS).map((k) => ({
    name: HEALTH_STYLES[k]?.label ?? k,
    key: k,
    value: plants.filter((p) => p.health === k).length,
  }));

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
      <Heading eyebrow="Derived strictly from your recorded data" title="Analytics">
        <select
          className={glassSelectClass}
          value={plant}
          onChange={(e) => setPlant(e.target.value)}
        >
          <option value="">All plants</option>
          {data?.plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nickname}
            </option>
          ))}
        </select>
        <select
          className={glassSelectClass}
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
        >
          <option value={3}>3 months</option>
          <option value={6}>6 months</option>
          <option value={12}>12 months</option>
        </select>
      </Heading>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {[
          ["Plants", plants.length],
          [
            "Scans logged",
            (data?.scans ?? []).filter((s) => !plant || s.plant_id === plant).length,
          ],
          ["Overdue tasks", overdue],
          ["Recovered issues", resolved],
        ].map(([l, v]) => (
          <Panel key={l as string} compact>
            <p className="text-xs text-muted-foreground">{l}</p>
            <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{v}</p>
          </Panel>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Task completion">
          <div className="flex justify-center py-4">
            <Ring value={rate} size={136} stroke={6} label="completed" darkTrack />
          </div>
        </Panel>

        <Panel title="Watering & fertilizing trends" className="lg:col-span-2">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={monthly}>
                <XAxis dataKey="m" {...ax} />
                <YAxis allowDecimals={false} {...ax} />
                <Tooltip {...tip} />
                <Bar dataKey="watering" fill="#C6FF00" radius={6} />
                <Bar dataKey="fertilizing" fill="#A8C66C" radius={6} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Health distribution">
          <div className="h-44">
            {plants.length ? (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={healthDist}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={46}
                    outerRadius={70}
                    stroke="none"
                  >
                    {healthDist.map((d) => (
                      <Cell key={d.key} fill={HEALTH_COLORS[d.key]} />
                    ))}
                  </Pie>
                  <Tooltip {...tip} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-muted-foreground">
                No plant records yet.
              </p>
            )}
          </div>
        </Panel>

        <Panel title="Growth measurements (cm)" className="lg:col-span-2">
          {growth.length ? (
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={growth}>
                  <XAxis dataKey="d" {...ax} />
                  <YAxis {...ax} />
                  <Tooltip {...tip} />
                  <Line
                    type="monotone"
                    dataKey="h"
                    stroke="#C6FF00"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-16 text-center text-xs text-muted-foreground">
              No height measurements recorded yet.
            </p>
          )}
        </Panel>

        <Panel title="Scans & plants added" className="lg:col-span-3">
          <div className="h-52">
            <ResponsiveContainer>
              <LineChart data={monthly}>
                <XAxis dataKey="m" {...ax} />
                <YAxis allowDecimals={false} {...ax} />
                <Tooltip {...tip} />
                <Line type="monotone" dataKey="scans" stroke="#F5B841" strokeWidth={2} />
                <Line type="monotone" dataKey="added" stroke="#C6FF00" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}
