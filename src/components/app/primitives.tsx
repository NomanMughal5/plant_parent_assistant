import { useEffect, useState, type ReactNode } from "react";
import { Leaf, ArrowUpRight, MapPin, Droplets, Sun } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { photoUrl, type Plant } from "@/lib/plant-data";
import { findSpecies } from "@/lib/species";
import { speciesImage } from "@/lib/species-images";

export const glassSelectClass =
  "h-9 rounded-full glass-input px-3.5 text-xs text-foreground outline-none transition-colors focus:border-lime/60 [&>option]:bg-ink-2 [&>option]:text-foreground";

export function Photo({
  src,
  alt,
  className = "",
  fallbackSlug,
}: {
  src?: string | null | undefined;
  alt: string;
  className?: string;
  fallbackSlug?: string | undefined;
}) {
  const initial =
    src?.startsWith("/") || src?.startsWith("http") || src?.startsWith("data:") ? src : "";
  const [url, setUrl] = useState(initial);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!src) {
      setUrl(fallbackSlug ? (speciesImage(fallbackSlug) ?? "") : "");
      return;
    }
    let active = true;
    photoUrl(src).then((u) => {
      if (active) setUrl(u || (fallbackSlug ? (speciesImage(fallbackSlug) ?? "") : ""));
    });
    return () => {
      active = false;
    };
  }, [src, fallbackSlug]);

  if (url && !failed) {
    return <img src={url} alt={alt} onError={() => setFailed(true)} className={className} />;
  }
  return (
    <div
      className={`flex flex-col items-center justify-center gap-1.5 bg-white/5 text-botanic/70 ${className}`}
    >
      <Leaf className="size-8" />
      <span className="text-[10px] font-medium tracking-wide text-muted-foreground">No photo</span>
    </div>
  );
}

const DEFAULT_HEALTH = {
  dot: "bg-stone",
  text: "text-stone",
  bg: "bg-white/8 border-white/15",
  label: "Not Assessed",
};

export const HEALTH_STYLES: Record<
  string,
  { dot: string; text: string; bg: string; label: string }
> = {
  healthy: {
    dot: "bg-emerald",
    text: "text-emerald",
    bg: "bg-emerald/15 border-emerald/25",
    label: "Healthy",
  },
  monitoring: {
    dot: "bg-amber",
    text: "text-amber",
    bg: "bg-amber/15 border-amber/25",
    label: "Needs Monitoring",
  },
  attention: {
    dot: "bg-rose",
    text: "text-rose",
    bg: "bg-rose/15 border-rose/25",
    label: "Needs Attention",
  },
  unassessed: DEFAULT_HEALTH,
};

