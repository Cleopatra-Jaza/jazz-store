export interface RelatedProduct {
  slug: string;
  name: string;
  category: string;
  gender: string;
  active?: boolean;
}

export function pickRelated<T extends RelatedProduct>(
  current: RelatedProduct,
  all: T[],
  limit: number = 4
): T[] {
  if (limit <= 0) return [];
  const candidates = all.filter(
    (p) => p.slug !== current.slug && p.active !== false
  );
  const sameCategory = candidates
    .filter((p) => p.category === current.category)
    .sort((a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug));
  const sameGender = candidates
    .filter((p) => p.gender === current.gender && p.category !== current.category)
    .sort((a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug));
  const sameCategorySlugs = new Set(sameCategory.map((p) => p.slug));
  const sameGenderSlugs = new Set(sameGender.map((p) => p.slug));
  const rest = candidates
    .filter((p) => !sameCategorySlugs.has(p.slug) && !sameGenderSlugs.has(p.slug))
    .sort((a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug));

  const ordered: T[] = [];
  const seen = new Set<string>();
  for (const group of [sameCategory, sameGender, rest]) {
    for (const p of group) {
      if (ordered.length >= limit) break;
      if (seen.has(p.slug)) continue;
      seen.add(p.slug);
      ordered.push(p);
    }
    if (ordered.length >= limit) break;
  }
  return ordered.slice(0, limit);
}