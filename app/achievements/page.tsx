"use client";

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import {
  BADGE_CATALOG,
  BADGE_CATEGORY_LABELS,
  ensureUserStats,
  fetchAndBuildBadgeContext,
  getBadgeProgress,
  hydrateCloudReadingState,
  type Badge,
  type BadgeCategory,
  type BadgeContext,
  type BadgeTier,
  type UserStats,
} from '@/lib/gamification';
import type { Book } from '@/lib/types';
import { BadgeEmblem } from '@/components/LiteraryIcons';
import SocialShareModal from '@/components/SocialShareModal';
import { ArrowLeft, Loader2, Lock, Share2, Sparkles } from 'lucide-react';

const TIER_STYLES: Record<BadgeTier, { label: string; className: string }> = {
  bronze: {
    label: 'Bronze',
    className: 'bg-orange-50 text-orange-800 border-orange-200/70',
  },
  prata: {
    label: 'Prata',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  ouro: {
    label: 'Ouro',
    className: 'bg-amber-50 text-amber-800 border-amber-300/70',
  },
  secreta: {
    label: 'Secreta',
    className: 'bg-stone-900 text-white border-stone-900',
  },
};

export default function AchievementsPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [unlockedBadgeIds, setUnlockedBadgeIds] = useState<string[]>([]);
  const [unlockedDates, setUnlockedDates] = useState<Record<string, string>>({});
  const [badgeCtx, setBadgeCtx] = useState<BadgeContext | null>(null);
  const [filter, setFilter] = useState<'all' | 'unlocked' | BadgeCategory>('all');
  const [shareBadge, setShareBadge] = useState<Badge | null>(null);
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
        supabase.from('user_badges').select('badge_id, unlocked_at').eq('user_id', uid),
      ]);

      const loadedBooks = (booksRes.data as Book[]) || [];
      const ctx = await fetchAndBuildBadgeContext(supabase, uid, loadedBooks);

      if (!active) return;
      const rows = (badgeRes.data as { badge_id: string; unlocked_at?: string | null }[] | null) ?? [];
      const dates: Record<string, string> = {};
      for (const r of rows) {
        if (r.unlocked_at) dates[r.badge_id] = r.unlocked_at;
      }

      setBooks(loadedBooks);
      setStats(loadedStats);
      setUnlockedBadgeIds(rows.map((r) => r.badge_id));
      setUnlockedDates(dates);
      setBadgeCtx(ctx);
      setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [router]);

  const effectiveCtx: BadgeContext = useMemo(
    () =>
      badgeCtx ?? {
        totalBooks: books.length,
        finishedBooks: books.filter((b) => b.status === 'finalizado').length,
        physicalBooks: books.filter((b) => !b.pdf_url).length,
        distinctCollections: 0,
        completedCollections: 0,
        highlightsCount: 0,
        highlightsWithNotesCount: 0,
        bookmarksCount: 0,
        reviewsCount: 0,
        offlineBooksCount: 0,
        newsReadCount: 0,
        newsSavedCount: 0,
        newsCategoriesReadCount: 0,
        secretFlags: {},
        dailyActivePages: 0,
      },
    [badgeCtx, books]
  );

  const nextClosest = useMemo(() => {
    let best: { badge: Badge; percent: number; label: string } | null = null;
    for (const badge of BADGE_CATALOG) {
      if (badge.secret || unlockedBadgeIds.includes(badge.id)) continue;
      const prog = getBadgeProgress(badge, stats, effectiveCtx);
      if (!prog || prog.current <= 0) continue;
      if (!best || prog.percent > best.percent) {
        best = { badge, percent: prog.percent, label: prog.label };
      }
    }
    return best;
  }, [unlockedBadgeIds, stats, effectiveCtx]);

  const filteredBadges = useMemo(() => {
    const list = BADGE_CATALOG.filter((badge) => {
      if (filter === 'all') return true;
      if (filter === 'unlocked') return unlockedBadgeIds.includes(badge.id);
      return badge.category === filter;
    });
    return [...list].sort((a, b) => {
      const aUnlocked = unlockedBadgeIds.includes(a.id) ? 0 : 1;
      const bUnlocked = unlockedBadgeIds.includes(b.id) ? 0 : 1;
      return aUnlocked - bUnlocked;
    });
  }, [filter, unlockedBadgeIds]);

  const completionPct = Math.round((unlockedBadgeIds.length / BADGE_CATALOG.length) * 100);
  const totalBadgeXp = useMemo(
    () =>
      BADGE_CATALOG.filter((b) => unlockedBadgeIds.includes(b.id)).reduce(
        (sum, b) => sum + b.xpReward,
        0
      ),
    [unlockedBadgeIds]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9F7] flex items-center justify-center">
        <Loader2 className="animate-spin text-stone-300" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9F7] text-[#1A1A1A] font-sans pb-24">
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

          <Link
            href="/social"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1A1A1A] text-white text-xs font-bold shadow-sm"
          >
            <Share2 size={12} />
            Social
          </Link>
        </header>

        {/* Título & Resumo */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_14px_35px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                Galeria de Emblemas
              </p>
              <h1
                className="text-3xl leading-none text-[#1A1A1A]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Conquistas
              </h1>
            </div>
            <span className="text-xs font-black text-[#1A1A1A] bg-stone-100 px-3 py-1 rounded-full tabular-nums">
              {unlockedBadgeIds.length} / {BADGE_CATALOG.length}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1A1A1A] rounded-full transition-all duration-700"
                style={{ width: `${Math.max(completionPct, 2)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-stone-400">
              <span>{completionPct}% do acervo desbloqueado</span>
              <span>{totalBadgeXp.toLocaleString('pt-BR')} XP em conquistas</span>
            </div>
          </div>
        </section>

        {/* Quase lá */}
        {nextClosest && (
          <section className="bg-white rounded-2xl p-4 border border-amber-200/70 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-amber-600">
                <Sparkles size={11} />
                Quase lá · Próxima Conquista
              </span>
              <span className="text-[10px] font-black text-amber-600">
                +{nextClosest.badge.xpReward} XP
              </span>
            </div>
            <div className="flex items-center gap-3">
              <BadgeEmblem
                badgeId={nextClosest.badge.id}
                tier={nextClosest.badge.tier}
                unlocked={false}
                size={42}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1A1A1A] truncate">
                    {nextClosest.badge.label}
                  </p>
                  <span className="text-[10px] font-bold text-stone-400 flex-shrink-0">
                    {nextClosest.label}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(nextClosest.percent, 6)}%` }}
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Filtros */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {([
            { id: 'all', label: 'Todas' },
            { id: 'unlocked', label: `Desbloqueadas (${unlockedBadgeIds.length})` },
            { id: 'leitura', label: BADGE_CATEGORY_LABELS.leitura },
            { id: 'acervo', label: BADGE_CATEGORY_LABELS.acervo },
            { id: 'constancia', label: BADGE_CATEGORY_LABELS.constancia },
            { id: 'notas', label: BADGE_CATEGORY_LABELS.notas },
            { id: 'noticias', label: BADGE_CATEGORY_LABELS.noticias },
            { id: 'secretas', label: BADGE_CATEGORY_LABELS.secretas },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-[#1A1A1A] text-white'
                  : 'bg-white border border-stone-200/70 text-stone-500 hover:text-[#1A1A1A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Lista de Emblemas */}
        <section className="space-y-2.5">
          {filteredBadges.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-stone-100 text-xs text-stone-400">
              Nenhuma conquista neste filtro ainda.
            </div>
          ) : (
            filteredBadges.map((badge) => {
              const unlocked = unlockedBadgeIds.includes(badge.id);
              const isHiddenSecret = Boolean(badge.secret && !unlocked);
              const prog =
                !isHiddenSecret && !unlocked ? getBadgeProgress(badge, stats, effectiveCtx) : null;
              const tierCfg = TIER_STYLES[badge.tier];
              const rawDate = unlockedDates[badge.id];
              const formattedDate = rawDate
                ? new Date(rawDate).toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                  })
                : null;

              return (
                <div
                  key={badge.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    unlocked
                      ? 'bg-white border-stone-100 shadow-sm'
                      : isHiddenSecret
                      ? 'bg-stone-100/80 border-dashed border-stone-300/70'
                      : 'bg-white/60 border-stone-200/50'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <BadgeEmblem
                      badgeId={badge.id}
                      tier={badge.tier}
                      unlocked={unlocked}
                      hiddenSecret={isHiddenSecret}
                      size={44}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p
                          className={`text-xs font-bold ${
                            unlocked ? 'text-[#1A1A1A]' : 'text-stone-500'
                          }`}
                        >
                          {isHiddenSecret ? 'Conquista Secreta' : badge.label}
                        </p>
                        <span
                          className={`text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${tierCfg.className}`}
                        >
                          {badge.seasonal ? 'Sazonal' : tierCfg.label}
                        </span>
                      </div>

                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {isHiddenSecret
                          ? badge.hint || 'Continue lendo no IBRead para descobrir.'
                          : badge.description}
                      </p>

                      {prog && (
                        <div className="mt-2.5 space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-bold text-stone-400">
                            <span>{prog.label}</span>
                            <span>{prog.percent}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-stone-200/70 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1A1A1A]/75 rounded-full transition-all duration-500"
                              style={{ width: `${prog.percent}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {unlocked && formattedDate && (
                        <p className="text-[9px] font-semibold text-stone-400 mt-1.5">
                          Desbloqueada em {formattedDate}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                      {unlocked ? (
                        <>
                          <span className="text-[10px] font-black text-amber-600">
                            +{badge.xpReward} XP
                          </span>
                          <button
                            type="button"
                            onClick={() => setShareBadge(badge)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 hover:bg-[#1A1A1A] hover:text-white text-[#1A1A1A] text-[10px] font-bold transition-colors"
                          >
                            <Share2 size={10} />
                            Postar
                          </button>
                        </>
                      ) : (
                        <Lock size={13} className="text-stone-300 mt-1" />
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>

      <SocialShareModal
        isOpen={Boolean(shareBadge)}
        onClose={() => setShareBadge(null)}
        book={books[0] || null}
        books={books}
        streakCount={stats?.streak_count ?? 0}
        initialMoment="achievement"
        unlockedBadgeIds={unlockedBadgeIds}
        initialBadge={shareBadge}
        userId={userId}
      />
    </div>
  );
}