export function HealthBadge({ health, light = false }: { health: string; light?: boolean }) {
  const s = HEALTH_STYLES[health] ?? DEFAULT_HEALTH;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
        light
          ? "border-black/10 bg-white/75 text-paper-foreground backdrop-blur-md"
          : `${s.bg} ${s.text} backdrop-blur-md`
      }`}
    >
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function Ring({
  value,
  label,
  size = 64,
  stroke = 4.5,
  darkTrack = false,
}: {
  value: number;
  label?: string;
  size?: number;
  stroke?: number;
  darkTrack?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 34;
  const circ = 2 * Math.PI * r;
  const dash = (clamped / 100) * circ;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 80 80" className="size-full -rotate-90">
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={darkTrack ? "rgba(255,255,255,0.1)" : "var(--stone)"}
          strokeOpacity={darkTrack ? 1 : 0.25}
          strokeWidth={stroke}
        />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="var(--lime)"
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center leading-none">
        <span
          className={`font-display font-semibold tabular-nums ${size >= 110 ? "text-2xl" : size >= 84 ? "text-base" : "text-xs"}`}
        >
          {clamped}%
        </span>
        {label && (
          <span
            className={`mt-1 max-w-full truncate uppercase tracking-wider text-white/65 ${
              size >= 84 ? "text-[8.5px]" : "text-[7px]"
            }`}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  children,
  className = "",
  light = false,
  compact = false,
  action,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  light?: boolean;
  compact?: boolean;
  action?: ReactNode;
}) {
  return (
    <section
      className={`rounded-3xl transition-colors ${compact ? "p-4" : "p-5 md:p-6"} ${light ? "glass-light" : "glass"} ${className}`}
    >
      {(title || action) && (
        <div className={`${compact ? "mb-3" : "mb-4"} flex items-center justify-between gap-3`}>
          <div>
            {title && <h3 className="text-sm font-semibold tracking-tight">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Heading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        {eyebrow && <p className="mt-1 text-xs font-medium text-muted-foreground">{eyebrow}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Empty({
  title = "Nothing recorded yet",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="py-10 text-center">
      <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl glass-pill text-botanic">
        <Leaf className="size-5" />
      </div>
      <h3 className="text-base font-medium">{title}</h3>
      {children && <div className="mt-2 text-xs text-muted-foreground">{children}</div>}
    </div>
  );
}

export function PlantCard({
  plant,
  careRate,
  actions,
}: {
  plant: Plant;
  careRate?: number | undefined;
  actions?: ReactNode;
}) {
  const sp = findSpecies(plant.scientific_name) ?? findSpecies(plant.common_name);
  const isDemo = plant.id.startsWith("demo-");
  const progress =
    careRate ??
    (plant.health === "healthy"
      ? 92
      : plant.health === "monitoring"
        ? 68
        : plant.health === "attention"
          ? 38
          : 50);

  const targetLink =
    isDemo && sp
      ? ({ to: "/encyclopedia/$slug", params: { slug: sp.slug } } as const)
      : ({ to: "/plants/$id", params: { id: plant.id } } as const);

  return (
    <article className="glass-card-dark group relative flex flex-col overflow-hidden rounded-[22px] p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20">
      <div className="relative h-40 overflow-hidden rounded-2xl bg-ink">
        <Photo
          src={plant.photo_url}
          fallbackSlug={sp?.slug}
          alt={plant.common_name ?? plant.nickname}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/15" />
        <div className="absolute left-2.5 top-2.5">
          <HealthBadge health={plant.health} />
        </div>
        <Button
          asChild
          variant="glass"
          size="icon"
          className="absolute right-2.5 top-2.5 size-8 rounded-full bg-black/45 backdrop-blur-md hover:bg-lime hover:text-lime-foreground"
          title="Open plant"
        >
          <Link {...targetLink} aria-label={`Open ${plant.nickname}`}>
            <ArrowUpRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            {...targetLink}
            className="block truncate font-display text-base font-semibold hover:text-lime"
          >
            {plant.nickname}
          </Link>
          <p className="truncate text-[11px] italic text-muted-foreground">
            {plant.scientific_name ?? plant.common_name ?? "Species not recorded"}
          </p>
        </div>
        <Ring value={progress} size={46} stroke={4} darkTrack />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-foreground/85">
        <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1">
          <MapPin className="size-3 text-botanic" />
          <span className="max-w-[90px] truncate">
            {plant.location ?? (plant.environment === "outdoor" ? "Outdoor" : "Indoor")}
          </span>
        </span>
        <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1">
          <Droplets className="size-3 text-lime" />
          {plant.last_watered ? plant.last_watered.slice(5) : "Soil check"}
        </span>
        <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1">
          <Sun className="size-3 text-amber" />
          <span className="max-w-[80px] truncate">{plant.sunlight ?? sp?.light ?? "Indirect"}</span>
        </span>
      </div>

      {actions && (
        <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-white/8 pt-2.5">
          {actions}
        </div>
      )}
    </article>
  );
}

export const meta = (title: string, description: string) => ({
  meta: [
    { title: `${title} · Plant Parent Assistant` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · Plant Parent Assistant` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
