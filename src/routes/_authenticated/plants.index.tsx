import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Archive, Grid2X2, List, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { collectionQuery } from "@/lib/plant-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Empty,
  glassSelectClass,
  Heading,
  HealthBadge,
  meta,
  Panel,
  Photo,
  PlantCard,
  Ring,
} from "@/components/app/primitives";
import { PlantForm } from "@/components/app/plant-form";

export const Route = createFileRoute("/_authenticated/plants/")({
  validateSearch: (s: Record<string, unknown>): { q?: string } =>
    typeof s["q"] === "string" ? { q: s["q"] } : {},
  head: () => meta("My Plants", "Your personal plant collection."),
  component: Plants,
});

function Plants() {
  const { q: initial } = Route.useSearch();
  const { data } = useQuery(collectionQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState(initial ?? "");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [loc, setLoc] = useState("");
  const [health, setHealth] = useState("");
  const [env, setEnv] = useState("");
  const [category, setCategory] = useState<"all" | "flowering">("all");
  const [archived, setArchived] = useState(false);
  const [sort, setSort] = useState("new");

  const allPlants = data?.plants ?? [];
  const activePlants = allPlants.filter((p) => !p.archived);
  const tasks = data?.tasks ?? [];
  const entries = data?.entries ?? [];
  const locations = data?.settings?.locations ?? ["Living room", "Bedroom", "Balcony", "Garden"];

  const list = allPlants
    .filter(
      (p) =>
        p.archived === archived &&
        (!loc || p.location === loc) &&
        (!health || p.health === health) &&
        (!env || p.environment === env) &&
        (category === "all" || p.flowering) &&
        `${p.nickname} ${p.common_name ?? ""} ${p.scientific_name ?? ""} ${p.location ?? ""}`
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.nickname.localeCompare(b.nickname)
        : sort === "old"
          ? a.created_at.localeCompare(b.created_at)
          : b.created_at.localeCompare(a.created_at),
    );

  const healthyCount = activePlants.filter((p) => p.health === "healthy").length;
  const attentionCount = activePlants.filter(
    (p) => p.health === "attention" || p.health === "monitoring",
  ).length;
  const indoorCount = activePlants.filter((p) => p.environment === "indoor").length;
  const outdoorCount = activePlants.filter((p) => p.environment === "outdoor").length;
  const indoorPct = activePlants.length
    ? Math.round((indoorCount / activePlants.length) * 100)
    : 50;
  const careRate = tasks.length
    ? Math.round((tasks.filter((t) => t.completed_at).length / tasks.length) * 100)
    : 0;

  const plantRate = (plantId: string) => {
    const pt = tasks.filter((t) => t.plant_id === plantId);
    if (!pt.length) return undefined;
    return Math.round((pt.filter((t) => t.completed_at).length / pt.length) * 100);
  };

  async function act(id: string, kind: "archive" | "delete", value = true) {
    const r =
      kind === "delete"
        ? await supabase.from("plants").delete().eq("id", id)
        : await supabase.from("plants").update({ archived: value }).eq("id", id);
    if (r.error) {
      toast.error(r.error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["collection"] });
    toast.success(kind === "delete" ? "Plant deleted" : value ? "Archived" : "Restored");
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
      <Heading eyebrow={`${list.length} plants shown`} title="My Plants">
        <PlantForm
          locations={locations}
          trigger={
            <Button>
              <Plus /> Add plant
            </Button>
          }
        />
      </Heading>

      {/* Integrated Collection Analytics Strip */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Panel compact className="flex items-center justify-between">
          <div>
            <p className="text-[11px] text-muted-foreground">Total collection</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {activePlants.length}
            </p>
          </div>
          <span className="rounded-full bg-white/8 px-2.5 py-1 text-[10px] text-botanic tabular-nums">
            {entries.length} growth logs
          </span>
        </Panel>
        <Panel compact className="flex items-center justify-between">
          <div>
            <p className="text-[11px] text-muted-foreground">Healthy</p>
            <p className="mt-1 font-display text-2xl font-semibold text-emerald tabular-nums">
              {healthyCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Needs care</p>
            <p className="mt-1 font-display text-2xl font-semibold text-rose tabular-nums">
              {attentionCount}
            </p>
          </div>
        </Panel>
        <Panel compact className="lg:col-span-2">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Indoor / Outdoor split</span>
            <span className="tabular-nums">
              {indoorCount} in · {outdoorCount} out
            </span>
          </div>
          <div className="mt-2.5 flex h-6 overflow-hidden rounded-full border border-white/10 bg-ink text-[10px] font-medium">
            <span
              className="flex items-center bg-ink-3 px-3 text-foreground"
              style={{ width: `${Math.max(20, Math.min(80, indoorPct))}%` }}
            >
              Indoor {indoorPct}%
            </span>
            <span className="flex flex-1 items-center justify-end bg-lime px-3 font-semibold text-lime-foreground">
              Outdoor {100 - indoorPct}%
            </span>
          </div>
        </Panel>
        <Panel compact className="flex items-center gap-3">
          <Ring value={careRate} size={52} stroke={4.5} darkTrack />
          <div>
            <p className="text-[11px] text-muted-foreground">Care completion</p>
            <p className="text-xs font-medium text-foreground tabular-nums">
              {tasks.filter((t) => t.completed_at).length} / {tasks.length} tasks
            </p>
          </div>
        </Panel>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="glass mb-6 flex flex-wrap items-center gap-2 rounded-3xl p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, species, or location"
            className="h-9 rounded-full pl-9 text-xs"
          />
        </div>
        <select className={glassSelectClass} value={loc} onChange={(e) => setLoc(e.target.value)}>
          <option value="">All locations</option>
          {locations.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <select
          className={glassSelectClass}
          value={health}
          onChange={(e) => setHealth(e.target.value)}
        >
          <option value="">Any health</option>
          {["healthy", "monitoring", "attention", "unassessed"].map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <select className={glassSelectClass} value={env} onChange={(e) => setEnv(e.target.value)}>
          <option value="">Indoor &amp; outdoor</option>
          <option value="indoor">Indoor</option>
          <option value="outdoor">Outdoor</option>
        </select>
        <select className={glassSelectClass} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="new">Newest</option>
          <option value="old">Oldest</option>
          <option value="name">Name (A–Z)</option>
        </select>
        <Button
          size="sm"
          variant={category === "flowering" ? "default" : "glass"}
          onClick={() => setCategory(category === "flowering" ? "all" : "flowering")}
        >
          Flowering
        </Button>
        <Button
          size="sm"
          variant={archived ? "default" : "glass"}
          onClick={() => setArchived(!archived)}
        >
          <Archive className="size-3.5" /> Archived
        </Button>
        <div className="ml-auto flex gap-1">
          <Button
            size="icon"
            className="size-8"
            variant={view === "grid" ? "default" : "glass"}
            onClick={() => setView("grid")}
            aria-label="Grid view"
          >
            <Grid2X2 className="size-3.5" />
          </Button>
          <Button
            size="icon"
            className="size-8"
            variant={view === "list" ? "default" : "glass"}
            onClick={() => setView("list")}
            aria-label="List view"
          >
            <List className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Collection Grid / List */}
      {list.length === 0 ? (
        <Panel>
          <Empty title={archived ? "No archived plants" : "No plants match"}>
            Adjust your filters or add a new plant to your collection.
          </Empty>
        </Panel>
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => (
            <PlantCard
              key={p.id}
              plant={p}
              careRate={plantRate(p.id)}
              actions={
                <>
                  <PlantForm
                    plant={p}
                    locations={locations}
                    trigger={
                      <Button size="sm" variant="glass" className="h-7 px-2.5 text-[11px]">
                        <Pencil className="size-3" /> Edit
                      </Button>
                    }
                  />
                  <Button
                    size="icon"
                    variant="glass"
                    className="size-7"
                    aria-label={p.archived ? "Restore" : "Archive"}
                    onClick={() => act(p.id, "archive", !p.archived)}
                  >
                    <Archive className="size-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="glass"
                    className="size-7 hover:bg-rose/20 hover:text-rose"
                    aria-label="Delete"
                    onClick={() => confirm(`Delete ${p.nickname}?`) && act(p.id, "delete")}
                  >
                    <Trash2 className="size-3" />
                  </Button>
                </>
              }
            />
          ))}
        </div>
      ) : (
        <Panel compact>
          <div className="divide-y divide-white/8">
            {list.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-4 py-3">
                <Photo
                  src={p.photo_url}
                  alt={p.nickname}
                  className="size-12 rounded-2xl object-cover"
                />
                <Link
                  to="/plants/$id"
                  params={{ id: p.id }}
                  className="min-w-40 flex-1 hover:text-lime"
                >
                  <p className="font-display text-sm font-semibold">{p.nickname}</p>
                  <p className="text-xs italic text-muted-foreground">
                    {p.scientific_name ?? p.common_name}
                  </p>
                </Link>
                <span className="hidden text-xs text-muted-foreground md:block">
                  {p.location ?? "No location"}
                </span>
                <span className="hidden text-xs text-muted-foreground lg:block">
                  {p.last_watered ? `Watered ${p.last_watered}` : "Soil check due"}
                </span>
                <HealthBadge health={p.health} />
                <div className="flex items-center gap-1">
                  <PlantForm
                    plant={p}
                    locations={locations}
                    trigger={
                      <Button size="icon" variant="ghost" className="size-8" aria-label="Edit">
                        <Pencil className="size-3.5" />
                      </Button>
                    }
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    aria-label="Archive"
                    onClick={() => act(p.id, "archive", !p.archived)}
                  >
                    <Archive className="size-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 hover:text-rose"
                    aria-label="Delete"
                    onClick={() => confirm(`Delete ${p.nickname}?`) && act(p.id, "delete")}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
