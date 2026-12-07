import type { SupabaseClient } from '@supabase/supabase-js';

export type BookStatus = 'lendo' | 'quero_ler' | 'finalizado';
export type HighlightColor = 'amber' | 'blue' | 'green' | 'rose';

export interface BookReviewData {
  rating?: number | null;
  favoriteCharacter?: string | null;
  favoriteQuote?: string | null;
  review?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  activeDays?: number | null;
  readingMinutes?: number | null;
  bestDayPages?: number | null;
}

export function parseBookReview(raw: string | null | undefined): BookReviewData {
  if (!raw || !raw.trim()) return {};
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as BookReviewData & { __ibread_review?: boolean };
      if (parsed && typeof parsed === 'object') {
        return {
          rating: typeof parsed.rating === 'number' ? parsed.rating : null,
          favoriteCharacter: parsed.favoriteCharacter ?? null,
          favoriteQuote: parsed.favoriteQuote ?? null,
          review: parsed.review ?? null,
          startedAt: parsed.startedAt ?? null,
          finishedAt: parsed.finishedAt ?? null,
          activeDays: typeof parsed.activeDays === 'number' ? parsed.activeDays : null,
          readingMinutes: typeof parsed.readingMinutes === 'number' ? parsed.readingMinutes : null,
          bestDayPages: typeof parsed.bestDayPages === 'number' ? parsed.bestDayPages : null,
        };
      }
    } catch {
      // fallback para texto legado
    }
  }
  return { review: trimmed };
}

export function serializeBookReview(data: BookReviewData): string {
  return JSON.stringify({
    __ibread_review: true,
    ...data,
  });
}

export function hasBookReviewContent(raw: string | null | undefined): boolean {
  const parsed = parseBookReview(raw);
  return Boolean(
    (parsed.rating && parsed.rating > 0) ||
      parsed.favoriteCharacter?.trim() ||
      parsed.favoriteQuote?.trim() ||
      parsed.review?.trim()
  );
}

export interface Book {
  id: string;
  user_id?: string | null;
  title: string;
  author: string;
  description?: string | null;
  cover_url: string | null;
  pdf_url: string | null;
  current_page: number;
  total_pages: number;
  last_cfi?: string | null;
  category?: string | null;
  series_order?: number | null;
  status?: BookStatus | null;
  personal_notes?: string | null;
  updated_at: string;
  created_at?: string;
}

export interface BookBookmark {
  id: string;
  user_id: string;
  book_id: string;
  cfi: string | null;
  page_number: number;
  chapter_title: string | null;
  created_at: string;
}

export interface BookHighlight {
  id: string;
  user_id: string;
  book_id: string;
  cfi: string | null;
  page_number: number;
  selected_text: string;
  note: string | null;
  color: HighlightColor;
  chapter_title: string | null;
  created_at: string;
}

export const HIGHLIGHT_STYLES: Record<
  HighlightColor,
  { label: string; dot: string; border: string; bg: string; epubFill: string }
> = {
  amber: {
    label: 'Âmbar',
    dot: 'bg-amber-300',
    border: 'border-l-amber-400',
    bg: 'bg-amber-50/70',
    epubFill: '#FCD34D',
  },
  blue: {
    label: 'Azul',
    dot: 'bg-sky-300',
    border: 'border-l-sky-400',
    bg: 'bg-sky-50/70',
    epubFill: '#7DD3FC',
  },
  green: {
    label: 'Verde',
    dot: 'bg-emerald-300',
    border: 'border-l-emerald-400',
    bg: 'bg-emerald-50/70',
    epubFill: '#6EE7B7',
  },
  rose: {
    label: 'Rosa',
    dot: 'bg-rose-300',
    border: 'border-l-rose-400',
    bg: 'bg-rose-50/70',
    epubFill: '#FDA4AF',
  },
};

export function extractStoragePath(urlOrPath: string | null | undefined, bucket: string): string | null {
  if (!urlOrPath) return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;

  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return trimmed.replace(/^\/+/, '');
  }

  const markers = [
    `/storage/v1/object/public/${bucket}/`,
    `/storage/v1/object/sign/${bucket}/`,
    `/storage/v1/object/authenticated/${bucket}/`,
  ];

  for (const marker of markers) {
    const idx = trimmed.indexOf(marker);
    if (idx !== -1) {
      const rawPath = trimmed.slice(idx + marker.length).split('?')[0];
      return rawPath ? decodeURIComponent(rawPath) : null;
    }
  }

  return null;
}

export async function deleteBookWithAssets(
  supabase: SupabaseClient,
  book: Pick<Book, 'id' | 'pdf_url' | 'cover_url'>
): Promise<void> {
  const { error: dbError } = await supabase.from('books').delete().eq('id', book.id);
  if (dbError) throw dbError;

  const filePath = extractStoragePath(book.pdf_url, 'pdfs');
  if (filePath) {
    const { error: pdfErr } = await supabase.storage.from('pdfs').remove([filePath]);
    if (pdfErr) console.error('Erro ao remover arquivo do bucket pdfs:', pdfErr);
  }

  const coverPath = extractStoragePath(book.cover_url, 'covers');
  if (coverPath) {
    const { error: coverErr } = await supabase.storage.from('covers').remove([coverPath]);
    if (coverErr) console.error('Erro ao remover capa do bucket covers:', coverErr);
  }
}

export function getBookProgressPercent(
  book: Pick<Book, 'current_page' | 'total_pages' | 'status'>
): number {
  if (book.status === 'finalizado') return 100;
  if (!book.total_pages || book.total_pages <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((book.current_page / book.total_pages) * 100)));
}

export function normalizeSearchText(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
