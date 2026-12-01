import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { createPlant, uploadPhoto, type Plant, type PlantInput } from "@/lib/plant-data";
import { fileToDataUrl } from "@/lib/image";
import { SPECIES } from "@/lib/species";
import { suggestSchedule } from "@/lib/care";

const field =
  "h-10 w-full rounded-xl glass-input px-3 text-sm text-foreground outline-none transition-colors focus:border-lime/60 [&>option]:bg-ink-2 [&>option]:text-foreground";

export function PlantForm({
  plant,
  preset,
  trigger,
  locations = [],
}: {
  plant?: Plant;
  preset?: Partial<PlantInput>;
  trigger: ReactNode;
  locations?: string[];
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<PlantInput>(() => ({
    nickname: "",
    environment: "indoor",
    health: "unassessed",
    drainage: true,
    ...preset,
    ...plant,
  }));
  const [busy, setBusy] = useState(false);
  const set = (k: keyof PlantInput, v: unknown) => setF((s) => ({ ...s, [k]: v }));
  const preview = suggestSchedule({
    waterDays: SPECIES.find((s) => s.scientific === f.scientific_name)?.waterDays ?? 7,
    environment: f.environment ?? "indoor",
    potSize: f.pot_size ?? null,
    drainage: f.drainage ?? null,
    month: new Date().getMonth(),
  });

  async function pickPhoto(file?: File) {
    if (!file) return;
    try {
      set("photo_url", await uploadPhoto(await fileToDataUrl(file)));
      toast.success("Photo added");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  async function save() {
    if (!f.nickname.trim()) {
      toast.error("Give your plant a nickname");
      return;
    }
    setBusy(true);
    try {
      const { id, user_id, created_at, ...rest } = f as Plant;
      if (plant) {
        const { error } = await supabase.from("plants").update(rest).eq("id", plant.id);
        if (error) throw error;
      } else await createPlant(rest);
      await qc.invalidateQueries({ queryKey: ["collection"] });
      toast.success(plant ? "Plant updated" : "Plant added with a suggested care schedule");
      setOpen(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="glass-elevated max-h-[90vh] max-w-2xl overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {plant ? "Edit plant" : "Add a plant"}
          </DialogTitle>
        </DialogHeader>
        {!plant && (
          <div>
            <p className="mb-2 text-xs text-muted-foreground">
              Pick from the encyclopedia, or type details manually below. To identify from a photo,
              use the Scanner.
            </p>
            <select
              className={field}
              defaultValue=""
              onChange={(e) => {
                const s = SPECIES.find((x) => x.slug === e.target.value);
                if (s)
                  setF((p) => ({
                    ...p,
                    common_name: s.common,
                    scientific_name: s.scientific,
                    sunlight: s.light,
                    nickname: p.nickname || s.common,
                    environment: s.categories.includes("outdoor") ? "outdoor" : "indoor",
                    flowering: s.categories.includes("flowering"),
                  }));
              }}
            >
              <option value="">Choose a species…</option>
              {SPECIES.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.common} — {s.scientific}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <L t="Nickname">
            <Input value={f.nickname} onChange={(e) => set("nickname", e.target.value)} />
          </L>
          <L t="Common name">
            <Input
              value={f.common_name ?? ""}
              onChange={(e) => set("common_name", e.target.value)}
            />
          </L>
          <L t="Scientific name">
            <Input
              value={f.scientific_name ?? ""}
              onChange={(e) => set("scientific_name", e.target.value)}
            />
          </L>
          <L t="Photo">
            <Input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
          </L>
          <L t="Date acquired">
            <Input
              type="date"
              value={f.acquired_on ?? ""}
              onChange={(e) => set("acquired_on", e.target.value || null)}
            />
          </L>
          <L t="Location">
            <Input
              list="locs"
              value={f.location ?? ""}
              onChange={(e) => set("location", e.target.value)}
            />
            <datalist id="locs">
              {locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </L>
          <L t="Environment">
            <select
              className={field}
              value={f.environment ?? "indoor"}
              onChange={(e) => set("environment", e.target.value)}
            >
              <option value="indoor">Indoor</option>
              <option value="outdoor">Outdoor</option>
            </select>
          </L>
          <L t="Pot size">
            <select
              className={field}
              value={f.pot_size ?? ""}
              onChange={(e) => set("pot_size", e.target.value || null)}
            >
              <option value="">Not set</option>
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
          </L>
          <L t="Soil type">
            <Input value={f.soil_type ?? ""} onChange={(e) => set("soil_type", e.target.value)} />
          </L>
          <L t="Drainage">
            <select
              className={field}
              value={f.drainage ? "yes" : "no"}
              onChange={(e) => set("drainage", e.target.value === "yes")}
            >
              <option value="yes">Has drainage</option>
              <option value="no">No drainage</option>
            </select>
          </L>
          <L t="Sunlight exposure">
            <Input value={f.sunlight ?? ""} onChange={(e) => set("sunlight", e.target.value)} />
          </L>
          <L t="Last watered">
            <Input
              type="date"
              value={f.last_watered ?? ""}
              onChange={(e) => set("last_watered", e.target.value || null)}
            />
          </L>
          <L t="Health">
            <select
              className={field}
              value={f.health ?? "unassessed"}
              onChange={(e) => set("health", e.target.value)}
            >
              {["healthy", "monitoring", "attention", "unassessed"].map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </L>
          <L t="Flowering">
            <select
              className={field}
              value={f.flowering ? "yes" : "no"}
              onChange={(e) => set("flowering", e.target.value === "yes")}
            >
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </L>
        </div>
        <L t="Notes">
          <Textarea value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
        </L>
        {!plant && (
          <div className="rounded-2xl bg-secondary p-4 text-xs">
            <p className="mb-2 font-medium">Suggested care schedule</p>
            {preview.map((t) => (
              <p key={t.type} className="text-muted-foreground">
                {t.title} · every {t.recurrenceDays} days
              </p>
            ))}
          </div>
        )}
        <Button onClick={save} disabled={busy}>
          {busy ? "Saving…" : plant ? "Save changes" : "Add plant"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
function L({ t, children }: { t: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-xs text-muted-foreground">
      <span>{t}</span>
      {children}
    </label>
  );
}
