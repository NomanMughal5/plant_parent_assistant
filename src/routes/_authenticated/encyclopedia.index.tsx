import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Droplets, Search, Sun } from "lucide-react";
import { CATEGORIES, SPECIES } from "@/lib/species";
import { Input } from "@/components/ui/input";
import { glassSelectClass, Heading, meta, Photo } from "@/components/app/primitives";
import { speciesImage } from "@/lib/species-images";

export const Route = createFileRoute("/_authenticated/encyclopedia/")({
  head: () => meta("Encyclopedia", "A searchable botanical library of care sheets."),
  component: Enc,
});

function Enc() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [diff, setDiff] = useState("");
  const [pet, setPet] = useState(false);
  const [light, setLight] = useState("");

  const list = SPECIES.filter(
    (x) =>
      (!cat || x.categories.includes(cat)) &&
      (!diff || x.difficulty === diff) &&
      (!pet || x.petSafe) &&
      (!light || x.light.toLowerCase().includes(light)) &&
      `${x.common} ${x.scientific} ${x.family}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
      <Heading
        eyebrow={`${SPECIES.length} verified botanical species`}
        title="Plant Encyclopedia"
      />

      {/* Category Pills */}
      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setCat("")}
          className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
            !cat
              ? "bg-lime text-lime-foreground shadow-lime"
              : "glass-pill text-foreground/80 hover:bg-white/12"
          }`}
        >
          All species
        </button>
        {CATEGORIES.map(([k, l]) => (
          <button
            key={k}
            onClick={() => setCat(k)}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
              cat === k
                ? "bg-lime text-lime-foreground shadow-lime"
                : "glass-pill text-foreground/80 hover:bg-white/12"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="glass mb-6 flex flex-wrap items-center gap-2 rounded-3xl p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search common name, scientific name, or family"
            className="h-9 rounded-full pl-9 text-xs"
          />
        </div>
        <select className={glassSelectClass} value={diff} onChange={(e) => setDiff(e.target.value)}>
          <option value="">Any difficulty</option>
          <option value="easy">Easy</option>
          <option value="moderate">Moderate</option>
          <option value="hard">Hard</option>
        </select>
        <select
          className={glassSelectClass}
          value={light}
          onChange={(e) => setLight(e.target.value)}
        >
          <option value="">Any light</option>
          <option value="low">Low light</option>
          <option value="indirect">Indirect light</option>
          <option value="full sun">Full sun</option>
        </select>
        <button
          onClick={() => setPet(!pet)}
          className={`h-9 rounded-full px-4 text-xs font-medium transition-all ${
            pet
              ? "bg-lime text-lime-foreground shadow-lime"
              : "glass-pill text-foreground/80 hover:bg-white/12"
          }`}
        >
          Pet safe only
        </button>
      </div>

      {/* Image-Based Botanical Library Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((x) => {
          const img = speciesImage(x.slug);
          return (
            <Link
              key={x.slug}
              to="/encyclopedia/$slug"
              params={{ slug: x.slug }}
              className="glass-card-dark group flex flex-col overflow-hidden rounded-[22px] p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink">
                <Photo
                  src={img}
                  alt={`${x.common} (${x.scientific})`}
                  className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="glass-elevated absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium capitalize">
                  {x.categories[0]?.replace("-", " ")}
                </span>
                <span
                  className={`absolute right-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium capitalize backdrop-blur-md ${
                    x.difficulty === "easy"
                      ? "bg-emerald/20 text-emerald"
                      : x.difficulty === "moderate"
                        ? "bg-amber/20 text-amber"
                        : "bg-rose/20 text-rose"
                  }`}
                >
                  {x.difficulty}
                </span>
              </div>

              <div className="mt-3 flex flex-1 flex-col justify-between px-1">
                <div>
                  <h3 className="font-display text-base font-semibold group-hover:text-lime">
                    {x.common}
                  </h3>
                  <p className="text-[11px] italic text-muted-foreground">{x.scientific}</p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-foreground/75">
                    {x.description}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/8 pt-2.5 text-[10px] text-foreground/80">
                  <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1">
                    <Sun className="size-3 text-amber" />
                    {x.light}
                  </span>
                  <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1">
                    <Droplets className="size-3 text-lime" />
                    Every ~{x.waterDays}d
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
