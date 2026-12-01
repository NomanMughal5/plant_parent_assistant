import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { collectionQuery } from "@/lib/plant-data";
import { geocode } from "@/lib/weather";
import { fileToDataUrl } from "@/lib/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { glassSelectClass, Heading, meta, Panel } from "@/components/app/primitives";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => meta("Settings", "Profile, preferences and data."),
  component: Settings,
});

type Prefs = { notifyTasks?: boolean; notifyWeather?: boolean; theme?: string };

function Settings() {
  const { data } = useQuery(collectionQuery);
  const qc = useQueryClient();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>({});
  const [city, setCity] = useState("");
  const [temp, setTemp] = useState("C");
  const [len, setLen] = useState("cm");
  const [locs, setLocs] = useState<string[]>([]);
  const [newLoc, setNewLoc] = useState("");

  useEffect(() => {
    if (!data) return;
    setName(data.profile?.display_name ?? "");
    setAvatar(data.profile?.avatar_url ?? null);
    setPrefs((data.profile?.preferences as Prefs) ?? {});
    setCity(data.settings?.city ?? "");
    setTemp(data.settings?.temp_unit ?? "C");
    setLen(data.settings?.length_unit ?? "cm");
    setLocs(data.settings?.locations ?? ["Living room", "Bedroom", "Balcony", "Garden"]);
  }, [data]);

  async function save() {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    let geo = {
      latitude: data?.settings?.latitude ?? null,
      longitude: data?.settings?.longitude ?? null,
      city,
    };
    if (city && city !== data?.settings?.city) {
      const g = await geocode(city);
      if (!g) {
        toast.error("City not found");
        return;
      }
      geo = { latitude: g.latitude, longitude: g.longitude, city: g.name };
    }
    const a = await supabase.from("profiles").upsert({
      id: u.user.id,
      display_name: name || "Plant parent",
      avatar_url: avatar,
      preferences: prefs,
    });
    const b = await supabase.from("settings").upsert({
      user_id: u.user.id,
      ...geo,
      temp_unit: temp,
      length_unit: len,
      locations: locs,
    });
    if (a.error || b.error) {
      toast.error(a.error?.message ?? b.error?.message ?? "Unable to save");
      return;
    }
    qc.invalidateQueries({ queryKey: ["collection"] });
    toast.success("Settings saved");
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `plant-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function wipe() {
    if (prompt("Type DELETE to remove all plants, tasks and records") !== "DELETE") return;
    for (const t of [
      "tasks",
      "activities",
      "scans",
      "health_issues",
      "growth_entries",
      "plants",
    ] as const) {
      const { error } = await supabase.from(t).delete().not("id", "is", null);
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    qc.invalidateQueries({ queryKey: ["collection"] });
    toast.success("Data deleted");
    nav({ to: "/dashboard" });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-8">
      <Heading eyebrow="Personal sanctuary preferences" title="Settings">
        <Button onClick={save}>Save settings</Button>
      </Heading>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Profile">
          <div className="flex items-center gap-4">
            <div className="size-14 shrink-0 overflow-hidden rounded-full border border-white/20 bg-botanic">
              {avatar && <img src={avatar} alt="" className="size-full object-cover" />}
            </div>
            <Input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setAvatar(await fileToDataUrl(f, 200));
              }}
            />
          </div>
          <Input
            className="mt-3"
            placeholder="Display name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Panel>

        <Panel title="Location & weather">
          <Input
            placeholder="City, e.g. Lahore"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <p className="mt-2.5 text-xs text-muted-foreground">
            Used for live local weather conditions on the dashboard.
          </p>
        </Panel>

        <Panel title="Units & theme">
          <div className="space-y-2.5">
            <select
              className={`${glassSelectClass} w-full`}
              value={temp}
              onChange={(e) => setTemp(e.target.value)}
            >
              <option value="C">Celsius (°C)</option>
              <option value="F">Fahrenheit (°F)</option>
            </select>
            <select
              className={`${glassSelectClass} w-full`}
              value={len}
              onChange={(e) => setLen(e.target.value)}
            >
              <option value="cm">Centimetres (cm)</option>
              <option value="in">Inches (in)</option>
            </select>
            <select
              className={`${glassSelectClass} w-full`}
              value={prefs.theme ?? "botanical"}
              onChange={(e) => setPrefs({ ...prefs, theme: e.target.value })}
            >
              <option value="botanical">Apple Botanical Glassmorphism</option>
            </select>
          </div>
        </Panel>

        <Panel title="Notifications">
          <div className="space-y-4 text-sm">
            <label className="flex items-center justify-between">
              <span>Care task reminders</span>
              <Switch
                checked={prefs.notifyTasks ?? true}
                onCheckedChange={(v) => setPrefs({ ...prefs, notifyTasks: v })}
              />
            </label>
            <label className="flex items-center justify-between">
              <span>Weather-related suggestions</span>
              <Switch
                checked={prefs.notifyWeather ?? true}
                onCheckedChange={(v) => setPrefs({ ...prefs, notifyWeather: v })}
              />
            </label>
          </div>
        </Panel>

        <Panel title="Plant locations" className="md:col-span-2">
          <div className="flex flex-wrap gap-2">
            {locs.map((l) => (
              <button
                key={l}
                onClick={() => setLocs(locs.filter((x) => x !== l))}
                className="glass-pill rounded-full px-3.5 py-1.5 text-xs transition-colors hover:bg-rose/20 hover:text-rose"
              >
                {l} ×
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Input
              placeholder="New location"
              value={newLoc}
              onChange={(e) => setNewLoc(e.target.value)}
            />
            <Button
              variant="glass"
              onClick={() => {
                if (newLoc.trim()) {
                  setLocs([...locs, newLoc.trim()]);
                  setNewLoc("");
                }
              }}
            >
              Add
            </Button>
          </div>
        </Panel>

        <Panel title="Data backup & reset" className="md:col-span-2">
          <div className="flex flex-wrap gap-2.5">
            <Button variant="glass" onClick={exportData}>
              Export / back up (JSON)
            </Button>
            <Button variant="destructive" onClick={wipe}>
              Delete all data
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
