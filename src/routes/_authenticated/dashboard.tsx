import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CloudSun,
  Plus,
  ScanLine,
  Sprout,
  TrendingUp,
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { toast } from "sonner";
import heroBranchPng from "@/assets/hero-branch-transparent.png";
import { collectionQuery, completeTask, today, type Task } from "@/lib/plant-data";
import { fetchWeather, weatherTip, type Weather } from "@/lib/weather";
import { taskStatus, displayTemperature, displayHeight } from "@/lib/care";
import { Button } from "@/components/ui/button";
import { Empty, HealthBadge, meta, Panel, PlantCard, Ring } from "@/components/app/primitives";
import { PlantForm } from "@/components/app/plant-form";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => meta("Dashboard", "Your personal plant universe at a glance."),
  component: Dashboard,
});

const FILTERS = [
  "All Plants",
  "Indoor",
  "Outdoor",
  "Flowering",
  "Healthy",
  "Needs Attention",
  "Recently Added",
];

function Dashboard() {
  const { data, isLoading } = useQuery(collectionQuery);
  const qc = useQueryClient();
  const [filter, setFilter] = useState("All Plants");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const rail = useRef<HTMLDivElement>(null);

  const plants = (data?.plants ?? []).filter((p) => !p.archived);
  const tasks = useMemo(() => data?.tasks ?? [], [data?.tasks]);
  const entries = data?.entries ?? [];

  useEffect(() => {
    const s = data?.settings;
    if (s?.latitude && s.longitude) {
      fetchWeather(Number(s.latitude), Number(s.longitude))
        .then(setWeather)
        .catch(() => setWeather(null));
    }
  }, [data?.settings]);

  const shown = plants.filter(
    (p) =>
      filter === "All Plants" ||
      (filter === "Indoor" && p.environment === "indoor") ||
      (filter === "Outdoor" && p.environment === "outdoor") ||
      (filter === "Flowering" && p.flowering) ||
      (filter === "Healthy" && p.health === "healthy") ||
      (filter === "Needs Attention" && p.health === "attention") ||
      (filter === "Recently Added" && Date.now() - new Date(p.created_at).getTime() < 14 * 864e5),
  );

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - 6 + i);
        const iso = d.toISOString().slice(0, 10);
        return {
          day: d.toLocaleDateString(undefined, { weekday: "short" }),
          done: tasks.filter((t) => t.completed_at?.slice(0, 10) === iso).length,
        };
      }),
    [tasks],
  );

  const done7 = week.reduce((a, b) => a + b.done, 0);
  const pending = tasks.filter((t) => !t.completed_at);
  const completedCount = tasks.length - pending.length;
  const rate = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
  const todays = pending.filter((t) => taskStatus(t.due_date, false) !== "upcoming");
  const upcoming = pending.slice(0, 3);
  const indoorCount = plants.filter((p) => p.environment === "indoor").length;
  const outdoorCount = plants.filter((p) => p.environment === "outdoor").length;
  const indoorPct = plants.length ? Math.round((indoorCount / plants.length) * 100) : 50;

  const count = (h: string) => plants.filter((p) => p.health === h).length;
  const plantRate = (plantId: string) => {
    const pt = tasks.filter((t) => t.plant_id === plantId);
    if (!pt.length) return undefined;
    return Math.round((pt.filter((t) => t.completed_at).length / pt.length) * 100);
  };

  async function done(t: Task) {
    try {
      await completeTask(t);
      await qc.invalidateQueries({ queryKey: ["collection"] });
      toast.success("Logged to plant history");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 16, y: ny * 10 });
  }

  return (
    <div>
      {/* HERO SECTION: Gray-green atmospheric stage + central transparent PNG + compact floating glass cards */}
      <section
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setParallax({ x: 0, y: 0 })}
        className="bg-hero relative mx-2 -mt-16 overflow-hidden rounded-b-[28px] pt-24 text-paper-foreground md:mx-5 md:min-h-[640px] md:rounded-b-[36px]"
      >
        {/* Central Transparent Botanical PNG — preserved proportions, floating depth, soft drop shadow */}
        <div
          className="pointer-events-none absolute inset-x-0 top-36 z-[2] flex justify-center transition-transform duration-500 ease-out md:top-20"
          style={{ transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)` }}
        >
          <img
            src={heroBranchPng}
            alt="Moss-covered wooden branch with ferns and white wildflowers"
            className="animate-float-slow h-auto w-[640px] max-w-[115vw] select-none object-contain drop-shadow-[0_30px_38px_rgba(17,20,17,0.34)] md:w-[820px] lg:w-[900px]"
          />
        </div>

        <div className="relative z-10 mx-auto grid max-w-[1440px] gap-6 px-4 pb-8 md:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          {/* Left Hero Column */}
          <div className="flex flex-col justify-between pt-2 lg:min-h-[530px]">
            <div>
              <span className="glass-light inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold tracking-wider text-paper-foreground">
                <Sprout className="size-3 text-ink-3" />
                AI-POWERED PLANT CARE
              </span>
              <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-paper-foreground md:text-5xl xl:text-[3.5rem]">
                YOUR PERSONAL
                <br />
                PLANT UNIVERSE
              </h1>
            </div>

            {/* Compact Care Activity Card */}
            <div className="glass-hero mt-8 max-w-[340px] rounded-[22px] p-4 text-foreground lg:mt-0">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold tracking-tight">Care activity</h3>
                  <p className="text-[10px] text-white/65">Last 7 days</p>
                </div>
                <span className="rounded-full bg-lime/15 px-2.5 py-0.5 text-[11px] font-semibold text-lime tabular-nums">
                  {done7} done
                </span>
              </div>
              <div className="h-24">
                <ResponsiveContainer>
                  <AreaChart data={week}>
                    <defs>
                      <linearGradient id="careArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#C6FF00" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="#C6FF00" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="day"
                      tick={{ fill: "rgba(245,247,242,0.72)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "rgba(23,27,24,0.9)",
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: 12,
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="done"
                      stroke="#C6FF00"
                      fill="url(#careArea)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Right Hero Column: Compact Floating Glass Stats */}
          <div className="grid content-start gap-3 sm:grid-cols-2 lg:ml-auto lg:max-w-[500px] lg:pt-2">
            {/* Collection Overview */}
            <div className="glass-hero rounded-[22px] p-4 text-foreground sm:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-tight text-white/90">
                  Collection overview
                </h3>
                <Link
                  to="/plants"
                  aria-label="Open plants"
                  className="flex size-6 items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-lime hover:text-lime-foreground"
                >
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {[
                  ["Total", plants.length, "text-foreground"],
                  ["Healthy", count("healthy"), "text-emerald"],
                  ["Attention", count("attention"), "text-rose"],
                  ["Unassessed", count("unassessed"), "text-white/75"],
                ].map(([label, val, color]) => (
                  <div key={label as string} className="rounded-2xl bg-white/6 px-2.5 py-2">
                    <p className={`font-display text-2xl font-semibold tabular-nums ${color}`}>
                      {val}
                    </p>
                    <p className="text-[10px] text-white/65">{label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex h-7 overflow-hidden rounded-full border border-white/10 bg-ink/80 text-[10px] font-medium">
                <span
                  className="flex items-center bg-ink/90 px-3 text-white/90 transition-all duration-500"
                  style={{ width: `${Math.max(24, Math.min(76, indoorPct))}%` }}
                >
                  Indoor {indoorCount}
                </span>
                <span className="flex flex-1 items-center justify-end bg-lime px-3 font-semibold text-lime-foreground">
                  Outdoor {outdoorCount}
                </span>
              </div>
            </div>

            {/* Care Index */}
            <div className="glass-hero rounded-[22px] p-4 text-foreground">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-tight text-white/90">Care index</h3>
                <Link to="/tasks" className="text-[10px] text-lime hover:underline">
                  Tasks
                </Link>
              </div>
              <div className="mt-3 flex items-center gap-3.5">
                <Ring value={rate} size={58} stroke={4.5} darkTrack />
                <div className="space-y-1 text-[11px] tabular-nums">
                  <p className="text-foreground">
                    <span className="font-semibold text-lime">{completedCount}</span> completed
                  </p>
                  <p className="text-white/70">
                    <span className="font-semibold text-foreground">{pending.length}</span> pending
                  </p>
                  <p className="text-[10px] text-white/55">{done7} done this week</p>
                </div>
              </div>
            </div>

            {/* Conditions */}
            <div className="glass-hero rounded-[22px] p-4 text-foreground">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-tight text-white/90">Conditions</h3>
                <CloudSun className="size-4 text-lime" />
              </div>
              {weather ? (
                <div className="mt-2">
                  <div className="flex items-baseline gap-2">
                    <p className="font-display text-2xl font-semibold tabular-nums">
                      {displayTemperature(weather.temp, data?.settings?.temp_unit ?? "C")}
                    </p>
                    <span className="text-[11px] text-white/75">
                      {weather.label} · {weather.humidity}%
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-white/70">
                    {weatherTip(weather)}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-[11px] leading-relaxed text-white/70">
                  Set your city in{" "}
                  <Link to="/settings" className="font-medium text-lime hover:underline">
                    Settings
                  </Link>{" "}
                  for live local weather care tips.
                </p>
              )}
            </div>

            {/* Upcoming Care */}
            <div className="glass-hero rounded-[22px] p-4 text-foreground sm:col-span-2">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-tight text-white/90">
                  Upcoming care
                </h3>
                <Link to="/tasks" className="text-[10px] font-medium text-lime hover:underline">
                  Schedule
                </Link>
              </div>
              {upcoming.length === 0 ? (
                <p className="text-xs text-white/65">No care tasks scheduled.</p>
              ) : (
                <div className="space-y-1.5">
                  {upcoming.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`size-1.5 shrink-0 rounded-full ${
                            t.priority === "high"
                              ? "bg-rose"
                              : t.priority === "low"
                                ? "bg-stone"
                                : "bg-lime"
                          }`}
                        />
                        <span className="truncate font-medium">
                          {plants.find((p) => p.id === t.plant_id)?.nickname ?? "General"}
                        </span>
                        <span className="truncate text-white/65">· {t.title}</span>
                      </div>
                      <span className="shrink-0 text-[10px] text-white/70 tabular-nums">
                        {t.due_date.slice(5)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* LOWER DASHBOARD SECTION: Deep Charcoal / Black Glassmorphism Bento */}
      <section className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
        {/* Filter Pills + Carousel Controls */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto pb-1">
            {FILTERS.map((x) => (
              <button
                key={x}
                onClick={() => setFilter(x)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  filter === x
                    ? "bg-lime text-lime-foreground shadow-lime"
                    : "glass-pill text-foreground/75 hover:bg-white/12 hover:text-foreground"
                }`}
              >
                {x}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {String(shown.length).padStart(2, "0")} / {String(plants.length).padStart(2, "0")}
            </span>
            <Button
              variant="glass"
              size="icon"
              className="size-8"
              aria-label="Scroll left"
              onClick={() => rail.current?.scrollBy({ left: -320, behavior: "smooth" })}
            >
              <ArrowLeft className="size-3.5" />
            </Button>
            <Button
              variant="glass"
              size="icon"
              className="size-8"
              aria-label="Scroll right"
              onClick={() => rail.current?.scrollBy({ left: 320, behavior: "smooth" })}
            >
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Plant Collection Horizontal Carousel */}
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="glass-card-dark h-72 animate-pulse rounded-[22px]" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <Panel>
            <Empty
              title={plants.length ? "No plants match this filter" : "Your collection starts here"}
            >
              {plants.length
                ? "Try selecting a different filter above."
                : "Add your first plant to unlock care schedules, scans, and growth insights."}
              <div className="mt-4">
                <PlantForm
                  locations={data?.settings?.locations ?? []}
                  trigger={
                    <Button size="sm">
                      <Plus /> Add plant
                    </Button>
                  }
                />
              </div>
            </Empty>
          </Panel>
        ) : (
          <div ref={rail} className="no-scrollbar flex snap-x gap-4 overflow-x-auto pb-2">
            {shown.map((p) => (
              <div key={p.id} className="w-[272px] shrink-0 snap-start">
                <PlantCard plant={p} careRate={plantRate(p.id)} />
              </div>
            ))}
          </div>
        )}

        {/* Asymmetric Bento Grid: Today's Care, Attention, Recent Scans, Growth Updates */}
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Panel
            compact
            title="Today's care tasks"
            action={
              <Link to="/tasks" className="text-[11px] font-medium text-lime hover:underline">
                All tasks
              </Link>
            }
          >
            {todays.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing due today.</p>
            ) : (
              <div className="space-y-2">
                {todays.slice(0, 5).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{t.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {plants.find((p) => p.id === t.plant_id)?.nickname ?? "General"} ·{" "}
                        <span className={t.due_date < today() ? "text-rose" : "text-lime"}>
                          {t.due_date < today() ? "Overdue" : "Today"}
                        </span>
                      </p>
                    </div>
                    <Button
                      size="icon"
                      className="size-7 shrink-0"
                      aria-label="Complete"
                      onClick={() => done(t)}
                    >
                      <Check className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel
            compact
            title="Requiring attention"
            action={
              <Link to="/health" className="text-[11px] font-medium text-lime hover:underline">
                Health center
              </Link>
            }
          >
            {plants.filter((p) => p.health === "attention" || p.health === "monitoring").length ===
            0 ? (
              <p className="text-xs text-muted-foreground">No plants flagged for attention.</p>
            ) : (
              <div className="space-y-2">
                {plants
                  .filter((p) => p.health === "attention" || p.health === "monitoring")
                  .slice(0, 5)
                  .map((p) => (
                    <Link
                      key={p.id}
                      to="/plants/$id"
                      params={{ id: p.id }}
                      className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2 text-xs transition-colors hover:bg-white/10"
                    >
                      <span className="truncate font-medium">{p.nickname}</span>
                      <HealthBadge health={p.health} />
                    </Link>
                  ))}
              </div>
            )}
          </Panel>

          <Panel
            compact
            title="Recent plant scans"
            action={
              <Link to="/scanner" className="text-[11px] font-medium text-lime hover:underline">
                Scan
              </Link>
            }
          >
            {(data?.scans ?? []).length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">No botanical scans recorded yet.</p>
                <Button asChild variant="glass" size="sm">
                  <Link to="/scanner">
                    <ScanLine className="size-3.5" /> Open scanner
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {data?.scans.slice(0, 4).map((s) => {
                  const r = s.result as { common_name?: string; summary?: string; health?: string };
                  return (
                    <div key={s.id} className="rounded-2xl bg-white/5 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-medium">{r.common_name ?? "Scan"}</p>
                        {r.health && <HealthBadge health={r.health} />}
                      </div>
                      {r.summary && (
                        <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">
                          {r.summary}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel
            compact
            title="Growth updates"
            action={
              <Link to="/journal" className="text-[11px] font-medium text-lime hover:underline">
                Journal
              </Link>
            }
          >
            {entries.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">No growth measurements logged yet.</p>
                <Button asChild variant="glass" size="sm">
                  <Link to="/journal">
                    <TrendingUp className="size-3.5" /> Add growth log
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {entries
                  .slice(-4)
                  .reverse()
                  .map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {plants.find((p) => p.id === g.plant_id)?.nickname ?? "Plant"}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {[
                            g.height_cm &&
                              displayHeight(
                                Number(g.height_cm),
                                data?.settings?.length_unit ?? "cm",
                              ),
                            g.leaf_count && `${g.leaf_count} leaves`,
                            g.note,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Progress entry"}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                        {g.recorded_on.slice(5)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </Panel>
        </div>
      </section>
    </div>
  );
}
