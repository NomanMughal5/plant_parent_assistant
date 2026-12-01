import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { collectionQuery, uploadPhoto } from "@/lib/plant-data";
import { fileToDataUrl } from "@/lib/image";
import { displayHeight } from "@/lib/care";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, glassSelectClass, Heading, meta, Panel, Photo } from "@/components/app/primitives";

export const Route = createFileRoute("/_authenticated/journal")({
  head: () => meta("Growth Journal", "Photo timeline and growth records."),
  component: Journal,
});

function Journal() {
  const { data } = useQuery(collectionQuery);
  const qc = useQueryClient();
  const [plant, setPlant] = useState("");
  const [from, setFrom] = useState("");
  const [split, setSplit] = useState(50);
  const [n, setN] = useState({
    height_cm: "",
    leaf_count: "",
    flower_count: "",
    note: "",
    photo: "",
  });

  const entries = (data?.entries ?? [])
    .filter((e) => (!plant || e.plant_id === plant) && (!from || e.recorded_on >= from))
    .slice()
    .reverse();
  const photos = plant ? entries.filter((e) => e.photo_url) : [];

  async function add() {
    if (!plant) {
      toast.error("Choose a plant first");
      return;
    }
    try {
      const photo_url = n.photo ? await uploadPhoto(n.photo) : null;
      const { error } = await supabase.from("growth_entries").insert({
        plant_id: plant,
        photo_url,
        note: n.note || null,
        height_cm: n.height_cm ? Number(n.height_cm) : null,
        leaf_count: n.leaf_count ? Number(n.leaf_count) : null,
        flower_count: n.flower_count ? Number(n.flower_count) : null,
      });
      if (error) throw error;
      await supabase
        .from("activities")
        .insert({ plant_id: plant, type: "growth", note: "Journal entry added" });
      setN({ height_cm: "", leaf_count: "", flower_count: "", note: "", photo: "" });
      qc.invalidateQueries({ queryKey: ["collection"] });
      toast.success("Entry saved");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const [a, b] = [photos.at(-1), photos[0]];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
      <Heading eyebrow="Photo timeline & botanical measurements" title="Growth Journal">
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
        <Input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-9 w-40 rounded-full text-xs"
          aria-label="From date"
        />
      </Heading>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Before & after comparison">
          {a && b && a.id !== b.id ? (
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
              <Photo
                src={b.photo_url}
                alt="After"
                className="absolute inset-0 size-full object-cover"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              >
                <Photo src={a.photo_url} alt="Before" className="size-full object-cover" />
              </div>
              <div
                className="absolute inset-y-0 w-0.5 bg-lime shadow-lime"
                style={{ left: `${split}%` }}
              />
              <span className="glass-elevated absolute left-3 top-3 rounded-full px-3 py-1 text-xs tabular-nums">
                {a.recorded_on}
              </span>
              <span className="glass-elevated absolute right-3 top-3 rounded-full px-3 py-1 text-xs tabular-nums">
                {b.recorded_on}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={split}
                onChange={(e) => setSplit(Number(e.target.value))}
                className="absolute inset-x-6 bottom-4 accent-lime"
                aria-label="Compare before and after"
              />
            </div>
          ) : (
            <Empty title="Select a plant with two photos to compare">
              Progress photos for one plant appear here side by side.
            </Empty>
          )}
        </Panel>

        <Panel title="New journal entry">
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <Input
                placeholder="Height cm"
                type="number"
                value={n.height_cm}
                onChange={(e) => setN({ ...n, height_cm: e.target.value })}
              />
              <Input
                placeholder="Leaves"
                type="number"
                value={n.leaf_count}
                onChange={(e) => setN({ ...n, leaf_count: e.target.value })}
              />
              <Input
                placeholder="Flowers"
                type="number"
                value={n.flower_count}
                onChange={(e) => setN({ ...n, flower_count: e.target.value })}
              />
            </div>
            <Input
              placeholder="Observation, e.g. new leaf unfurling"
              value={n.note}
              onChange={(e) => setN({ ...n, note: e.target.value })}
            />
            <Input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setN({ ...n, photo: await fileToDataUrl(f) });
              }}
            />
            <Button className="w-full" onClick={add}>
              Save entry
            </Button>
          </div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {entries.map((e) => (
          <article key={e.id} className="glass-card-dark overflow-hidden rounded-[22px]">
            {e.photo_url && (
              <div className="relative">
                <Photo src={e.photo_url} alt="" className="aspect-square w-full object-cover" />
                <span className="glass-elevated absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-medium tabular-nums">
                  {e.recorded_on}
                </span>
              </div>
            )}
            <div className="p-4 text-sm">
              {!e.photo_url && (
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] tabular-nums">
                  {e.recorded_on}
                </span>
              )}
              <p className={`${!e.photo_url ? "mt-3" : ""} font-display font-semibold`}>
                {data?.plants.find((p) => p.id === e.plant_id)?.nickname}
              </p>
              <p className="mt-1 text-xs text-lime tabular-nums">
                {[
                  e.height_cm && displayHeight(e.height_cm, data?.settings?.length_unit ?? "cm"),
                  e.leaf_count && `${e.leaf_count} leaves`,
                  e.flower_count && `${e.flower_count} flowers`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {e.note && <p className="mt-1.5 text-xs text-muted-foreground">{e.note}</p>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
