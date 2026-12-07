import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CloudSun,
  Droplets,
  Leaf,
  Plus,
  ScanLine,
  Sparkles,
  Sun,
  TrendingUp,
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { toast } from "sonner";
import heroGreenhousePng from "@/assets/hero-greenhouse.png";
import meadowGrassJpg from "@/assets/meadow-grass.jpg";
import { collectionQuery, completeTask, today, type Task } from "@/lib/plant-data";
import {
  buildDemoEntries,
  buildDemoPlants,
  buildDemoScans,
  buildDemoTasks,
} from "@/lib/demo-data";
import { fetchWeather, weatherTip, type Weather } from "@/lib/weather";
import { taskStatus, displayTemperature, displayHeight } from "@/lib/care";
import { Button } from "@/components/ui/button";
import { Empty, HealthBadge, meta, Panel, PlantCard, Ring } from "@/components/app/primitives";
import { PlantForm } from "@/components/app/plant-form";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => meta("Dashboard", "Your personal plant universe at a glance."),
  component: Dashboard,
});

const FILTERS = ["All Plants", "Indoor", "Outdoor", "Flowering", "Healthy", "Needs Attention", "Recently Added"];

type HotspotId = "canopy" | "moisture" | "lighting" | "climate";

function Dashboard() {
  const { data, isLoading } = useQuery(collectionQuery);
  const qc = useQueryClient();
  const [filter, setFilter] = useState("All Plants");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, glow: 50 });
  const [growLight, setGrowLight] = useState(true);
  const [hoverSpot, setHoverSpot] = useState<HotspotId | null>(null);
  const [pinnedSpot, setPinnedSpot] = useState<HotspotId | null>(null);
  const [showDemo, setShowDemo] = useState(true);
  const [dismissedDemoTasks, setDismissedDemoTasks] = useState<string[]>([]);
  const closeSpotTimer = useRef<number | null>(null);
  const rail = useRef<HTMLDivElement>(null);

  const realPlants = (data?.plants ?? []).filter((p) => !p.archived);
  const realTasks = useMemo(() => data?.tasks ?? [], [data?.tasks]);
  const realEntries = data?.entries ?? [];
  const realScans = data?.scans ?? [];

  const demoPlants = useMemo(() => buildDemoPlants(), []);
  const demoTasks = useMemo(() => buildDemoTasks(), []);
  const demoScans = useMemo(() => buildDemoScans(), []);
  const demoEntries = useMemo(() => buildDemoEntries(), []);

  const plants = showDemo
    ? [
        ...realPlants,
        ...demoPlants.filter(
          (dp) => !realPlants.some((rp) => rp.common_name?.toLowerCase() === dp.common_name?.toLowerCase()),
        ),
      ]
    : realPlants;
  const tasks = useMemo(
    () =>
      (showDemo ? [...realTasks, ...demoTasks] : realTasks).filter((t) => !dismissedDemoTasks.includes(t.id)),
    [showDemo, realTasks, demoTasks, dismissedDemoTasks],
  );
  const entries = showDemo && realEntries.length === 0 ? demoEntries : realEntries;
  const scans = showDemo && realScans.length === 0 ? demoScans : realScans;
  const effectiveWeather: Weather | null =
    weather ?? (showDemo ? { temp: 24, humidity: 62, code: 1, label: "Mostly Clear" } : null);
  const openIssues = (data?.issues ?? []).filter((i) => i.status !== "resolved");
  const plantById = useMemo(() => new Map(plants.map((p) => [p.id, p])), [plants]);

  function openHoverSpot(id: HotspotId) {
    if (closeSpotTimer.current) {
      window.clearTimeout(closeSpotTimer.current);
      closeSpotTimer.current = null;
    }
    setHoverSpot(id);
  }

  function scheduleCloseHoverSpot() {
    if (closeSpotTimer.current) window.clearTimeout(closeSpotTimer.current);
    closeSpotTimer.current = window.setTimeout(() => {
      setHoverSpot(null);
      closeSpotTimer.current = null;
    }, 160);
  }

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
  const wateredTodayCount = plants.filter((p) => p.last_watered === today()).length;

  const count = (h: string) => plants.filter((p) => p.health === h).length;
  const plantRate = (plantId: string) => {
    const pt = tasks.filter((t) => t.plant_id === plantId);
    if (!pt.length) return undefined;
    return Math.round((pt.filter((t) => t.completed_at).length / pt.length) * 100);
  };

  async function done(t: Task) {
    if (t.id.startsWith("demo-")) {
      setDismissedDemoTasks((prev) => [...prev, t.id]);
      toast.success("Sample task marked complete");
      return;
    }
    try {
      await completeTask(t);
      await qc.invalidateQueries({ queryKey: ["collection"] });
      toast.success("Logged to plant history");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  function handleStageMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 10).toFixed(2)),
      ry: Number((nx * 14).toFixed(2)),
      glow: Math.round((nx + 0.5) * 100),
    });
  }

  const latestScan = scans[0];
  const scanObj =
    latestScan &&
    typeof latestScan.result === "object" &&
    latestScan.result !== null &&
    !Array.isArray(latestScan.result)
      ? (latestScan.result as Record<string, unknown>)
      : null;
  const latestScanSummary =
    (typeof scanObj?.["common_name"] === "string" && scanObj["common_name"]) ||
    (typeof scanObj?.["commonName"] === "string" && scanObj["commonName"]) ||
    (typeof scanObj?.["scientific_name"] === "string" && scanObj["scientific_name"]) ||
    (typeof scanObj?.["summary"] === "string" && scanObj["summary"]) ||
    null;

  const hotspots: Array<{
    id: HotspotId;
    label: string;
    pos: string;
    icon: typeof Leaf;
    metric: string;
    detail: string;
    ctaLabel: string;
    to: "/plants" | "/tasks" | "/scanner" | "/settings";
    rows: Array<{ title: string; sub: string; badge?: string; tone?: "lime" | "rose" | "neutral" }>;
  }> = [
    {
      id: "canopy",
      label: "Canopy & Foliage",
      pos: "left-[41%] top-[28%]",
      icon: Leaf,
      metric: `${plants.length} plant${plants.length === 1 ? "" : "s"}`,
      detail: `${count("healthy")} healthy · ${count("attention")} need attention · ${openIssues.length} open issues`,
      ctaLabel: "View collection",
      to: "/plants",
      rows: plants.length
        ? plants.slice(0, 3).map((p) => ({
            title: p.nickname || p.common_name || "Unnamed plant",
            sub: `${p.common_name ?? "Species"} · ${p.location || p.environment}`,
            badge: p.health === "healthy" ? "Healthy" : p.health === "attention" ? "Attention" : "Unassessed",
            tone: p.health === "healthy" ? "lime" : p.health === "attention" ? "rose" : "neutral",
          }))
        : [{ title: "No plants tracked yet", sub: "Add your first plant to inspect canopy telemetry" }],
    },
    {
      id: "moisture",
      label: "Soil & Hydration",
      pos: "left-[35%] bottom-[22%]",
      icon: Droplets,
      metric: `${wateredTodayCount} watered today`,
      detail: `${todays.length} due now · ${pending.length} total scheduled`,
      ctaLabel: "Open care queue",
      to: "/tasks",
      rows: pending.length
        ? pending.slice(0, 3).map((t) => {
            const owner = t.plant_id ? plantById.get(t.plant_id) : undefined;
            const st = taskStatus(t.due_date, false);
            return {
              title: owner ? `${owner.nickname}: ${t.title}` : t.title,
              sub: `Due ${t.due_date}`,
              badge: st === "overdue" ? "Overdue" : st === "today" ? "Due today" : "Upcoming",
              tone: st === "overdue" ? "rose" : st === "today" ? "lime" : "neutral",
            };
          })
        : [{ title: "Hydration queue clear", sub: "All scheduled watering and soil checks are up to date" }],
    },
    {
      id: "lighting",
      label: "Grow Lighting",
      pos: "right-[27%] top-[22%]",
      icon: Sun,
      metric: growLight ? "Grow LED On" : "Grow LED Dimmed",
      detail: `${indoorCount} indoor · ${outdoorCount} outdoor · ${entries.length} growth logs`,
      ctaLabel: "Open AI scanner",
      to: "/scanner",
      rows: plants.length
        ? plants.slice(0, 3).map((p) => ({
            title: p.nickname || p.common_name || "Tracked plant",
            sub: p.sunlight ? `Light: ${p.sunlight}` : `Zone: ${p.location || p.environment}`,
            badge: p.environment === "indoor" ? "Indoor" : "Outdoor",
            tone: p.environment === "indoor" ? "neutral" : "lime",
          }))
        : [{ title: "Tap greenhouse glass", sub: "Toggle grow-spectrum illumination on or off" }],
    },
    {
      id: "climate",
      label: "Microclimate & Scans",
      pos: "right-[19%] bottom-[27%]",
      icon: CloudSun,
      metric: effectiveWeather
        ? `${displayTemperature(effectiveWeather.temp, data?.settings?.temp_unit ?? "C")} · ${effectiveWeather.humidity}% RH`
        : `${scans.length} AI scan${scans.length === 1 ? "" : "s"}`,
      detail: effectiveWeather ? `${effectiveWeather.label} microclimate telemetry` : "Set local city in Settings for live weather",
      ctaLabel: effectiveWeather ? "Climate settings" : "Configure city",
      to: "/settings",
      rows: [
        ...(effectiveWeather
          ? [
              {
                title: `${data?.settings?.city ?? "Greenhouse Ambient"} · ${effectiveWeather.label}`,
                sub: weatherTip(effectiveWeather),
                badge: `${effectiveWeather.humidity}% RH`,
                tone: "lime" as const,
              },
            ]
          : [
              {
                title: "Local weather unset",
                sub: "Add your city in Settings to calibrate watering around humidity",
                badge: "Setup",
                tone: "neutral" as const,
              },
            ]),
        latestScan
          ? {
              title: latestScanSummary ? `Latest scan: ${latestScanSummary}` : `Latest ${latestScan.mode} scan`,
              sub: `Recorded ${latestScan.created_at.slice(0, 10)} · ${scans.length} total scans`,
              badge: latestScan.mode,
              tone: "lime" as const,
            }
          : {
              title: "No visual scans yet",
              sub: "Use Scanner to diagnose leaves or identify species",
              badge: "AI Ready",
              tone: "neutral" as const,
            },
      ],
    },
  ];

  const activeSpot = hoverSpot ?? pinnedSpot;
  const activeSpotData = hotspots.find((h) => h.id === activeSpot);

  return (
    <div>
      {/* HERO SECTION: Spacious atmospheric botanical stage with interactive WebGL 3D Greenhouse */}
      <section
        className="relative mx-2 -mt-16 overflow-hidden rounded-b-[28px] border-b border-white/10 pt-24 text-foreground md:mx-5 md:rounded-b-[36px]"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 52% 46%, rgba(74, 96, 72, 0.44) 0%, rgba(28, 36, 29, 0.88) 58%, #0E130F 100%)",
        }}
      >
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 pb-8 md:px-8">
          <div className="grid items-stretch gap-3.5 lg:grid-cols-[345px_minmax(0,1fr)_285px] xl:grid-cols-[390px_minmax(0,1fr)_305px]">
            {/* ROW 1, COL 1: Hero Text anchored at top in 2 larger lines + Collection Overview below */}
            <div className="flex flex-col justify-between gap-6">
              <div>
                <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground/95">
                  <Sparkles className="size-3.5 text-lime" />
                  AI-POWERED PLANT CARE
                </span>
                <h1 className="mt-4 font-display text-[2.6rem] font-semibold leading-[1.02] tracking-tight text-foreground sm:text-[2.95rem] xl:text-[3.3rem]">
                  <span className="block whitespace-nowrap">Your Personal</span>
                  <span className="block whitespace-nowrap">
                    Plant Univer<span className="text-lime">se</span>
                  </span>
                </h1>
                <p className="mt-3 text-sm font-medium tracking-wide text-white/70">
                  Track · Care · Grow Smarter
                </p>
              </div>

              {/* Collection Overview */}
              <div className="glass-hero rounded-[22px] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white/95">Collection Overview</h3>
                  <Link
                    to="/plants"
                    aria-label="Open plants"
                    className="flex size-6 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-lime hover:text-lime-foreground"
                  >
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {[
                    ["Total", plants.length, "text-foreground bg-white/6"],
                    ["Healthy", count("healthy"), "text-emerald bg-emerald/10"],
                    ["Attention", count("attention"), "text-rose bg-rose/10"],
                    ["Pending", count("unassessed"), "text-white/80 bg-white/6"],
                  ].map(([label, val, style]) => (
                    <div key={label as string} className={`rounded-2xl px-2 py-2 ${style}`}>
                      <p className="font-display text-xl font-semibold tabular-nums">{val}</p>
                      <p className="truncate text-[10px] text-white/65">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex h-7 overflow-hidden rounded-full border border-white/10 bg-ink/90 text-[10px] font-medium">
                  <span
                    className="flex items-center bg-ink px-3 text-white/90 transition-all duration-500"
                    style={{ width: `${Math.max(24, Math.min(76, indoorPct))}%` }}
                  >
                    Indoor {indoorCount}
                  </span>
                  <span className="flex flex-1 items-center justify-end bg-lime px-3 font-semibold text-lime-foreground">
                    Outdoor {outdoorCount}
                  </span>
                </div>
              </div>
            </div>

            {/* ROW 1, COL 2: Larger Interactive 3D Greenhouse House Image */}
            <div
              onMouseMove={handleStageMove}
              onMouseLeave={() => {
                setTilt({ rx: 0, ry: 0, glow: 50 });
                scheduleCloseHoverSpot();
              }}
              className="relative flex min-h-[420px] flex-col items-center justify-center lg:min-h-[520px]"
              style={{ perspective: "1200px" }}
            >
              {/* Warm interactive LED base ambient glow */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-10 h-28 w-[86%] rounded-full blur-3xl transition-opacity duration-500 ${
                  growLight ? "opacity-85" : "opacity-20"
                }`}
                style={{
                  background: `radial-gradient(circle at ${tilt.glow}% 50%, rgba(198,255,0,0.36), rgba(255,214,130,0.34), transparent 72%)`,
                }}
              />

              {/* Tilting 3D Greenhouse PNG */}
              <div
                onClick={() => setGrowLight((v) => !v)}
                title="Move cursor to tilt · Hover 4 nodes for plant telemetry · Click greenhouse to toggle grow light"
                className="relative w-full max-w-[820px] cursor-pointer select-none transition-transform duration-300 ease-out xl:max-w-[880px]"
                style={{
                  transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transformStyle: "preserve-3d",
                }}
              >
                <img
                  src={heroGreenhousePng}
                  alt="Interactive 3D glass botanical greenhouse"
                  className={`animate-float-slow mx-auto h-auto w-full scale-[1.04] object-contain transition-[filter] duration-500 ${
                    growLight
                      ? "drop-shadow-[0_26px_42px_rgba(0,0,0,0.68)] brightness-105"
                      : "drop-shadow-[0_18px_24px_rgba(0,0,0,0.55)] brightness-90"
                  }`}
                />

                {/* Interactive Botanical Hotspots (hover OR click) */}
                {hotspots.map((spot) => {
                  const isActive = activeSpot === spot.id;
                  return (
                    <div key={spot.id} className={`absolute ${spot.pos} z-20 -translate-x-1/2 -translate-y-1/2`}>
                      <button
                        type="button"
                        onMouseEnter={() => openHoverSpot(spot.id)}
                        onMouseLeave={scheduleCloseHoverSpot}
                        onFocus={() => openHoverSpot(spot.id)}
                        onBlur={scheduleCloseHoverSpot}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedSpot((prev) => (prev === spot.id ? null : spot.id));
                          openHoverSpot(spot.id);
                        }}
                        aria-label={`${spot.label}: ${spot.metric}`}
                        className={`group relative flex size-7 items-center justify-center rounded-full border transition-all duration-200 ${
                          isActive
                            ? "scale-125 border-lime bg-lime text-lime-foreground shadow-lime"
                            : "border-white/55 bg-ink/80 text-lime backdrop-blur-md hover:scale-115 hover:border-lime"
                        }`}
                      >
                        {!isActive && (
                          <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-lime/30 opacity-60" />
                        )}
                        <span className="size-2.5 rounded-full bg-current" />
                      </button>

                      <span
                        className={`pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium backdrop-blur-md transition-opacity duration-200 ${
                          isActive
                            ? "border-lime/50 bg-ink/90 text-lime opacity-100"
                            : "border-white/10 bg-ink/65 text-white/75 opacity-80"
                        }`}
                      >
                        {spot.label.split(" ")[0]}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Hover / Click Plant Telemetry Card */}
              {activeSpotData && (
                <div
                  onMouseEnter={() => openHoverSpot(activeSpotData.id)}
                  onMouseLeave={scheduleCloseHoverSpot}
                  className="glass-elevated animate-fade-up absolute bottom-2 left-1/2 z-30 w-[min(94%,400px)] -translate-x-1/2 rounded-[22px] p-3.5 text-xs shadow-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-lime/15 text-lime">
                        <activeSpotData.icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-foreground">{activeSpotData.label}</p>
                          <span className="rounded-full bg-lime/15 px-2 py-0.5 text-[10px] font-semibold text-lime tabular-nums">
                            {activeSpotData.metric}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-white/65">{activeSpotData.detail}</p>
                      </div>
                    </div>
                    <Link
                      to={activeSpotData.to}
                      aria-label={activeSpotData.ctaLabel}
                      className="shrink-0 rounded-full bg-white/10 p-1.5 text-white transition-colors hover:bg-lime hover:text-lime-foreground"
                    >
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  </div>

                  {/* Plant-specific live results */}
                  <div className="mt-2.5 space-y-1.5 border-t border-white/10 pt-2.5">
                    {activeSpotData.rows.map((row, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-medium text-foreground">{row.title}</p>
                          <p className="truncate text-[10px] text-white/60">{row.sub}</p>
                        </div>
                        {row.badge && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                              row.tone === "lime"
                                ? "bg-lime/15 text-lime"
                                : row.tone === "rose"
                                  ? "bg-rose/15 text-rose"
                                  : "bg-white/10 text-white/75"
                            }`}
                          >
                            {row.badge}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Subtle Interaction Hint */}
              {!activeSpotData && (
                <div className="glass-pill pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1 text-[10px] text-white/70">
                  Hover to tilt · Hover or click the 4 glowing nodes · Tap greenhouse for grow light
                </div>
              )}
            </div>

            {/* ROW 1, COL 3: Care Index (spacious Ring) + Conditions */}
            <div className="flex flex-col justify-end gap-3.5">
              <div className="glass-hero rounded-[22px] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white/95">Care Index</h3>
                  <Link
                    to="/tasks"
                    aria-label="Open tasks"
                    className="flex size-6 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-lime hover:text-lime-foreground"
                  >
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </div>
                <div className="mt-3 flex items-center gap-4">
                  <Ring value={rate} label="Care Score" size={92} stroke={5.5} darkTrack />
                  <div className="space-y-1.5 text-xs tabular-nums">
                    <p className="flex items-center gap-2 text-foreground">
                      <span className="size-1.5 rounded-full bg-lime" />
                      <span className="font-semibold">{completedCount}</span> completed
                    </p>
                    <p className="flex items-center gap-2 text-white/75">
                      <span className="size-1.5 rounded-full bg-stone" />
                      <span className="font-semibold text-foreground">{pending.length}</span> pending
                    </p>
                    <p className="flex items-center gap-2 text-white/60">
                      <span className="size-1.5 rounded-full bg-botanic" />
                      <span>{done7} done this week</span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="glass-hero relative flex min-h-[245px] flex-1 flex-col justify-between overflow-hidden rounded-[22px] p-5">
                {/* Ambient animated microclimate aura */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 size-36 animate-pulse rounded-full bg-lime/12 blur-2xl"
                />

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-semibold text-white/95">Conditions</h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2 py-0.5 text-[9px] font-medium text-white/75">
                        <span className="relative flex size-1.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-75" />
                          <span className="relative inline-flex size-1.5 rounded-full bg-lime" />
                        </span>
                        {data?.settings?.city ?? "Live Climate"}
                      </span>
                    </div>
                    <span className="flex size-8 items-center justify-center rounded-xl bg-lime/12 text-lime">
                      <CloudSun className="size-4 animate-float-slow" />
                    </span>
                  </div>

                  {effectiveWeather ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-display text-4xl font-semibold tracking-tight tabular-nums text-foreground">
                          {displayTemperature(effectiveWeather.temp, data?.settings?.temp_unit ?? "C")}
                        </p>
                        <span className="rounded-full bg-white/8 px-2.5 py-0.5 text-[10px] font-medium text-white/85">
                          {effectiveWeather.label}
                        </span>
                      </div>

                      {/* Humidity gauge bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-white/65">Relative Humidity</span>
                          <span className="font-semibold text-lime tabular-nums">{effectiveWeather.humidity}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-botanic to-lime transition-all duration-700"
                            style={{ width: `${Math.min(100, Math.max(12, effectiveWeather.humidity))}%` }}
                          />
                        </div>
                      </div>

                      {/* Micro-climate stat pills */}
                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                        <div className="rounded-xl bg-white/6 px-2.5 py-1.5">
                          <p className="text-white/55">Air Profile</p>
                          <p className="mt-0.5 font-semibold text-foreground">
                            {effectiveWeather.humidity >= 55 ? "Tropical Ideal" : "Light Mist Helpful"}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white/6 px-2.5 py-1.5">
                          <p className="text-white/55">Evaporation</p>
                          <p className="mt-0.5 font-semibold text-foreground">
                            {effectiveWeather.temp >= 25 ? "Moderate-Fast" : "Steady"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-xs leading-relaxed text-white/70">
                      Set your city in{" "}
                      <Link to="/settings" className="font-semibold text-lime hover:underline">
                        Settings
                      </Link>{" "}
                      for live local weather care tips.
                    </p>
                  )}
                </div>

                {effectiveWeather && (
                  <p className="mt-3 border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-white/75">
                    {weatherTip(effectiveWeather)}
                  </p>
                )}
              </div>
            </div>

            {/* ROW 2, COL 1: Care Activity aligned horizontally with Upcoming Care */}
            <div className="glass-hero flex h-full flex-col justify-between rounded-[22px] p-4">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-white/95">Care Activity</h3>
                  <p className="text-[10px] text-white/60">Last 7 days</p>
                </div>
                <span className="rounded-full bg-lime/15 px-2.5 py-0.5 text-[11px] font-semibold text-lime tabular-nums">
                  {done7} done
                </span>
              </div>
              <div className="h-28">
                <ResponsiveContainer>
                  <AreaChart data={week}>
                    <defs>
                      <linearGradient id="careArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#C6FF00" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#C6FF00" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="day"
                      tick={{ fill: "rgba(245,247,242,0.7)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "rgba(23,27,24,0.92)",
                        border: "1px solid rgba(255,255,255,0.12)",
                        borderRadius: 12,
                        fontSize: 11,
                      }}
                    />
                    <Area type="monotone" dataKey="done" stroke="#C6FF00" fill="url(#careArea)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* ROW 2, COL 2-3: Upcoming Care aligned on exact same row as Care Activity */}
            <div className="glass-hero flex h-full flex-col justify-between rounded-[22px] p-4 lg:col-span-2">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white/95">Upcoming Care</h3>
                <Link to="/tasks" className="inline-flex items-center gap-1 text-[11px] font-medium text-lime hover:underline">
                  Schedule <ArrowUpRight className="size-3" />
                </Link>
              </div>
              {upcoming.length === 0 ? (
                <p className="text-xs text-white/65">No care tasks scheduled yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {upcoming.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white/6 px-3.5 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`size-1.5 shrink-0 rounded-full ${
                            t.priority === "high" ? "bg-rose" : t.priority === "low" ? "bg-stone" : "bg-lime"
                          }`}
                        />
                        <span className="truncate font-semibold text-foreground">
                          {plants.find((p) => p.id === t.plant_id)?.nickname ?? "General"}
                        </span>
                        <span className="truncate text-white/65">· {t.title}</span>
                      </div>
                      <span className="shrink-0 text-[11px] text-white/70 tabular-nums">{t.due_date.slice(5)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* LOWER DASHBOARD SECTION: Deep Charcoal / Black Glassmorphism Bento */}
      <section className="mx-auto max-w-[1440px] px-4 py-6 md:px-8">
        <div className="mb-4 flex flex-wrap items-center gap-2">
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
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className={`glass-pill cursor-pointer whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                showDemo ? "border-lime/45 text-lime" : "text-white/65 hover:text-white"
              }`}
              title="Toggle botanical sample data preview"
            >
              Demo data: {showDemo ? "On" : "Off"}
            </button>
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

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="glass-card-dark h-72 animate-pulse rounded-[22px]" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <Panel>
            <Empty title={plants.length ? "No plants match this filter" : "Your collection starts here"}>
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

        <div className="mt-4 grid gap-3.5 md:grid-cols-2 xl:grid-cols-4">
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
                  <div key={t.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{t.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {plants.find((p) => p.id === t.plant_id)?.nickname ?? "General"} ·{" "}
                        <span className={t.due_date < today() ? "text-rose" : "text-lime"}>
                          {t.due_date < today() ? "Overdue" : "Today"}
                        </span>
                      </p>
                    </div>
                    <Button size="icon" className="size-7 shrink-0" aria-label="Complete" onClick={() => done(t)}>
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
            {plants.filter((p) => p.health === "attention" || p.health === "monitoring").length === 0 ? (
              <p className="text-xs text-muted-foreground">No plants flagged for attention.</p>
            ) : (
              <div className="space-y-2">
                {plants
                  .filter((p) => p.health === "attention" || p.health === "monitoring")
                  .slice(0, 5)
                  .map((p) =>
                    p.id.startsWith("demo-") ? (
                      <Link
                        key={p.id}
                        to="/health"
                        className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2 text-xs transition-colors hover:bg-white/10"
                      >
                        <span className="truncate font-medium">{p.nickname}</span>
                        <HealthBadge health={p.health} />
                      </Link>
                    ) : (
                      <Link
                        key={p.id}
                        to="/plants/$id"
                        params={{ id: p.id }}
                        className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2 text-xs transition-colors hover:bg-white/10"
                      >
                        <span className="truncate font-medium">{p.nickname}</span>
                        <HealthBadge health={p.health} />
                      </Link>
                    ),
                  )}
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
            {scans.length === 0 ? (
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
                {scans.slice(0, 4).map((s) => {
                  const r = s.result as { common_name?: string; summary?: string; health?: string };
                  return (
                    <div key={s.id} className="rounded-2xl bg-white/5 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-medium">{r.common_name ?? "Scan"}</p>
                        {r.health && <HealthBadge health={r.health} />}
                      </div>
                      {r.summary && <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">{r.summary}</p>}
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
                    <div key={g.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {plants.find((p) => p.id === g.plant_id)?.nickname ?? "Plant"}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {[
                            g.height_cm && displayHeight(Number(g.height_cm), data?.settings?.length_unit ?? "cm"),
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

      {/* Low-profile sunlit meadow grass foreground strip (no sky, compact height) */}
      <div className="pointer-events-none relative mx-auto mt-3 w-full overflow-hidden">
        <img
          src={meadowGrassJpg}
          alt=""
          aria-hidden="true"
          className="h-24 w-full object-cover object-bottom opacity-90 sm:h-28 md:h-32"
          style={{
            maskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.88) 46%, #000 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.88) 46%, #000 100%)",
          }}
        />
      </div>
    </div>
  );
}
