import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Camera,
  Droplets,
  Pencil,
  Ruler,
  ScanLine,
  Sparkles,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import meadowGrassJpg from "@/assets/meadow-grass.jpg";
import { collectionQuery, logActivity, uploadPhoto } from "@/lib/plant-data";
import { findSpecies } from "@/lib/species";
import { fileToDataUrl } from "@/lib/image";
import { displayHeight } from "@/lib/care";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HealthBadge, meta, Photo } from "@/components/app/primitives";
import { PlantForm } from "@/components/app/plant-form";

export const Route = createFileRoute("/_authenticated/plants/$id")({
  head: () => meta("Plant profile", "Botanical analysis, care and growth history."),
  component: PlantPage,
});

function PlantPage() {
  const { id } = Route.useParams();
  const { data } = useQuery(collectionQuery);
  const qc = useQueryClient();
  const plant = data?.plants.find((p) => p.id === id);
  const growth = (data?.entries ?? []).filter((g) => g.plant_id === id);
  const photos = [plant?.photo_url, ...growth.map((g) => g.photo_url)].filter(Boolean) as string[];
  const [active, setActive] = useState(0);
  const [period, setPeriod] = useState<"week" | "month" | "year">("month");

  if (!data) {
    return (
      <div className="mx-auto mt-10 max-w-6xl px-4">
        <div className="glass h-96 animate-pulse rounded-[28px]" />
      </div>
    );
  }
  if (!plant) {
    return (
      <div className="p-12 text-center">
        Plant not found.{" "}
        <Link to="/plants" className="text-lime hover:underline">
          Back to plants
        </Link>
      </div>
    );
  }

  const sp = findSpecies(plant.scientific_name) ?? findSpecies(plant.common_name);
  const scan = data.scans.find((s) => s.plant_id === id);
  const sr = scan?.result as
    | undefined
    | {
        summary: string;
        observations: string[];
        possible_causes: string[];
        actions: string[];
        confidence: number | null;
      };
  const acts = data.activities.filter((a) => a.plant_id === id);
  const upcoming = data.tasks.filter((t) => t.plant_id === id && !t.completed_at).slice(0, 5);
  const cutoff = Date.now() - { week: 7, month: 31, year: 366 }[period] * 864e5;
  const chart = growth
    .filter((g) => g.height_cm != null && new Date(g.recorded_on).getTime() >= cutoff)
    .map((g) => ({ d: g.recorded_on.slice(5), h: Number(g.height_cm) }));

  const refresh = () => qc.invalidateQueries({ queryKey: ["collection"] });

  async function quick(type: string, note: string) {
    await logActivity(id, type, note);
    if (type === "watering") {
      await supabase
        .from("plants")
        .update({ last_watered: new Date().toISOString().slice(0, 10) })
        .eq("id", id);
    }
    refresh();
    toast.success(note);
  }

  async function growthLog() {
    const h = prompt("Height in cm");
    if (!h) return;
    const { error } = await supabase
      .from("growth_entries")
      .insert({ plant_id: id, height_cm: Number(h) });
    if (error) {
      toast.error(error.message);
      return;
    }
    await logActivity(id, "growth", `Height recorded: ${h} cm`);
    refresh();
  }

  async function addPhoto(file?: File) {
    if (!file) return;
    try {
      const path = await uploadPhoto(await fileToDataUrl(file));
      await supabase
        .from("growth_entries")
        .insert({ plant_id: id, photo_url: path, note: "Progress photo" });
      await logActivity(id, "photo", "Progress photo added");
      refresh();
      toast.success("Progress photo added");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const main = photos[active];

  return (
    <div className="bg-botanical-atmosphere surface-light relative -mt-16 min-h-screen overflow-hidden pt-24">
      {/* Decorative botanical glassmorphic backdrop layers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-20 h-96 w-96 rounded-full bg-botanic/25 blur-3xl" />
        <div className="absolute right-[-8%] top-12 h-[420px] w-[420px] rounded-full bg-lime/18 blur-3xl" />
        <div className="absolute bottom-24 left-1/3 h-80 w-80 rounded-full bg-white/45 blur-3xl" />
      </div>

      <div className="relative mx-auto grid max-w-[1440px] gap-6 px-4 pb-16 md:px-8 lg:grid-cols-[1fr_1.05fr]">
        {/* Left: Botanical Specimen Visualization + Hotspots */}
        <div className="relative flex flex-col items-center">
          <div className="text-center">
            <h1 className="font-display text-4xl font-semibold tracking-tight text-paper-foreground md:text-5xl">
              {plant.common_name ?? plant.nickname}
            </h1>
            <p className="mt-1.5 text-sm italic text-muted-foreground">
              {plant.scientific_name ?? "Species not recorded"} · &ldquo;{plant.nickname}&rdquo;
            </p>
          </div>

          <div className="relative mt-6 flex w-full items-center justify-center gap-4">
            {/* Vertical Photo Rail */}
            <div className="z-10 flex flex-col gap-2.5">
              {photos.slice(0, 5).map((p, i) => (
                <button
                  key={p + i}
                  onClick={() => setActive(i)}
                  className={`glass-light size-14 overflow-hidden rounded-2xl transition-all ${
                    i === active ? "ring-2 ring-ink-3 scale-105" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <Photo src={p} alt="" className="size-full object-cover" />
                </button>
              ))}
              <label className="glass-light flex size-14 cursor-pointer flex-col items-center justify-center rounded-2xl text-[10px] font-medium transition-colors hover:bg-white">
                <Camera className="size-4" />
                Add
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => addPhoto(e.target.files?.[0])}
                />
              </label>
            </div>

            {/* Specimen Viewport with Botanical Scanning Frame */}
            <div className="glass-light relative flex h-[440px] w-full max-w-md items-center justify-center overflow-hidden rounded-[32px] p-4">
              <div className="pointer-events-none absolute inset-10 rounded-full border border-botanic/45" />
              <div className="pointer-events-none absolute inset-10 animate-ring-pulse rounded-full border border-botanic" />
              {main ? (
                <Photo
                  src={main}
                  fallbackSlug={sp?.slug}
                  alt={plant.nickname}
                  className="relative z-[1] h-full w-full rounded-[24px] object-cover"
                />
              ) : (
                <Photo
                  fallbackSlug={sp?.slug}
                  alt={plant.nickname}
                  className="relative z-[1] h-full w-full rounded-[24px] object-cover"
                />
              )}
              <div className="pointer-events-none absolute inset-x-8 z-[2] h-0.5 animate-scan-line bg-lime shadow-lime" />

              {/* Interactive Observation Hotspots */}
              {sr?.observations.slice(0, 2).map((o, i) => (
                <div
                  key={o}
                  className={`glass-light absolute z-10 max-w-44 rounded-2xl px-3 py-2 text-[11px] font-medium shadow-md ${
                    i ? "bottom-5 right-4" : "left-4 top-5"
                  }`}
                >
                  <span className="mr-1.5 inline-block size-1.5 rounded-full bg-lime" />
                  {o}
                </div>
              ))}
            </div>
          </div>

          <div className="glass-light mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium">
            <Sparkles className="size-3.5 text-ink-3" />
            {scan
              ? `Last scanned ${new Date(scan.created_at).toLocaleDateString()}`
              : "Not scanned yet"}
          </div>
        </div>

        {/* Right: Floating Glass Telemetry Cards */}
        <div className="grid content-start gap-3.5 md:grid-cols-[1.25fr_1fr]">
          {/* Plant Health */}
          <section className="glass-light rounded-[24px] p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Plant health</h3>
              <HealthBadge health={plant.health} light />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                [
                  Droplets,
                  "Watering",
                  plant.last_watered ? `Last ${plant.last_watered}` : "Soil check due",
                ],
                [Sun, "Light", plant.sunlight ?? sp?.light ?? "—"],
                [Wind, "Humidity", sp?.humidity ?? "—"],
                [Thermometer, "Temperature", sp?.temperature ?? "—"],
              ].map(([I, l, v]) => {
                const Icon = I as typeof Sun;
                return (
                  <div
                    key={l as string}
                    className="rounded-2xl border border-black/8 bg-white/55 p-3"
                  >
                    <Icon className="mb-1.5 size-4 text-ink-3" />
                    <p className="text-[11px] text-muted-foreground">{l as string}</p>
                    <p className="truncate font-semibold">{v as string}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Fertilizing: {sp?.fertilizing ?? "Not recorded"}
            </p>
          </section>

          {/* Growth Card (Gradient Area Graph Style) */}
          <section
            className="relative overflow-hidden rounded-[24px] border border-white/60 p-5 text-lime-foreground shadow-lime"
            style={{
              background:
                "linear-gradient(155deg, rgba(212, 249, 128, 0.96) 0%, rgba(198, 255, 0, 0.88) 52%, rgba(162, 206, 98, 0.86) 100%)",
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Growth</h3>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as "week" | "month" | "year")}
                className="rounded-full bg-black/10 px-2.5 py-1 text-[11px] font-medium text-[#111411] outline-none"
              >
                <option value="week">Week</option>
                <option value="month">Month</option>
                <option value="year">Year</option>
              </select>
            </div>
            {chart.length ? (
              <>
                <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-[#111411]">
                  {displayHeight(chart.at(-1)?.h ?? 0, data.settings?.length_unit ?? "cm")}
                </p>
                <div className="mt-2 h-32">
                  <ResponsiveContainer>
                    <AreaChart data={chart} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
                      <defs>
                        <linearGradient id="growthGradientFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#14532D" stopOpacity={0.48} />
                          <stop offset="55%" stopColor="#166534" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="#C6FF00" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="growthGradientStroke" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#1E3A1E" />
                          <stop offset="100%" stopColor="#0F2912" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,20,17,0.08)" vertical={false} />
                      <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
                      <XAxis
                        dataKey="d"
                        tick={{ fill: "#111411", fontSize: 10, opacity: 0.7 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "rgba(255, 255, 255, 0.92)",
                          border: "1px solid rgba(17,20,17,0.12)",
                          borderRadius: 14,
                          fontSize: 11,
                          color: "#111411",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="h"
                        stroke="url(#growthGradientStroke)"
                        fill="url(#growthGradientFill)"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "#111411", strokeWidth: 0 }}
                        activeDot={{ r: 5, fill: "#111411", stroke: "#FFFFFF", strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <p className="mt-6 text-xs text-lime-foreground/75">
                No height measurements recorded in this period.
              </p>
            )}
          </section>

          {/* Smart Analysis (Matched Light Frosted Glass Style) */}
          <section className="glass-light rounded-[24px] p-5 text-paper-foreground md:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-paper-foreground">Smart analysis</h3>
              <Button asChild size="sm">
                <Link to="/scanner">
                  <ScanLine className="size-3.5" /> Scan again
                </Link>
              </Button>
            </div>
            {sr ? (
              <div className="mt-3.5 grid gap-3 text-xs md:grid-cols-3">
                <div className="rounded-2xl border border-black/8 bg-white/65 p-3.5">
                  <p className="mb-1.5 font-semibold text-[#3C6E14]">Observed</p>
                  <div className="space-y-1 text-paper-foreground/85">
                    {sr.observations.map((x) => (
                      <p key={x}>• {x}</p>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-black/8 bg-white/65 p-3.5">
                  <p className="mb-1.5 font-semibold text-[#9C5B00]">Possible causes</p>
                  <div className="space-y-1 text-paper-foreground/85">
                    {sr.possible_causes.map((x) => (
                      <p key={x}>• {x}</p>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-black/8 bg-white/65 p-3.5">
                  <p className="mb-1.5 font-semibold text-[#157347]">Recommended actions</p>
                  <div className="space-y-1 text-paper-foreground/85">
                    {sr.actions.map((x) => (
                      <p key={x}>• {x}</p>
                    ))}
                  </div>
                </div>
                {sr.confidence != null && (
                  <p className="text-[11px] text-muted-foreground md:col-span-3">
                    AI estimate confidence: {Math.round(sr.confidence * 100)}% — informational
                    assessment, not a guaranteed diagnosis.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">
                Run a botanical health scan to view AI observations and recommendations here.
              </p>
            )}
          </section>

          {/* Upcoming Care */}
          <section className="glass-light rounded-[24px] p-5">
            <h3 className="mb-3 text-sm font-semibold">Upcoming care</h3>
            {upcoming.length ? (
              <div className="divide-y divide-black/8">
                {upcoming.map((t) => (
                  <p key={t.id} className="flex justify-between py-2 text-xs">
                    <span className="font-medium">{t.title}</span>
                    <span className="text-muted-foreground tabular-nums">{t.due_date}</span>
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Nothing scheduled.</p>
            )}
          </section>

          {/* Environment */}
          <section className="glass-light rounded-[24px] p-5 text-xs">
            <h3 className="mb-3 text-sm font-semibold">Environment</h3>
            <dl className="space-y-1.5">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Location</dt>
                <dd className="font-medium">{plant.location ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Temperature</dt>
                <dd className="font-medium">{sp?.temperature ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Humidity</dt>
                <dd className="font-medium">{sp?.humidity ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Soil</dt>
                <dd className="font-medium">{plant.soil_type ?? sp?.soil ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Drainage</dt>
                <dd className="font-medium">{plant.drainage ? "Yes" : "No"}</dd>
              </div>
            </dl>
          </section>

          {/* Recent Updates */}
          <section className="glass-light rounded-[24px] p-5 md:col-span-2">
            <h3 className="mb-3 text-sm font-semibold">Recent updates</h3>
            {acts.length ? (
              <div className="divide-y divide-black/8">
                {acts.slice(0, 6).map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <span className="font-medium">{a.note}</span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-ink px-2.5 py-0.5 text-[10px] capitalize text-foreground">
                        {a.type.replace("_", " ")}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        {new Date(a.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No updates logged yet.</p>
            )}
          </section>

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button onClick={() => quick("watering", "Plant watered")}>
              <Droplets /> Log watering
            </Button>
            <Button variant="light" onClick={growthLog}>
              <Ruler /> Record growth
            </Button>
            <Button variant="light" asChild>
              <Link to="/scanner">
                <ScanLine /> Scan health
              </Link>
            </Button>
            <PlantForm
              plant={plant}
              locations={data.settings?.locations ?? []}
              trigger={
                <Button variant="light">
                  <Pencil /> Edit plant
                </Button>
              }
            />
          </div>
        </div>

        {/* Plant Information Tabs */}
        <Tabs defaultValue="overview" className="lg:col-span-2">
          <TabsList className="glass-light h-auto flex-wrap rounded-full p-1">
            {["overview", "care", "health", "growth", "photos", "activity", "botany"].map((t) => (
              <TabsTrigger
                key={t}
                value={t}
                className="rounded-full capitalize text-[#252B26] hover:text-[#111411] data-[state=active]:bg-[#111411] data-[state=active]:text-[#F5F7F2]"
              >
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="glass-light mt-3 rounded-[24px] p-6 text-sm">
            <TabsContent value="overview">
              {plant.notes || sp?.description || "No notes recorded yet."}
            </TabsContent>
            <TabsContent value="care">
              {sp ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <p>
                    <strong>Watering:</strong> {sp.watering}
                  </p>
                  <p>
                    <strong>Pruning:</strong> {sp.pruning}
                  </p>
                  <p>
                    <strong>Repotting:</strong> {sp.repotting}
                  </p>
                  <p>
                    <strong>Seasonal:</strong> {sp.seasonal}
                  </p>
                </div>
              ) : (
                "Species care sheet not found in the library."
              )}
            </TabsContent>
            <TabsContent value="health">
              {data.issues
                .filter((i) => i.plant_id === id)
                .map((i) => (
                  <p key={i.id} className="mb-1 font-medium">
                    {i.title} · <span className="capitalize text-muted-foreground">{i.status}</span>
                  </p>
                ))}
              {sr?.summary ??
                (!data.issues.some((i) => i.plant_id === id) ? "No recorded health issues." : "")}
            </TabsContent>
            <TabsContent value="growth">
              {growth.length ? (
                <div className="space-y-1.5">
                  {growth.map((g) => (
                    <p key={g.id}>
                      {g.recorded_on}: {g.height_cm ? `${g.height_cm} cm ` : ""}
                      {g.leaf_count ? `${g.leaf_count} leaves ` : ""}
                      {g.note}
                    </p>
                  ))}
                </div>
              ) : (
                "No growth records yet."
              )}
            </TabsContent>
            <TabsContent value="photos">
              <div className="grid grid-cols-3 gap-2.5 md:grid-cols-6">
                {photos.map((p) => (
                  <Photo
                    key={p}
                    src={p}
                    alt=""
                    className="aspect-square rounded-2xl object-cover"
                  />
                ))}
              </div>
            </TabsContent>
            <TabsContent value="activity">
              {acts.length ? (
                <div className="space-y-1.5">
                  {acts.map((a) => (
                    <p key={a.id}>
                      <span className="text-muted-foreground">
                        {new Date(a.created_at).toLocaleString()}
                      </span>{" "}
                      — {a.note}
                    </p>
                  ))}
                </div>
              ) : (
                "No activity recorded yet."
              )}
            </TabsContent>
            <TabsContent value="botany">
              {sp ? (
                <div className="grid gap-2 md:grid-cols-2">
                  <p>
                    <strong>Family:</strong> {sp.family}
                  </p>
                  <p>
                    <strong>Native:</strong> {sp.native}
                  </p>
                  <p>
                    <strong>Toxicity:</strong> {sp.toxicity}
                  </p>
                  <p>
                    <strong>Pests:</strong> {sp.pests}
                  </p>
                  <p>
                    <strong>Diseases:</strong> {sp.diseases}
                  </p>
                  <p>
                    <strong>Sources:</strong> {sp.sources}
                  </p>
                </div>
              ) : (
                "Species not in the library."
              )}
            </TabsContent>
          </div>
        </Tabs>
      </div>

      {/* Low-profile sunlit meadow grass foreground strip */}
      <div className="pointer-events-none relative mx-auto w-full overflow-hidden">
        <img
          src={meadowGrassJpg}
          alt=""
          aria-hidden="true"
          className="h-24 w-full object-cover object-bottom opacity-95 sm:h-28"
          style={{
            maskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.9) 46%, #000 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.9) 46%, #000 100%)",
          }}
        />
      </div>
    </div>
  );
}
