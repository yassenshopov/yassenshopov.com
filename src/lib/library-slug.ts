/**
 * URL slugs for library item pages. Shared by the server catalogue and client links.
 */

export function slugifyLibraryItemTitle(title: string): string {
  const ascii = title
    .replace(/\s*\(\d{4}\)\s*$/, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  if (ascii) return ascii;

  let h = 0;
  for (let i = 0; i < title.length; i++) h = ((h << 5) - h + title.charCodeAt(i)) | 0;
  return `item-${Math.abs(h).toString(36)}`;
}

export function assignLibrarySlugs(items: { id: string; title: string }[]): Map<string, string> {
  const baseCounts = new Map<string, number>();
  for (const item of items) {
    const base = slugifyLibraryItemTitle(item.title);
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }

  const slugById = new Map<string, string>();
  for (const item of items) {
    const base = slugifyLibraryItemTitle(item.title);
    const slug = (baseCounts.get(base) ?? 0) > 1 ? `${base}-${item.id}` : base;
    slugById.set(item.id, slug);
  }

  return slugById;
}

/** Canonical path for a library item page (no origin). */
export function libraryItemPath(slug: string, entryIndex?: number | null): string {
  const base = `/library/${slug}`;
  if (entryIndex != null && entryIndex >= 0) {
    return `${base}?entry=${entryIndex}`;
  }
  return base;
}
