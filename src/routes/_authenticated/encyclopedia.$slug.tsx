import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { SPECIES } from "@/lib/species";
import { collectionQuery } from "@/lib/plant-data";
import { Button } from "@/components/ui/button";
import { meta, Panel, Photo } from "@/components/app/primitives";
import { PlantForm } from "@/components/app/plant-form";
import { speciesImage } from "@/lib/species-images";

export const Route = createFileRoute("/_authenticated/encyclopedia/$slug")({
  loader: ({ params }) => {
    const sp = SPECIES.find((s) => s.slug === params.slug);
    if (!sp) throw notFound();
    return sp;
  },
  head: ({ loaderData }) =>
    meta(loaderData?.common ?? "Species", loaderData?.description ?? "Species care sheet."),
  component: Page,
});

function Page() {
  const sp = Route.useLoaderData();
  const { data } = useQuery(collectionQuery);
  const rows: [string, string][] = [
    ["Family", sp.family],
    ["Scientific classification", `${sp.genus} ${sp.species}`],
    ["Native region", sp.native],
    ["Watering requirements", sp.watering],
    ["Sunlight requirements", sp.light],
    ["Temperature", sp.temperature],
    ["Humidity", sp.humidity],
    ["Soil type", sp.soil],
    ["Fertilizing", sp.fertilizing],
    ["Flowering", sp.flowering],
    ["Pruning", sp.pruning],
    ["Repotting", sp.repotting],
    ["Propagation", sp.propagation],
    ["Common diseases", sp.diseases],
    ["Common pests", sp.pests],
    ["Treatment", sp.treatment],
    ["Toxicity", sp.toxicity],
    ["Seasonal care", sp.seasonal],
    ["Difficulty", sp.difficulty],
    ["Sources", sp.sources],
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <Link
        to="/encyclopedia"
        className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs text-foreground/85 hover:bg-white/12"
      >
        <ArrowLeft className="size-3.5" /> Encyclopedia
      </Link>

      <div className="my-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">
            {sp.common}
          </h1>
          <p className="mt-1.5 text-sm italic text-muted-foreground">{sp.scientific}</p>
        </div>
        <PlantForm
          locations={data?.settings?.locations ?? []}
          preset={{
            nickname: sp.common,
            common_name: sp.common,
            scientific_name: sp.scientific,
            sunlight: sp.light,
            flowering: sp.categories.includes("flowering"),
            environment: sp.categories.includes("outdoor") ? "outdoor" : "indoor",
          }}
          trigger={
            <Button>
              <Plus /> Add to My Plants
            </Button>
          }
        />
      </div>

      <div className="glass mb-6 overflow-hidden rounded-[28px] p-2">
        <Photo
          src={speciesImage(sp.slug)}
          alt={`${sp.common} (${sp.scientific})`}
          className="h-72 w-full rounded-[22px] object-cover md:h-[26rem]"
        />
      </div>

      <p className="mb-6 text-base leading-relaxed text-foreground/85">{sp.description}</p>

      <Panel title="Botanical care sheet">
        <dl className="grid gap-4 md:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white/5 p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-botanic">
                {k}
              </dt>
              <dd className="mt-1 text-xs leading-relaxed text-foreground/90">{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
