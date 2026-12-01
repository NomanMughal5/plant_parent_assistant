import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, ScanLine } from "lucide-react";
import { Pie, PieChart, ResponsiveContainer, Cell, Tooltip } from "recharts";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { collectionQuery } from "@/lib/plant-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  glassSelectClass,
  Heading,
  HealthBadge,
  HEALTH_STYLES,
  meta,
  Panel,
} from "@/components/app/primitives";

export const Route = createFileRoute("/_authenticated/health")({
  head: () => meta("Health Center", "Monitor issues, treatments and recovery."),
  component: Health,
});

const COLORS: Record<string, string> = {
  healthy: "#4ADE80",
  monitoring: "#F5B841",
  attention: "#F26464",
  unassessed: "#929B92",
};

function Health() {
  const { data } = useQuery(collectionQuery);
  const qc = useQueryClient();
  const [n, setN] = useState({ title: "", plant_id: "", treatment: "", recheck_on: "" });
  const plants = data?.plants.filter((p) => !p.archived) ?? [];
  const dist = Object.keys(COLORS).map((k) => ({
    name: HEALTH_STYLES[k]?.label ?? k,
    key: k,
    value: plants.filter((p) => p.health === k).length,
  }));

  const refresh = () => qc.invalidateQueries({ queryKey: ["collection"] });

  async function add() {
    if (!n.title || !n.plant_id) {
      toast.error("Pick a plant and describe the issue");
      return;
    }
    const { error } = await supabase
      .from("health_issues")
      .insert({ ...n, recheck_on: n.recheck_on || null });
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.from("plants").update({ health: "attention" }).eq("id", n.plant_id);
    setN({ title: "", plant_id: "", treatment: "", recheck_on: "" });
    refresh();
    toast.success("Health concern logged");
  }

  async function note(id: string, prev: string | null) {
    const t = prompt("Progress update");
    if (!t) return;
    await supabase
      .from("health_issues")
      .update({ notes: `${prev ? prev + "\n" : ""}${new Date().toLocaleDateString()}: ${t}` })
      .eq("id", id);
    refresh();
  }

  async function resolve(id: string, plantId: string | null) {
    await supabase.from("health_issues").update({ status: "resolved" }).eq("id", id);
    if (plantId) await supabase.from("plants").update({ health: "monitoring" }).eq("id", plantId);
    refresh();
    toast.success("Marked recovered");
  }

  const name = (id: string | null) => plants.find((p) => p.id === id)?.nickname ?? "—";
  const issues = data?.issues ?? [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
      <Heading eyebrow="Botanical diagnostics & recovery" title="Health Center">
        <Button asChild size="sm">
          <Link to="/scanner">
            <ScanLine className="size-3.5" /> New health scan
          </Link>
        </Button>
      </Heading>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Health distribution">
          <div className="h-44">
            {plants.length ? (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={dist}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={72}
                    stroke="none"
                  >
                    {dist.map((d) => (
                      <Cell key={d.key} fill={COLORS[d.key]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "rgba(23,27,24,0.92)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-muted-foreground">
                No plants in collection yet.
              </p>
            )}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {dist.map((d) => (
              <div
                key={d.key}
                className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-1.5"
              >
                <span className="flex items-center gap-2 text-foreground/85">
                  <span className="size-2 rounded-full" style={{ background: COLORS[d.key] }} />
                  {d.name}
                </span>
                <span className="font-semibold tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Recent scans" className="lg:col-span-2">
          {(data?.scans ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No scans yet.{" "}
              <Link to="/scanner" className="text-lime hover:underline">
                Open the scanner
              </Link>
            </p>
          ) : (
            <div className="space-y-2.5">
              {(data?.scans ?? []).slice(0, 5).map((s) => {
                const r = s.result as { common_name: string; summary: string; health: string };
                return (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-white/8 bg-white/5 p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{r.common_name}</p>
                      <HealthBadge health={r.health} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{r.summary}</p>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title="Active treatment plans" className="lg:col-span-2">
          {issues.some((i) => i.status === "active") ? (
            <div className="space-y-3">
              {issues
                .filter((i) => i.status === "active")
                .map((i) => (
                  <div
                    key={i.id}
                    className="rounded-2xl border border-white/8 bg-white/5 p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        {i.title} ·{" "}
                        <span className="text-muted-foreground">{name(i.plant_id)}</span>
                      </p>
                      <span className="rounded-full bg-amber/15 px-2.5 py-0.5 text-[11px] font-medium text-amber">
                        {i.recheck_on ? `Recheck ${i.recheck_on}` : "No recheck date"}
                      </span>
                    </div>
                    {i.treatment && (
                      <p className="mt-1.5 text-xs text-foreground/85">Treatment: {i.treatment}</p>
                    )}
                    {i.notes && (
                      <p className="mt-2 whitespace-pre-line text-xs text-muted-foreground">
                        {i.notes}
                      </p>
                    )}
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="glass" onClick={() => note(i.id, i.notes)}>
                        Add progress
                      </Button>
                      <Button size="sm" onClick={() => resolve(i.id, i.plant_id)}>
                        Mark recovered
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No active health concerns.</p>
          )}
        </Panel>

        <Panel title="Log a concern">
          <div className="space-y-2.5">
            <select
              className={`${glassSelectClass} w-full`}
              value={n.plant_id}
              onChange={(e) => setN({ ...n, plant_id: e.target.value })}
            >
              <option value="">Choose plant</option>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname}
                </option>
              ))}
            </select>
            <Input
              placeholder="Symptom, e.g. yellowing lower leaves"
              value={n.title}
              onChange={(e) => setN({ ...n, title: e.target.value })}
            />
            <Input
              placeholder="Treatment plan"
              value={n.treatment}
              onChange={(e) => setN({ ...n, treatment: e.target.value })}
            />
            <Input
              type="date"
              value={n.recheck_on}
              onChange={(e) => setN({ ...n, recheck_on: e.target.value })}
              aria-label="Recheck date"
            />
            <Button className="w-full" onClick={add}>
              <Plus /> Add record
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
