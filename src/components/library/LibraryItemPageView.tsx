'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BookOpen, Clapperboard, Loader2, Monitor, PenLine, Save, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useLibraryEntryEditor } from '@/hooks/useLibraryEntryEditor';
import { type LibraryItem } from '@/data/library';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format-date';
import { GrainOverlay } from '@/components/GrainOverlay';
import {
  entryPosterImages,
  getCreatorLabel,
  getRelatedItems,
  getRelationshipLabel,
  getSeriesInfo,
  getStatusColor,
  libraryItemHref,
  resolveEntryPresentation,
} from '@/lib/library-utils';
import { getItemTier } from '@/data/library-tiers';
import TierBadge from './TierBadge';
import LibraryModalCoverCarousel from './LibraryModalCoverCarousel';
import { Breadcrumbs } from '@/components/Breadcrumbs';

function formatStatus(status: string) {
  return status
    .split('-')
    .map((w) => (w === 'to' ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function getTypeIcon(type: string, size: 'sm' | 'lg' = 'lg') {
  const cls = size === 'sm' ? 'w-5 h-5' : 'w-8 h-8';
  switch (type) {
    case 'book':
      return <BookOpen className={cls} />;
    case 'movie':
      return <Clapperboard className={cls} />;
    case 'series':
      return <Monitor className={cls} />;
    default:
      return null;
  }
}

const NOTEBOOK_LINE_HEIGHT_PX = 28;

function notebookRulesBackgroundImage() {
  const rule = NOTEBOOK_LINE_HEIGHT_PX - 1;
  return `repeating-linear-gradient(
    to bottom,
    transparent,
    transparent ${rule}px,
    color-mix(in oklch, var(--border) 65%, transparent) ${rule}px,
    color-mix(in oklch, var(--border) 65%, transparent) ${NOTEBOOK_LINE_HEIGHT_PX}px
  )`;
}

function JournalRule({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 border-b border-dashed border-border/80 pb-2 font-body text-[0.7rem] font-medium uppercase tracking-[0.22em] text-muted-foreground">
      {children}
    </p>
  );
}

function NotebookRuledLines({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={className}
      style={{ backgroundImage: notebookRulesBackgroundImage() }}
    />
  );
}

/** Percent positions for a loose pile (up to 15 pages); cards overlap by design. */
const SEE_ALSO_PILE = [
  { left: 2, top: 2, rotate: -9 },
  { left: 14, top: 10, rotate: 6 },
  { left: 27, top: 0, rotate: -4 },
  { left: 40, top: 14, rotate: 8 },
  { left: 53, top: 4, rotate: -7 },
  { left: 66, top: 16, rotate: 5 },
  { left: 79, top: 6, rotate: -5 },
  { left: 8, top: 34, rotate: 7 },
  { left: 22, top: 28, rotate: -6 },
  { left: 36, top: 38, rotate: 4 },
  { left: 50, top: 30, rotate: -8 },
  { left: 64, top: 40, rotate: 3 },
  { left: 78, top: 32, rotate: -4 },
  { left: 18, top: 58, rotate: 5 },
  { left: 46, top: 54, rotate: -7 },
] as const;

function SeeAlsoScattered({
  fromItem,
  relatedItems,
}: {
  fromItem: LibraryItem;
  relatedItems: LibraryItem[];
}) {
  return (
    <section className="overflow-visible border-t border-border pt-8">
      <JournalRule>See also</JournalRule>
      <div className="relative mx-auto w-full max-w-5xl overflow-visible pb-6 pt-4">
        <ul className="relative mx-auto w-full overflow-visible" style={{ minHeight: 480 }}>
          {relatedItems.map((related, index) => {
            const slot = SEE_ALSO_PILE[index % SEE_ALSO_PILE.length];
            const relation = getRelationshipLabel(fromItem, related);
            const showRelation = relation !== 'Related';

            return (
              <li
                key={related.id}
                className="group/page absolute w-[6.75rem] transition-[z-index] duration-300 hover:z-50 sm:w-28"
                style={{
                  left: `${slot.left}%`,
                  top: `${slot.top}%`,
                  zIndex: index + 1,
                }}
              >
                <Link
                  href={libraryItemHref(related)}
                  className="block overflow-hidden rounded-sm bg-background ring-1 ring-border/50 transition-transform duration-300 group-hover/page:scale-[1.03] group-hover/page:rotate-0"
                  style={{ transform: `rotate(${slot.rotate}deg)` }}
                >
                  <div className="relative aspect-2/3 w-full bg-muted">
                    {related.coverImage ? (
                      <Image
                        src={related.coverImage}
                        alt=""
                        fill
                        sizes="112px"
                        className="object-cover"
                      />
                    ) : (
                      <RelatedTypeFallback type={related.type} />
                    )}
                  </div>
                  <div className="border-t border-border/45 font-body">
                    {showRelation && (
                      <span className="block px-1 pt-1 text-[0.55rem] font-medium uppercase tracking-[0.12em] text-muted-foreground line-clamp-1">
                        {relation}
                      </span>
                    )}
                    <p
                      className={cn(
                        'line-clamp-2 px-1 text-[0.65rem] font-semibold leading-tight text-foreground transition-colors group-hover:text-primary sm:text-[0.7rem]',
                        showRelation ? 'pb-1' : 'py-1'
                      )}
                    >
                      {related.title}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function YassensNotesSection({
  notes,
  canEdit = false,
  draftNotes,
  onDraftNotesChange,
}: {
  notes: string;
  canEdit?: boolean;
  draftNotes?: string;
  onDraftNotesChange?: (value: string) => void;
}) {
  const linePx = NOTEBOOK_LINE_HEIGHT_PX;
  const emptyVisibleLines = 11;
  const displayNotes = canEdit ? (draftNotes ?? '') : notes;
  const hasNotes = displayNotes.length > 0;

  return (
    <section
      aria-labelledby="library-item-notes-heading"
      className="border-t border-border pt-8 md:pt-10"
    >
      <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p
          id="library-item-notes-heading"
          className="font-body text-lg font-semibold tracking-tight text-foreground md:text-xl"
        >
          Yassen&rsquo;s notes
        </p>
        {canEdit && (
          <span className="text-[0.65rem] font-medium uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">
            Local dev — saves to library-items.json
          </span>
        )}
      </div>

      <div
        className="relative overflow-hidden rounded-sm bg-muted/15 ring-1 ring-border/40"
        style={{ minHeight: linePx * emptyVisibleLines }}
      >
        <NotebookRuledLines className="pointer-events-none absolute inset-0 opacity-90" />
        <div className="relative px-3 py-3 sm:px-4 sm:py-4">
          {canEdit && onDraftNotesChange ? (
            <Textarea
              value={draftNotes ?? ''}
              onChange={(e) => onDraftNotesChange(e.target.value)}
              placeholder="Thoughts, quotes, what stuck with you…"
              rows={emptyVisibleLines}
              className={cn(
                'resize-y border-0 bg-transparent p-0 font-body text-base text-foreground shadow-none ring-0',
                'placeholder:text-muted-foreground/70 focus-visible:ring-0 focus-visible:ring-offset-0 md:text-lg'
              )}
              style={{ lineHeight: `${linePx}px` }}
            />
          ) : hasNotes ? (
            <p
              className="whitespace-pre-wrap font-body text-base text-foreground md:text-lg"
              style={{ lineHeight: `${linePx}px` }}
            >
              {notes}
            </p>
          ) : (
            <div className="font-body" style={{ lineHeight: `${linePx}px` }}>
              <div
                className="flex items-center gap-2 text-foreground/85"
                style={{ minHeight: linePx }}
              >
                <PenLine className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="text-sm font-medium sm:text-base">Still blank</span>
              </div>
              <p
                className="max-w-md text-sm text-muted-foreground sm:text-[0.95rem]"
                style={{ minHeight: linePx * 2 }}
              >
                I haven&rsquo;t jotted anything down for this one yet. When I do, it&rsquo;ll sit on
                these lines like everything else in the library.
              </p>
              <p className="sr-only">No personal notes for this library item yet.</p>
              <div aria-hidden className="pointer-events-none">
                {Array.from({ length: emptyVisibleLines - 3 }).map((_, i) => (
                  <span
                    key={i}
                    className="block text-transparent select-none"
                    style={{ height: linePx }}
                  >
                    &nbsp;
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function LibraryItemPageView({
  item,
  allItems,
  entryIndex = null,
}: {
  item: LibraryItem;
  allItems: LibraryItem[];
  entryIndex?: number | null;
}) {
  const { displayItem, draft, setDraft, canEdit, isDirty, isSaving, resetDraft, handleSave } =
    useLibraryEntryEditor(item, entryIndex);

  const activeEntry =
    entryIndex !== null && entryIndex >= 0 && (displayItem.entries?.length ?? 0) > entryIndex
      ? displayItem.entries![entryIndex]
      : undefined;

  const presentation = resolveEntryPresentation(displayItem, activeEntry);
  const posterImages = useMemo(
    () => entryPosterImages(displayItem, activeEntry),
    [displayItem, activeEntry]
  );

  const creatorLabel = presentation.byline ? presentation.byline : getCreatorLabel(displayItem);
  const seriesInfo = displayItem.series ? getSeriesInfo(displayItem, allItems) : null;
  const relatedItems = getRelatedItems(displayItem, allItems, 15);
  const savedNotes = (activeEntry?.notes ?? displayItem.notes ?? '').trim();

  const completedOn = activeEntry?.dateCompleted ?? displayItem.dateCompleted;
  const startedOn = activeEntry?.dateStarted ?? displayItem.dateStarted;
  const status = activeEntry?.status ?? displayItem.status;

  const outboundLinks = useMemo(() => collectOutboundLinks(displayItem), [displayItem]);
  const tierId = getItemTier(displayItem.id);
  const releaseYear =
    typeof displayItem.year === 'number' &&
    Number.isFinite(displayItem.year) &&
    displayItem.year > 0
      ? displayItem.year
      : null;
  const description = displayItem.description?.trim() ?? '';
  const isInProgress = status === 'in-progress';
  const showJournalMeta =
    tierId != null ||
    status !== 'completed' ||
    (startedOn != null && isInProgress) ||
    releaseYear != null;

  return (
    <div
      className={cn(
        'relative isolate border-t border-border/40 bg-muted/30 px-4 pt-4 sm:px-6 md:pt-6',
        canEdit && isDirty ? 'pb-32 md:pb-36' : 'pb-20 md:pb-24'
      )}
    >
      <JournalRuledBackground />
      <GrainOverlay
        variant="hero"
        className="pointer-events-none absolute inset-0 opacity-20 mix-blend-multiply dark:opacity-10 dark:mix-blend-overlay"
      />

      <div className="relative z-20 mx-auto w-full max-w-5xl">
        <Breadcrumbs
          className="mb-0"
          items={[
            { label: 'Home', href: '/' },
            { label: 'Library', href: '/library' },
            { label: presentation.title },
          ]}
        />
      </div>

      <article className="relative z-10 mx-auto mt-8 max-w-5xl overflow-visible bg-background ring-1 ring-border/50 md:mt-10">
        <JournalMarginLine />

        {completedOn && (
          <time
            dateTime={completedOn}
            className="pointer-events-none absolute right-4 top-5 z-20 max-w-[45%] text-right text-lg font-semibold leading-none text-foreground sm:right-6 sm:top-7 md:right-10 md:top-9 md:text-xl"
            style={{ fontFamily: 'var(--font-scribble)' }}
          >
            {formatDate(completedOn)}
          </time>
        )}

        <div className="relative z-10 space-y-10 pl-12 pr-4 pt-8 font-body sm:pl-14 sm:pr-6 md:pl-16 md:pr-10 md:pt-10">
          <header className="space-y-6">
            <div className="flex flex-row items-start gap-4 sm:gap-6 md:gap-10">
              <figure className="shrink-0 self-start">
                <LibraryModalCoverCarousel
                  images={posterImages}
                  alt={presentation.title}
                  fallbackIcon={getTypeIcon(displayItem.type)}
                  frameClassName="rounded-lg"
                  imageFit="cover"
                />
                {outboundLinks.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {outboundLinks.map(({ platform, url }) => (
                      <Link
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex rounded-md px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wide transition-opacity hover:opacity-90 ${linkBadgeClass(platform)}`}
                      >
                        {linkBadgeLabel(platform)}
                      </Link>
                    ))}
                  </div>
                )}
                {presentation.subtitle && (
                  <figcaption className="mt-2 text-[0.65rem] uppercase tracking-[0.16em] text-muted-foreground">
                    {presentation.subtitle}
                  </figcaption>
                )}
              </figure>

              <div className="min-w-0 flex-1 space-y-4">
                <h1 className="mt-3 font-heading text-3xl font-bold leading-[1.08] tracking-tight text-foreground sm:mt-4 sm:text-4xl md:mt-6 md:text-5xl">
                  {presentation.title}
                </h1>

                {creatorLabel && (
                  <p className="text-sm text-muted-foreground md:text-base">by {creatorLabel}</p>
                )}

                {(displayItem.series && displayItem.seriesOrder != null) || seriesInfo ? (
                  <p className="text-sm text-muted-foreground/90">
                    {displayItem.series && displayItem.seriesOrder != null && (
                      <span>
                        {displayItem.series} #{displayItem.seriesOrder}
                      </span>
                    )}
                    {seriesInfo && (
                      <span className={displayItem.series ? ' · ' : ''}>
                        Part {seriesInfo.currentIndex + 1} of {seriesInfo.totalItems}
                      </span>
                    )}
                  </p>
                ) : null}

                {showJournalMeta && (
                  <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                    {tierId != null && (
                      <JournalMetaRow label="Tier">
                        <TierBadge itemId={displayItem.id} size="md" />
                      </JournalMetaRow>
                    )}
                    {status !== 'completed' && (
                      <JournalMetaRow label="Status">
                        <span
                          className={`rounded-sm px-1.5 py-0.5 text-xs ${getStatusColor(status)}`}
                        >
                          {formatStatus(status)}
                        </span>
                      </JournalMetaRow>
                    )}
                    {startedOn && status === 'in-progress' && (
                      <JournalMetaRow label="Started">
                        <time dateTime={startedOn}>{formatDate(startedOn)}</time>
                      </JournalMetaRow>
                    )}
                    {releaseYear != null && (
                      <JournalMetaRow label="Released">
                        <span>{releaseYear}</span>
                      </JournalMetaRow>
                    )}
                  </dl>
                )}

                {displayItem.genre.length > 0 && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {displayItem.genre.join(' · ')}
                  </p>
                )}

                {description.length > 0 && (
                  <section className="pt-2">
                    <blockquote className="font-body text-sm italic leading-relaxed text-foreground/90 md:text-base md:leading-relaxed">
                      <p>
                        <span
                          className="font-body text-2xl not-italic leading-none text-primary/40"
                          aria-hidden
                        >
                          &ldquo;
                        </span>
                        {description}
                        <span
                          className="font-body text-2xl not-italic leading-none text-primary/40"
                          aria-hidden
                        >
                          &rdquo;
                        </span>
                      </p>
                    </blockquote>
                  </section>
                )}

                {(displayItem.entries?.length ?? 0) > 1 && (
                  <nav className="flex flex-wrap gap-3 pt-1" aria-label="Engagements">
                    {displayItem.entries!.map((entry, idx) => {
                      const label =
                        entry.subtitle?.trim() ||
                        entry.displayTitle?.trim() ||
                        (entry.dateCompleted
                          ? formatDate(entry.dateCompleted)
                          : `Entry ${idx + 1}`);
                      const isActive = entryIndex === idx;
                      return isActive ? (
                        <span
                          key={idx}
                          className="border-b-2 border-primary pb-0.5 text-xs font-medium text-foreground"
                        >
                          {label}
                        </span>
                      ) : (
                        <Link
                          key={idx}
                          href={libraryItemHref(displayItem, idx)}
                          className="border-b border-transparent pb-0.5 text-xs text-muted-foreground transition-colors hover:border-muted-foreground/40 hover:text-foreground"
                        >
                          {label}
                        </Link>
                      );
                    })}
                  </nav>
                )}
              </div>
            </div>
          </header>

          <YassensNotesSection
            notes={savedNotes}
            canEdit={canEdit}
            draftNotes={draft.notes}
            onDraftNotesChange={
              canEdit ? (value) => setDraft((d) => ({ ...d, notes: value })) : undefined
            }
          />

          {relatedItems.length > 0 && (
            <div className="pt-10 md:pt-12">
              <SeeAlsoScattered fromItem={displayItem} relatedItems={relatedItems} />
            </div>
          )}
        </div>

        <JournalSheetFooter />
      </article>

      {canEdit && isDirty && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-amber-500/40 bg-background/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
          <div className="mx-auto flex max-w-5xl items-center justify-end gap-2">
            <span className="mr-auto text-[11px] font-medium uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">
              Unsaved changes
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={resetDraft}
              disabled={isSaving}
              className="h-8 px-2 text-xs"
            >
              <Undo2 className="mr-1 h-3.5 w-3.5" />
              Reset
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="h-8 px-3 text-xs"
            >
              {isSaving ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="mr-1 h-3.5 w-3.5" />
              )}
              Save notes
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function JournalMetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="text-[0.65rem] uppercase tracking-[0.16em]">{label}</dt>
      <dd className="m-0 text-foreground">{children}</dd>
    </div>
  );
}

function RelatedTypeFallback({ type }: { type: LibraryItem['type'] }) {
  return (
    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
      {getTypeIcon(type)}
    </div>
  );
}

function JournalRuledBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-60"
      style={{ backgroundImage: notebookRulesBackgroundImage() }}
    />
  );
}

function JournalMarginLine() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute bottom-0 left-5 top-0 w-px bg-primary/12 sm:left-6 md:left-7"
    />
  );
}

function JournalSheetFooter() {
  return (
    <div
      aria-hidden
      className="h-3 border-t border-border/50 bg-linear-to-b from-muted/25 to-transparent"
    />
  );
}

function linkBadgeLabel(platform: string) {
  const p = platform.toLowerCase();
  if (p === 'imdb') return 'IMDb';
  if (p === 'goodreads') return 'Goodreads';
  if (p === 'netflix') return 'Netflix';
  if (p === 'amazon') return 'Amazon';
  if (p === 'spotify') return 'Spotify';
  if (p === 'youtube') return 'YouTube';
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

function linkBadgeClass(platform: string) {
  const p = platform.toLowerCase();
  switch (p) {
    case 'imdb':
      return 'bg-[#F5C518] text-black';
    case 'goodreads':
      return 'bg-[#553B08] text-[#D4D0C4]';
    case 'netflix':
      return 'bg-[#E50914] text-white';
    case 'amazon':
      return 'bg-[#FF9900] text-black';
    case 'spotify':
      return 'bg-[#1DB954] text-black';
    case 'youtube':
      return 'bg-[#FF0000] text-white';
    default:
      return 'bg-primary text-primary-foreground';
  }
}

function platformFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('imdb')) return 'imdb';
    if (host.includes('goodreads')) return 'goodreads';
    if (host.includes('netflix')) return 'netflix';
    if (host.includes('amazon') || host.includes('audible')) return 'amazon';
    if (host.includes('spotify')) return 'spotify';
    if (host.includes('youtube') || host.includes('youtu.be')) return 'youtube';
  } catch {
    /* ignore */
  }
  return 'link';
}

function collectOutboundLinks(item: LibraryItem): { platform: string; url: string }[] {
  const out: { platform: string; url: string }[] = [];
  const seen = new Set<string>();

  const add = (platform: string, url: string | undefined) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ platform, url });
  };

  if (item.links) {
    for (const [platform, url] of Object.entries(item.links)) {
      add(platform, url);
    }
  }

  if (item.externalUrl) {
    const platform = platformFromUrl(item.externalUrl);
    add(platform, item.externalUrl);
  }

  return out;
}
