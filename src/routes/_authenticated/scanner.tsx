import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Camera, Upload, X, ScanLine, AlertCircle, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { analyzePlant } from "@/lib/scanner.functions";
import { collectionQuery, createPlant, dayAfter, uploadPhoto } from "@/lib/plant-data";
import { fileToDataUrl, imageQuality } from "@/lib/image";
import { Button } from "@/components/ui/button";
import { glassSelectClass, Heading, HealthBadge, meta, Panel } from "@/components/app/primitives";

export const Route = createFileRoute("/_authenticated/scanner")({
  head: () => meta("Plant Scanner", "Identify plants and analyse visible health from photos."),
  component: Scanner,
});

type Result = Awaited<ReturnType<typeof analyzePlant>>;

function Scanner() {
  const run = useServerFn(analyzePlant);
  const qc = useQueryClient();
  const { data } = useQuery(collectionQuery);
  const [mode, setMode] = useState<"identify" | "health">("identify");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [target, setTarget] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    return () => {
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function add(files: FileList | null) {
    for (const f of Array.from(files ?? []).slice(0, 4 - images.length)) {
      const d = await fileToDataUrl(f, 1200);
      const q = await imageQuality(d);
      if (!q.ok) toast.warning(q.reason);
      setImages((s) => [...s, d].slice(0, 4));
    }
  }

  async function camera() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
        setLive(true);
      }
    } catch {
      toast.error("Camera unavailable — upload a photo instead.");
    }
  }

  function capture() {
    const v = video.current;
    if (!v) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    setImages((s) => [...s, c.toDataURL("image/jpeg", 0.85)].slice(0, 4));
    (v.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    setLive(false);
  }

  async function scan() {
    setBusy(true);
    setResult(null);
    setScanError(null);
    try {
      setResult(await run({ data: { mode, images } }));
    } catch (e) {
      const msg = (e as Error).message || "Analysis failed";
      setScanError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function save(asNew: boolean) {
    if (!result) return;
    try {
      const path = images[0] ? await uploadPhoto(images[0]) : null;
      let plantId = target || null;
      if (asNew) {
        const p = await createPlant({
          nickname: result.common_name,
          common_name: result.common_name,
          scientific_name: result.scientific_name,
          photo_url: path,
          health: result.health,
        });
        plantId = p.id;
      } else if (plantId) {
        const r = await supabase.from("plants").update({ health: result.health }).eq("id", plantId);
        if (r.error) throw r.error;
      }
      const scanRow = await supabase
        .from("scans")
        .insert({ plant_id: plantId, mode, image_url: path, result });
      if (scanRow.error) throw scanRow.error;
      if (plantId) {
        const activity = await supabase.from("activities").insert({
          plant_id: plantId,
          type: "scan",
          note: `Health scan: ${result.summary.slice(0, 80)}`,
        });
        if (activity.error) throw activity.error;
        setTarget(plantId);
      }
      qc.invalidateQueries({ queryKey: ["collection"] });
      toast.success("Scan saved");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function makeTasks() {
    if (!result) return;
    const { error } = await supabase.from("tasks").insert(
      result.actions.slice(0, 5).map((a, i) => ({
        plant_id: target || null,
        title: a,
        type: "custom",
        due_date: dayAfter(i),
        priority: "high",
      })),
    );
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["collection"] });
    toast.success("Care tasks created");
  }

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 md:px-8">
      <Heading eyebrow="AI botanical vision" title="Plant Scanner">
        <div className="glass-pill flex rounded-full p-1">
          {(["identify", "health"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                mode === m
                  ? "bg-lime text-lime-foreground shadow-lime"
                  : "text-foreground/75 hover:text-foreground"
              }`}
            >
              {m === "identify" ? "Plant Identification" : "Plant Health Analysis"}
            </button>
          ))}
        </div>
      </Heading>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* Scanner Viewport */}
        <Panel>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(e.dataTransfer.files);
            }}
            className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[24px] border border-dashed border-lime/40 bg-ink"
          >
            <video
              ref={video}
              playsInline
              muted
              className={`absolute inset-0 size-full object-cover ${live ? "" : "hidden"}`}
            />
            {!live && images[0] && (
              <img
                src={images[0]}
                alt="Selected plant"
                className="absolute inset-0 size-full object-cover"
              />
            )}
            {!live && !images[0] && (
              <div className="px-6 text-center text-sm text-muted-foreground">
                <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-lime/10 text-lime">
                  <ScanLine className="size-7" />
                </div>
                <p className="font-medium text-foreground">Drop plant photos here</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Upload up to 4 angles or launch your live camera
                </p>
              </div>
            )}
            {/* Corner Reticle Frame */}
            <div className="pointer-events-none absolute inset-6 rounded-3xl border border-lime/35" />
            {(busy || live) && (
              <div className="pointer-events-none absolute inset-x-6 h-0.5 animate-scan-line bg-lime shadow-lime" />
            )}
            {busy && (
              <div className="pointer-events-none absolute size-36 animate-ring-pulse rounded-full border-2 border-lime" />
            )}
          </div>

          {images.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {images.map((im, i) => (
                <div key={i} className="relative">
                  <img
                    src={im}
                    alt=""
                    className="size-16 rounded-2xl border border-white/15 object-cover"
                  />
                  <button
                    aria-label="Remove"
                    onClick={() => setImages((s) => s.filter((_, k) => k !== i))}
                    className="absolute -right-1.5 -top-1.5 rounded-full border border-white/20 bg-ink-2 p-1 text-foreground hover:bg-rose hover:text-ink"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="glass-pill inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors hover:bg-white/12">
              <Upload className="size-3.5" /> Upload
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {live ? (
              <Button size="sm" onClick={capture}>
                <Camera /> Capture frame
              </Button>
            ) : (
              <Button size="sm" variant="glass" onClick={camera}>
                <Camera /> Camera
              </Button>
            )}
            {images.length > 0 && (
              <Button
                size="sm"
                variant="glass"
                onClick={() => {
                  setImages([]);
                  setResult(null);
                }}
              >
                <RotateCcw className="size-3.5" /> Retake
              </Button>
            )}
            <Button className="ml-auto" disabled={!images.length || busy} onClick={scan}>
              <Sparkles className="size-3.5" /> {busy ? "Analysing…" : "Scan plant"}
            </Button>
          </div>
        </Panel>

        {/* AI Analysis Results */}
        <Panel title="Botanical analysis" subtitle="AI visual assessment">
          {busy ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-2xl bg-white/8" />
              ))}
            </div>
          ) : scanError ? (
            <div className="rounded-2xl border border-rose/30 bg-rose/10 p-4 text-xs text-foreground">
              <p className="font-semibold text-rose">Scan could not be completed</p>
              <p className="mt-1 text-foreground/85">{scanError}</p>
            </div>
          ) : !result ? (
            <div className="rounded-2xl bg-white/5 p-5 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">Ready to analyse</p>
              <p className="mt-1.5">
                Add up to four clear, well-lit photos of leaves, stems, or soil, then click{" "}
                <strong>Scan plant</strong>.
              </p>
              <p className="mt-3 flex items-start gap-2 text-[11px] text-amber">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                AI findings distinguish visible observations from possible causes and are
                estimates—not guaranteed diagnoses.
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 rounded-2xl bg-white/6 p-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold">{result.common_name}</h2>
                  <p className="text-xs italic text-muted-foreground">
                    {result.scientific_name} · {result.family}
                  </p>
                  {result.confidence != null && (
                    <p className="mt-1.5 text-[11px] font-medium text-lime tabular-nums">
                      Identification confidence: {Math.round(result.confidence * 100)}%
                    </p>
                  )}
                </div>
                <HealthBadge health={result.health} />
              </div>

              <p className="text-xs leading-relaxed text-foreground/90">{result.summary}</p>
              <ResultGroup
                t="Visible observations"
                items={result.observations}
                accent="text-lime"
              />
              <ResultGroup t="Possible causes" items={result.possible_causes} accent="text-amber" />
              <ResultGroup
                t="Uncertain AI findings"
                items={result.uncertain_findings}
                accent="text-stone"
              />
              <ResultGroup t="Recommended actions" items={result.actions} accent="text-emerald" />

              <div className="space-y-2.5 border-t border-white/10 pt-3">
                <select
                  className={`${glassSelectClass} w-full`}
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">Choose an existing plant to attach…</option>
                  {data?.plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nickname}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={!target} onClick={() => save(false)}>
                    Save to plant
                  </Button>
                  <Button size="sm" variant="glass" onClick={() => save(true)}>
                    Create new plant
                  </Button>
                  <Button size="sm" variant="glass" onClick={makeTasks}>
                    Make care tasks
                  </Button>
                </div>
                {target && (
                  <Link
                    to="/plants/$id"
                    params={{ id: target }}
                    className="inline-block text-xs font-medium text-lime hover:underline"
                  >
                    Open plant profile →
                  </Link>
                )}
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function ResultGroup({ t, items, accent }: { t: string; items: string[]; accent: string }) {
  if (!items.length) return null;
  return (
    <div className="rounded-2xl bg-white/5 p-3 text-xs">
      <p className={`mb-1.5 text-[10px] font-semibold uppercase tracking-wider ${accent}`}>{t}</p>
      <ul className="space-y-1 text-foreground/85">
        {items.map((x) => (
          <li key={x}>• {x}</li>
        ))}
      </ul>
    </div>
  );
}
