// Maps encyclopedia species slugs to verified species-specific botanical photographs.
import { SPECIES } from "./species";

const KNOWN_SLUGS = new Set(SPECIES.map((s) => s.slug));
const pointers = import.meta.glob<{ url: string }>("../assets/species/*.jpg.asset.json", {
  eager: true,
  import: "default",
});
const assetMap: Record<string, string> = {};
for (const [path, p] of Object.entries(pointers)) {
  const slug = path.split("/").pop()?.replace(".jpg.asset.json", "");
  if (slug) assetMap[slug] = p.url;
}

export const speciesImage = (slug: string): string | undefined => {
  if (assetMap[slug]) return assetMap[slug];
  if (KNOWN_SLUGS.has(slug)) return `/species/${slug}.jpg`;
  return undefined;
};
