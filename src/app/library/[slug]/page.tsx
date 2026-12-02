import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Layout from '@/components/Layout';
import { LibraryItemPageView } from '@/components/library/LibraryItemPageView';
import { getAllLibrarySlugs, getLibraryItemBySlug, getLibraryItems } from '@/data/library.server';
import { breadcrumbJsonLd } from '@/lib/structured-data';

export function generateStaticParams() {
  return getAllLibrarySlugs().map((slug) => ({ slug }));
}

function parseEntryIndex(raw: string | string[] | undefined): number | null {
  if (raw === undefined) return null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === '') return null;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getLibraryItemBySlug(slug);
  if (!item) return {};

  const title = item.title.replace(/\s*\(\d{4}\)\s*$/, '');
  const description =
    item.description.length > 160 ? `${item.description.slice(0, 157)}…` : item.description;

  return {
    title,
    description,
    alternates: { canonical: `/library/${slug}` },
    openGraph: {
      title,
      description,
      type: 'article',
      url: `/library/${slug}`,
      images: item.coverImage ? [{ url: item.coverImage, alt: item.title }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: item.coverImage ? [item.coverImage] : undefined,
    },
  };
}

export default async function LibraryItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ entry?: string | string[] }>;
}) {
  const { slug } = await params;
  const item = getLibraryItemBySlug(slug);
  if (!item) notFound();

  const entryIndex = parseEntryIndex((await searchParams).entry);
  const allItems = getLibraryItems();

  const jsonLd = breadcrumbJsonLd([
    { name: 'Home', href: '/' },
    { name: 'Library', href: '/library' },
    { name: item.title, href: `/library/${slug}` },
  ]);

  return (
    <Layout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LibraryItemPageView item={item} allItems={allItems} entryIndex={entryIndex} />
    </Layout>
  );
}
