"use client";

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import {
  computeWrappedSummary,
  ensureUserStats,
  formatReadingDuration,
  getReadingHistory,
  hydrateCloudReadingState,
  type ReadingHistoryMap,
  type UserStats,
  type WrappedSummary,
} from '@/lib/gamification';
import { parseBookReview, type Book } from '@/lib/types';
import SocialShareModal, { type SocialMomentId } from '@/components/SocialShareModal';
import { ArrowLeft, Loader2, Sparkles, Trophy } from 'lucide-react';

export default function SocialStudioPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [unlockedBadgeIds, setUnlockedBadgeIds] = useState<string[]>([]);
  const [wrappedPeriod, setWrappedPeriod] = useState<'month' | 'year'>('year');
  const [studioMoment, setStudioMoment] = useState<SocialMomentId>('wrapped');
  const [studioKey, setStudioKey] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      const {
        data: { user: freshUser },
      } = await supabase.auth.getUser();
      if (!freshUser) {
        router.replace('/');
        return;
      }
      const uid = freshUser.id;
      if (!active) return;
      hydrateCloudReadingState(uid, freshUser.user_metadata);
      setUserId(uid);

      const [booksRes, loadedStats, badgeRes] = await Promise.all([
        supabase
          .from('books')
          .select('*')
          .eq('user_id', uid)
          .order('updated_at', { ascending: false }),
        ensureUserStats(supabase, uid),
        supabase.from('user_badges').select('badge_id').eq('user_id', uid),
      ]);

      if (!active) return;
      setBooks((booksRes.data as Book[]) || []);
      setStats(loadedStats);
      setUnlockedBadgeIds(badgeRes.data?.map((b: { badge_id: string }) => b.badge_id) ?? []);
      setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [router]);

  const readingHistory: ReadingHistoryMap = useMemo(() => {
    if (!userId) return {};
    const base = getReadingHistory(userId);
    const merged: ReadingHistoryMap = { ...base };
    for (const b of books) {
      if (b.status === 'finalizado') {
        const rev = parseBookReview(b.personal_notes);
        const ymd = (rev.finishedAt || b.updated_at || '').slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(ymd) && !merged[ymd]) {
          merged[ymd] = {
            pages: Math.max(10, Math.min(b.total_pages || 20, 60)),
            minutes: rev.readingMinutes ? Math.min(rev.readingMinutes, 90) : 25,
            bookIds: [b.id],
          };
        }
      }
    }
    return merged;
  }, [userId, books]);

  const wrappedSummary: WrappedSummary = useMemo(
    () =>
      computeWrappedSummary({
        period: wrappedPeriod,
        books,
        stats,
        history: readingHistory,
      }),
    [wrappedPeriod, books, stats, readingHistory]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9F7] flex items-center justify-center">
        <Loader2 className="animate-spin text-stone-300" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9F7] text-[#1A1A1A] font-sans pb-20">
      <div className="max-w-lg mx-auto px-6 pt-6 space-y-6">
        {/* Topo */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-stone-200/70 text-xs font-bold text-stone-600 hover:text-[#1A1A1A] shadow-2xs"
          >
            <ArrowLeft size={14} />
            Voltar
          </button>

          <span className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400">
            IBRead Social
          </span>
        </header>

        {/* ── IBREAD WRAPPED (RESUMO MENSAL / ANUAL) ── */}
        <section className="bg-[#1A1A1A] text-white rounded-3xl p-6 shadow-xl shadow-black/15 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.22em] text-amber-400 flex items-center gap-1">
                <Trophy size={11} />
                IBRead Wrapped
              </p>
              <h1
                className="text-2xl leading-tight mt-0.5"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Resumo · {wrappedSummary.periodLabel}
              </h1>
            </div>

            <div className="flex bg-white/10 p-1 rounded-full gap-1">
              {([
                { id: 'month', label: 'Mês' },
                { id: 'year', label: 'Ano' },
              ] as const).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setWrappedPeriod(p.id)}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold transition-colors ${
                    wrappedPeriod === p.id ? 'bg-white text-[#1A1A1A]' : 'text-stone-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white/10 rounded-2xl p-3">
              <p className="text-[9px] uppercase tracking-wider text-stone-400 font-bold">Livros</p>
              <p className="text-xl font-black mt-0.5 tabular-nums">
                {wrappedSummary.finishedBooksCount}
              </p>
            </div>
            <div className="bg-white/10 rounded-2xl p-3">
              <p className="text-[9px] uppercase tracking-wider text-stone-400 font-bold">Páginas</p>
              <p className="text-xl font-black mt-0.5 tabular-nums">{wrappedSummary.pagesRead}</p>
            </div>
            <div className="bg-white/10 rounded-2xl p-3">
              <p className="text-[9px] uppercase tracking-wider text-stone-400 font-bold">Horas</p>
              <p className="text-xl font-black mt-0.5">
                {formatReadingDuration(wrappedSummary.totalMinutes)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-stone-300 pt-1">
            <span>
              {wrappedSummary.activeDays}{' '}
              {wrappedSummary.activeDays === 1 ? 'dia ativo' : 'dias ativos'}
              {wrappedSummary.pagesPerHour > 0 ? ` · ${wrappedSummary.pagesPerHour} págs/h` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setStudioMoment('wrapped');
                setStudioKey((k) => k + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#1A1A1A] text-[11px] font-bold hover:opacity-90 transition-opacity"
            >
              <Sparkles size={12} />
              Usar no card
            </button>
          </div>
        </section>

        {/* ── ESTÚDIO SOCIAL INTEGRADO ── */}
        <SocialShareModal
          key={studioKey}
          isOpen
          inline
          onClose={() => {}}
          book={books[0] || null}
          books={books}
          streakCount={stats?.streak_count ?? 0}
          initialMoment={studioMoment}
          unlockedBadgeIds={unlockedBadgeIds}
          wrappedSummary={wrappedSummary}
          userId={userId}
        />
      </div>
    </div>
  );
}
