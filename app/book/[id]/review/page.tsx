"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import {
  ensureUserStats,
  fetchAndBuildBadgeContext,
  getBookTelemetry,
  getLocalDateString,
  markSocialShareSignal,
  syncUnlockedBadges,
  type Badge,
  type BookTelemetry,
  type UserStats,
} from '@/lib/gamification';
import {
  parseBookReview,
  serializeBookReview,
  type Book,
  type BookHighlight,
  type BookReviewData,
} from '@/lib/types';
import { playAchievementSparkle } from '@/lib/sounds';
import SocialShareModal from '@/components/SocialShareModal';
import { BadgeEmblem } from '@/components/LiteraryIcons';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookMarked,
  Calendar,
  Check,
  Clock,
  Flame,
  Gauge,
  Highlighter,
  Loader2,
  Share2,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';

const RATING_LABELS: Record<number, string> = {
  1: 'Não funcionou pra mim',
  2: 'Leitura ok',
  3: 'Bom livro',
  4: 'Muito bom!',
  5: 'Favorito da vida!',
};

function toYmd(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return getLocalDateString();
  const match = isoOrDate.match(/^\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return getLocalDateString();
  return getLocalDateString(d);
}

function diffDaysInclusive(startYmd: string, endYmd: string): number {
  const s = new Date(`${startYmd}T12:00:00`);
  const e = new Date(`${endYmd}T12:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const days = Math.round((e.getTime() - s.getTime()) / 86400000);
  return Math.max(1, days + 1);
}

function formatDuration(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '—';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export default function BookReviewPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [userId, setUserId] = useState<string | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [allBooks, setAllBooks] = useState<Book[]>([]);
  const [highlights, setHighlights] = useState<BookHighlight[]>([]);
  const [bookmarksCount, setBookmarksCount] = useState(0);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [unlockedBadgeIds, setUnlockedBadgeIds] = useState<string[]>([]);
  const [telemetry, setTelemetry] = useState<BookTelemetry | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [unlockedBadgeToast, setUnlockedBadgeToast] = useState<Badge | null>(null);
  const [isShareOpen, setIsShareOpen] = useState(false);

  // Campos editáveis do resumo pós-leitura
  const [rating, setRating] = useState<number>(5);
  const [favoriteCharacter, setFavoriteCharacter] = useState('');
  const [favoriteQuote, setFavoriteQuote] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [startedAt, setStartedAt] = useState(getLocalDateString());
  const [finishedAt, setFinishedAt] = useState(getLocalDateString());
  const [readingMinutesInput, setReadingMinutesInput] = useState<string>('');
  const [totalPagesInput, setTotalPagesInput] = useState<string>('');

  useEffect(() => {
    let active = true;

    async function load() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.replace('/');
        return;
      }
      const uid = session.user.id;
      if (!active || !id) return;
      setUserId(uid);

      const [bookRes, booksRes, hlRes, bmRes, loadedStats, badgeRes] = await Promise.all([
        supabase.from('books').select('*').eq('id', id).eq('user_id', uid).single(),
        supabase.from('books').select('*').eq('user_id', uid).order('updated_at', { ascending: false }),
        supabase
          .from('book_highlights')
          .select('*')
          .eq('book_id', id)
          .eq('user_id', uid)
          .order('created_at', { ascending: false }),
        supabase
          .from('book_bookmarks')
          .select('id', { count: 'exact', head: true })
          .eq('book_id', id)
          .eq('user_id', uid),
        ensureUserStats(supabase, uid),
        supabase.from('user_badges').select('badge_id').eq('user_id', uid),
      ]);

      if (!active) return;
      if (bookRes.error || !bookRes.data) {
        router.replace('/');
        return;
      }

      const loadedBook = bookRes.data as Book;
      const localTel = getBookTelemetry(uid, loadedBook.id);
      const existingReview = parseBookReview(loadedBook.personal_notes);

      setBook(loadedBook);
      setAllBooks((booksRes.data as Book[]) || [loadedBook]);
      setHighlights((hlRes.data as BookHighlight[]) || []);
      setBookmarksCount(bmRes.count ?? 0);
      setStats(loadedStats);
      setUnlockedBadgeIds(badgeRes.data?.map((b: { badge_id: string }) => b.badge_id) ?? []);
      setTelemetry(localTel);

      setRating(existingReview.rating && existingReview.rating > 0 ? existingReview.rating : 5);
      setFavoriteCharacter(existingReview.favoriteCharacter || '');
      setFavoriteQuote(existingReview.favoriteQuote || '');
      setReviewText(existingReview.review || '');
      setStartedAt(
        existingReview.startedAt ||
          localTel.firstReadDate ||
          toYmd(loadedBook.created_at)
      );
      setFinishedAt(
        existingReview.finishedAt ||
          localTel.lastReadDate ||
          toYmd(loadedBook.updated_at)
      );
      const initialMins =
        existingReview.readingMinutes && existingReview.readingMinutes > 0
          ? existingReview.readingMinutes
          : localTel.totalMinutes;
      setReadingMinutesInput(initialMins > 0 ? String(initialMins) : '');
      setTotalPagesInput(loadedBook.total_pages > 1 ? String(loadedBook.total_pages) : '');
      setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [id, router]);

  const effectiveTotalPages = useMemo(() => {
    const typed = Number(totalPagesInput);
    if (Number.isFinite(typed) && typed > 0) return Math.round(typed);
    if (book && book.total_pages > 0) return book.total_pages;
    return 0;
  }, [totalPagesInput, book]);

  const spanDays = useMemo(() => diffDaysInclusive(startedAt, finishedAt), [startedAt, finishedAt]);

  const activeDaysCount = useMemo(() => {
    return telemetry?.activeDates.length || 0;
  }, [telemetry]);

  const pagesPerDay = useMemo(() => {
    if (effectiveTotalPages <= 0) return 0;
    return Math.max(1, Math.round(effectiveTotalPages / spanDays));
  }, [effectiveTotalPages, spanDays]);

  const bestDayPages = useMemo(() => {
    if (!telemetry?.dailyPages) return 0;
    const vals = Object.values(telemetry.dailyPages);
    return vals.length > 0 ? Math.max(...vals) : 0;
  }, [telemetry]);

  const resolvedReadingMinutes = useMemo(() => {
    const manual = Number(readingMinutesInput);
    if (Number.isFinite(manual) && manual > 0) return Math.round(manual);
    if (telemetry && telemetry.totalMinutes > 0) return telemetry.totalMinutes;
    return 0;
  }, [readingMinutesInput, telemetry]);

  const estimatedMinutes = useMemo(() => {
    if (resolvedReadingMinutes > 0) return resolvedReadingMinutes;
    if (effectiveTotalPages > 1) return Math.round(effectiveTotalPages * 1.6);
    return 0;
  }, [resolvedReadingMinutes, effectiveTotalPages]);

  const currentReviewPayload: BookReviewData = useMemo(
    () => ({
      rating,
      favoriteCharacter: favoriteCharacter.trim() || null,
      favoriteQuote: favoriteQuote.trim() || null,
      review: reviewText.trim() || null,
      startedAt,
      finishedAt,
      activeDays: activeDaysCount || spanDays,
      readingMinutes: resolvedReadingMinutes || null,
      bestDayPages: bestDayPages || null,
    }),
    [
      rating,
      favoriteCharacter,
      favoriteQuote,
      reviewText,
      startedAt,
      finishedAt,
      activeDaysCount,
      spanDays,
      resolvedReadingMinutes,
      bestDayPages,
    ]
  );

  const runBadgeCheck = useCallback(
    async (uid: string, updatedBooksList: Book[]) => {
      if (!stats) return;
      const ctx = await fetchAndBuildBadgeContext(supabase, uid, updatedBooksList);
      const result = await syncUnlockedBadges(supabase, uid, stats, unlockedBadgeIds, ctx);
      if (result.newlyUnlocked.length > 0) {
        setUnlockedBadgeIds(result.updatedBadgeIds);
        setStats(result.updatedStats);
        playAchievementSparkle();
        setUnlockedBadgeToast(result.newlyUnlocked[0]);
        setTimeout(() => setUnlockedBadgeToast(null), 3500);
      }
    },
    [stats, unlockedBadgeIds]
  );

  const handleSaveReview = async (markAsFinished = true): Promise<Book | null> => {
    if (!book || !userId) return null;
    setSaving(true);
    try {
      const serialized = serializeBookReview(currentReviewPayload);
      const nextTotal =
        effectiveTotalPages > 0 ? effectiveTotalPages : Math.max(1, book.total_pages || 1);

      const updates: Partial<Book> = {
        personal_notes: serialized,
        updated_at: new Date().toISOString(),
        ...(effectiveTotalPages > 0 ? { total_pages: nextTotal } : {}),
        ...(markAsFinished
          ? {
              status: 'finalizado',
              total_pages: nextTotal,
              current_page: nextTotal,
            }
          : {}),
      };

      const { data, error } = await supabase
        .from('books')
        .update(updates)
        .eq('id', book.id)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;

      const updatedBook = (data as Book) || { ...book, ...updates };
      setBook(updatedBook);
      const nextBooksList = allBooks.map((b) => (b.id === updatedBook.id ? updatedBook : b));
      setAllBooks(nextBooksList);

      setSavedToast(
        markAsFinished && book.status !== 'finalizado'
          ? 'Livro concluído e review salva!'
          : 'Resumo e review salvos!'
      );
      setTimeout(() => setSavedToast(null), 2600);

      await runBadgeCheck(userId, nextBooksList);
      return updatedBook;
    } catch (err) {
      console.error('Erro ao salvar review:', err);
      alert('Não foi possível salvar suas impressões. Tente novamente.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleOpenSocialAfterSave = async () => {
    const savedBook = await handleSaveReview(book?.status === 'finalizado');
    if (savedBook) {
      setIsShareOpen(true);
    }
  };

  if (loading || !book) {
    return (
      <div className="min-h-screen bg-[#F8F9F7] flex items-center justify-center">
        <Loader2 className="animate-spin text-stone-300" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9F7] text-[#1A1A1A] font-sans pb-24">
      <div className="max-w-lg mx-auto px-6 pt-6 space-y-6">
        {/* ── TOPO ── */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-stone-200/70 text-xs font-bold text-stone-600 hover:text-[#1A1A1A] shadow-2xs"
          >
            <ArrowLeft size={14} />
            Voltar
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleOpenSocialAfterSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1A1A1A] text-white text-xs font-bold shadow-md shadow-black/10 hover:opacity-90 disabled:opacity-40 transition-opacity"
          >
            <Share2 size={13} />
            Publicar no Social
          </button>
        </header>

        {/* ── HERO DO LIVRO FINALIZADO ── */}
        <section className="bg-white rounded-3xl p-5 border border-stone-100 shadow-[0_18px_40px_rgba(0,0,0,0.04)] flex items-center gap-4">
          <div className="w-20 h-28 rounded-2xl overflow-hidden bg-stone-100 shadow-md flex-shrink-0 flex items-center justify-center">
            {book.cover_url ? (
              <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
            ) : (
              <BookMarked size={24} className="text-stone-300" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.2em] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 mb-2">
              <Sparkles size={10} />
              {book.status === 'finalizado' ? 'Leitura Concluída' : 'Diário Pós-Leitura'}
            </span>
            <h1
              className="text-2xl leading-tight text-[#1A1A1A] line-clamp-2"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              {book.title}
            </h1>
            <p className="text-xs font-medium text-stone-400 truncate mt-1">{book.author}</p>
          </div>
        </section>

        {/* ── ESTATÍSTICAS DA LEITURA ── */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg text-[#1A1A1A]" style={{ fontFamily: 'var(--font-serif)' }}>
              Sua Jornada neste Livro
            </h2>
            {effectiveTotalPages > 1 && (
              <span className="text-[10px] font-bold text-stone-400">
                {effectiveTotalPages} páginas
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-2xs">
              <div className="flex items-center gap-1.5 text-stone-400 mb-1.5">
                <Calendar size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Tempo total</span>
              </div>
              <p className="text-2xl font-black text-[#1A1A1A]">
                {spanDays === 1 ? '1 dia' : `${spanDays} dias`}
              </p>
              <p className="text-[10px] text-stone-400 mt-0.5">
                {activeDaysCount > 0 ? `${activeDaysCount} dias com sessão ativa` : 'Do início ao fim'}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-2xs">
              <div className="flex items-center gap-1.5 text-stone-400 mb-1.5">
                <Gauge size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Ritmo por dia</span>
              </div>
              <p className="text-2xl font-black text-[#1A1A1A]">
                {pagesPerDay > 0 ? `${pagesPerDay}` : '—'}{' '}
                <span className="text-xs font-semibold text-stone-400">
                  {pagesPerDay > 0 ? 'págs/dia' : ''}
                </span>
              </p>
              <p className="text-[10px] text-stone-400 mt-0.5">
                {bestDayPages > 0 ? `Recorde: ${bestDayPages} págs em 1 dia` : 'Média diária estimada'}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-2xs">
              <div className="flex items-center gap-1.5 text-stone-400 mb-1.5">
                <Clock size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Horas lendo</span>
              </div>
              <p className="text-2xl font-black text-[#1A1A1A]">
                {estimatedMinutes > 0 ? formatDuration(estimatedMinutes) : '—'}
              </p>
              <p className="text-[10px] text-stone-400 mt-0.5">
                {resolvedReadingMinutes > 0 ? 'Tempo registrado' : 'Estimativa pelas páginas'}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-2xs">
              <div className="flex items-center gap-1.5 text-stone-400 mb-1.5">
                <Highlighter size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Anotações</span>
              </div>
              <p className="text-2xl font-black text-[#1A1A1A]">{highlights.length}</p>
              <p className="text-[10px] text-stone-400 mt-0.5">
                {bookmarksCount} {bookmarksCount === 1 ? 'marcador salvo' : 'marcadores salvos'}
              </p>
            </div>
          </div>

          {/* Ajuste opcional de datas e páginas para ritmo exato */}
          <div className="bg-white rounded-2xl p-4 border border-stone-100 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
              Ajustar Período & Dados (opcional)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold text-stone-400 block mb-1">Início</label>
                <input
                  type="date"
                  value={startedAt}
                  onChange={(e) => setStartedAt(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold outline-none focus:border-[#1A1A1A]"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-stone-400 block mb-1">Conclusão</label>
                <input
                  type="date"
                  value={finishedAt}
                  onChange={(e) => setFinishedAt(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold outline-none focus:border-[#1A1A1A]"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-stone-400 block mb-1">
                  Total de páginas
                </label>
                <input
                  type="number"
                  min={1}
                  value={totalPagesInput}
                  onChange={(e) => setTotalPagesInput(e.target.value)}
                  placeholder="Ex: 320"
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold outline-none focus:border-[#1A1A1A]"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-stone-400 block mb-1">
                  Minutos lidos
                </label>
                <input
                  type="number"
                  min={0}
                  value={readingMinutesInput}
                  onChange={(e) => setReadingMinutesInput(e.target.value)}
                  placeholder={estimatedMinutes > 0 ? `Est. ${estimatedMinutes}` : 'Opcional'}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold outline-none focus:border-[#1A1A1A]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ── AVALIAÇÃO, PERSONAGEM & REVIEW ── */}
        <section className="bg-white rounded-3xl p-5 border border-stone-100 shadow-2xs space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                Sua Nota
              </span>
              <span className="text-xs font-bold text-amber-600">
                {rating}.0 / 5.0 · {RATING_LABELS[rating]}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`flex-1 py-2.5 rounded-2xl border flex items-center justify-center transition-all ${
                    n <= rating
                      ? 'bg-amber-50 border-amber-200 text-amber-500'
                      : 'bg-stone-50 border-stone-100 text-stone-300'
                  }`}
                  aria-label={`${n} estrelas`}
                >
                  <Star size={18} fill={n <= rating ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-stone-400 flex items-center gap-1.5 mb-2">
              <UserCheck size={12} />
              Personagem Favorito
            </label>
            <input
              type="text"
              value={favoriteCharacter}
              onChange={(e) => setFavoriteCharacter(e.target.value)}
              placeholder="Ex: Capitu, Sherlock Holmes, Kaladin..."
              className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#1A1A1A]"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-stone-400 block mb-2">
              Pequena Review & Impressões
            </label>
            <textarea
              rows={4}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="O que você achou da história, do ritmo ou do desfecho? Essas impressões podem ir direto para o seu post."
              className="w-full bg-stone-50 border border-stone-200 rounded-2xl p-3.5 text-sm leading-relaxed outline-none focus:border-[#1A1A1A] resize-none"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-stone-400 block mb-2">
              Frase ou Trecho Marcante (opcional)
            </label>
            <input
              type="text"
              value={favoriteQuote}
              onChange={(e) => setFavoriteQuote(e.target.value)}
              placeholder="Cole ou escreva uma citação memorável deste livro..."
              className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-3.5 py-2.5 text-xs font-medium outline-none focus:border-[#1A1A1A]"
            />
            {highlights.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-2 pb-1">
                {highlights.slice(0, 4).map((hl) => (
                  <button
                    key={hl.id}
                    type="button"
                    onClick={() => setFavoriteQuote(hl.selected_text)}
                    className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-[10px] font-medium text-stone-600 max-w-[200px] truncate flex-shrink-0"
                  >
                    “{hl.selected_text}”
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveReview(true)}
              className="py-3.5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-[#1A1A1A] text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
            >
              {saving ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}
              {book.status === 'finalizado' ? 'Salvar Review' : 'Concluir & Salvar'}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleOpenSocialAfterSave}
              className="py-3.5 rounded-2xl bg-[#1A1A1A] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-black/15 hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              <Share2 size={14} />
              Publicar Tudo no Social
            </button>
          </div>
        </section>

        <div className="text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-stone-400 hover:text-[#1A1A1A] transition-colors"
          >
            Ir para a estante principal
          </Link>
        </div>
      </div>

      {/* ── MODAL SOCIAL SHARE ── */}
      <SocialShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        book={book}
        books={allBooks}
        streakCount={stats?.streak_count ?? 0}
        initialMoment="finish_recap"
        unlockedBadgeIds={unlockedBadgeIds}
        userId={userId}
        reviewOverride={currentReviewPayload}
        onShared={() => {
          if (userId) {
            markSocialShareSignal(userId);
            runBadgeCheck(userId, allBooks);
          }
        }}
      />

      {/* ── TOAST SALVO / CONQUISTA ── */}
      <AnimatePresence>
        {(savedToast || unlockedBadgeToast) && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] bg-[#1A1A1A] text-white rounded-2xl px-4 py-3 shadow-2xl flex items-center gap-2.5"
          >
            {unlockedBadgeToast ? (
              <>
                <BadgeEmblem
                  badgeId={unlockedBadgeToast.id}
                  tier={unlockedBadgeToast.tier}
                  unlocked
                  size={34}
                />
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-amber-400">
                    Conquista Desbloqueada +{unlockedBadgeToast.xpReward} XP
                  </p>
                  <p className="text-xs font-bold">{unlockedBadgeToast.label}</p>
                </div>
              </>
            ) : (
              <>
                <Flame size={15} className="text-emerald-400" />
                <span className="text-xs font-bold">{savedToast}</span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
