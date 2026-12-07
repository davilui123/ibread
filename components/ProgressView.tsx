"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import { parseBookReview, type Book } from '@/lib/types';
import {
  BADGE_CATALOG,
  formatReadingDuration,
  getAnnualGoal,
  getBadgeProgress,
  getLevelTitle,
  getLocalDateString,
  getReadingHistory,
  isStreakActiveForDate,
  pushCloudReadingState,
  setAnnualGoal,
  updateWeeklyGoal,
  xpProgressInLevel,
  type Badge,
  type BadgeContext,
  type ReadingHistoryMap,
  type UserStats,
} from '@/lib/gamification';
import { BadgeEmblem, RankEmblem } from '@/components/LiteraryIcons';
import { motion } from 'framer-motion';
import {
  Flame,
  Target,
  BookMarked,
  BookOpen,
  CheckCircle2,
  User,
  Check,
  Share2,
  Clock,
  Gauge,
  Calendar,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

interface ProgressViewProps {
  user: SupabaseUser;
  books: Book[];
  stats: UserStats | null;
  unlockedBadgeIds: string[];
  badgeContext?: BadgeContext;
  onStatsUpdated: (stats: UserStats) => void;
  onOpenProfile: () => void;
}

const GOAL_PRESETS = [25, 50, 100, 200];
const ANNUAL_GOAL_PRESETS = [6, 12, 24, 36];

export default function ProgressView({
  user,
  books,
  stats,
  unlockedBadgeIds,
  badgeContext,
  onStatsUpdated,
  onOpenProfile,
}: ProgressViewProps) {
  const currentYear = new Date().getFullYear();
  const [goalTab, setGoalTab] = useState<'weekly' | 'annual'>('weekly');
  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalSaved, setGoalSaved] = useState(false);
  const [annualGoal, setAnnualGoalState] = useState<number>(() =>
    getAnnualGoal(user.id, currentYear)
  );
  const [annualGoalDraft, setAnnualGoalDraft] = useState<string | null>(null);
  const [annualSaved, setAnnualSaved] = useState(false);
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState<string | null>(null);

  const goalInput = goalDraft ?? String(stats?.weekly_goal ?? 50);
  const annualGoalInput = annualGoalDraft ?? String(annualGoal);
  const avatarUrl = (user.user_metadata?.avatar_url as string | undefined) || null;

  const level = stats?.level ?? 1;
  const xp = stats?.xp ?? 0;
  const { current: xpInLevel, needed: xpNeeded } = xpProgressInLevel(xp, level);
  const xpPercent = Math.min(Math.round((xpInLevel / xpNeeded) * 100), 100);

  const streakCount =
    stats && isStreakActiveForDate(stats.last_read_date) ? (stats.streak_count ?? 0) : 0;
  const streakActive = streakCount > 0;

  const weeklyGoal = stats?.weekly_goal || 50;
  const weeklyPages = stats?.weekly_pages ?? 0;
  const weeklyPercent = Math.min(100, Math.round((weeklyPages / weeklyGoal) * 100));

  const finishedCount = books.filter((b) => b.status === 'finalizado').length;

  const readingHistory: ReadingHistoryMap = useMemo(() => {
    const base = getReadingHistory(user.id);
    const merged: ReadingHistoryMap = { ...base };

    // Inclui também o snapshot sincronizado na nuvem (user_metadata.ibread_sync)
    const cloudSync = user.user_metadata?.ibread_sync as
      | { h?: Record<string, [number, number]> }
      | undefined;
    if (cloudSync?.h && typeof cloudSync.h === 'object') {
      for (const [ymd, tuple] of Object.entries(cloudSync.h)) {
        if (!Array.isArray(tuple) || tuple.length < 2) continue;
        const cPages = Number(tuple[0]) || 0;
        const cMins = Number(tuple[1]) || 0;
        const loc = merged[ymd];
        merged[ymd] = {
          pages: Math.max(loc?.pages ?? 0, cPages),
          minutes: Math.max(loc?.minutes ?? 0, cMins),
          bookIds: loc?.bookIds,
        };
      }
    }

    if (stats?.last_read_date) {
      const existing = merged[stats.last_read_date];
      if (!existing || (existing.pages === 0 && existing.minutes === 0)) {
        merged[stats.last_read_date] = {
          pages: Math.max(5, existing?.pages ?? 0),
          minutes: Math.max(5, existing?.minutes ?? 0),
          bookIds: existing?.bookIds,
        };
      }
    }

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
  }, [user, stats, books]);

  const todayYmd = getLocalDateString();
  const todayMinutes = readingHistory[todayYmd]?.minutes ?? 0;

  const yearPrefix = `${currentYear}-`;
  const yearlyLoggedMinutes = useMemo(() => {
    return Object.entries(readingHistory).reduce((acc, [ymd, entry]) => {
      return ymd.startsWith(yearPrefix) ? acc + (entry.minutes || 0) : acc;
    }, 0);
  }, [readingHistory, yearPrefix]);

  const totalMinutesYear = Math.max(yearlyLoggedMinutes, stats?.total_minutes ?? 0);
  const totalPagesAll = stats?.total_pages ?? 0;
  const readingSpeedPph =
    totalMinutesYear >= 5 && totalPagesAll > 0
      ? Math.max(1, Math.round(totalPagesAll / (totalMinutesYear / 60)))
      : 0;

  const finishedThisYear = useMemo(() => {
    return books.filter((b) => {
      if (b.status !== 'finalizado') return false;
      const rev = parseBookReview(b.personal_notes);
      const refDate = rev.finishedAt || b.updated_at || '';
      return refDate.startsWith(yearPrefix);
    }).length;
  }, [books, yearPrefix]);

  const annualPercent = Math.min(
    100,
    Math.round((finishedThisYear / Math.max(1, annualGoal)) * 100)
  );

  const heatmapWeeks = useMemo(() => {
    const weeks: { ymd: string; label: string; pages: number; minutes: number; level: number }[][] =
      [];
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const endOffset = 6 - today.getDay();
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + endOffset);

    const totalDays = 14 * 7;
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - (totalDays - 1));

    for (let w = 0; w < 14; w++) {
      const col: { ymd: string; label: string; pages: number; minutes: number; level: number }[] =
        [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startDate);
        cur.setDate(startDate.getDate() + w * 7 + d);
        const ymd = getLocalDateString(cur);
        const entry = readingHistory[ymd];
        const pages = entry?.pages ?? 0;
        const minutes = entry?.minutes ?? 0;
        const score = pages + minutes;
        const lvl = score <= 0 ? 0 : score < 15 ? 1 : score < 40 ? 2 : 3;
        col.push({
          ymd,
          label: cur.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
          pages,
          minutes,
          level: lvl,
        });
      }
      weeks.push(col);
    }
    return weeks;
  }, [readingHistory]);

  const effectiveCtx: BadgeContext = useMemo(
    () =>
      badgeContext ?? {
        totalBooks: books.length,
        finishedBooks: finishedCount,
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
    [badgeContext, books, finishedCount]
  );

  const unlockedPreviewBadges = useMemo(() => {
    return BADGE_CATALOG.filter((b) => unlockedBadgeIds.includes(b.id)).slice(0, 5);
  }, [unlockedBadgeIds]);

  const nextClosestBadge = useMemo(() => {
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

  const badgesCompletionPct = Math.round(
    (unlockedBadgeIds.length / BADGE_CATALOG.length) * 100
  );

  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const activeGoalPct = goalTab === 'weekly' ? weeklyPercent : annualPercent;
  const ringDashOffset = ringCircumference * (1 - activeGoalPct / 100);

  const handleSaveGoal = async (nextGoal: number) => {
    setSavingGoal(true);
    setGoalSaved(false);
    const updated = await updateWeeklyGoal(supabase, user.id, nextGoal);
    setSavingGoal(false);
    if (updated) {
      setGoalDraft(null);
      onStatsUpdated(updated);
      setGoalSaved(true);
      setTimeout(() => setGoalSaved(false), 2000);
    } else {
      alert('Não foi possível salvar a meta semanal. Tente novamente.');
    }
  };

  const handleSaveAnnualGoal = (next: number) => {
    const saved = setAnnualGoal(user.id, next, currentYear);
    setAnnualGoalState(saved);
    setAnnualGoalDraft(null);
    setAnnualSaved(true);
    pushCloudReadingState(supabase, user.id, true).catch(() => {});
    setTimeout(() => setAnnualSaved(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#F8F9F7] text-[#1A1A1A] font-sans pb-36">
      <div className="max-w-lg mx-auto px-6 pt-8 space-y-6">
        {/* ── HEADER LIMPO ── */}
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400 mb-1">
              Evolução & Metas
            </p>
            <h1
              className="text-4xl leading-none tracking-tight"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              Progresso
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/social"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1A1A1A] text-white text-xs font-bold whitespace-nowrap hover:opacity-90 transition-opacity shadow-sm"
            >
              <Share2 size={13} />
              Social
            </Link>
            <button
              type="button"
              onClick={onOpenProfile}
              className="w-9 h-9 rounded-full bg-white border border-stone-200/80 text-[#1A1A1A] flex items-center justify-center shadow-sm hover:bg-stone-50 transition-colors overflow-hidden"
              aria-label="Abrir perfil e preferências"
              title="Perfil e Preferências"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="Perfil" className="w-full h-full object-cover" />
              ) : (
                <User size={16} />
              )}
            </button>
          </div>
        </header>

        {/* ── CARD DEDICADO DE NÍVEL & PROGRESSO ── */}
        <section className="bg-white rounded-3xl p-5 border border-stone-100 shadow-[0_14px_35px_rgba(0,0,0,0.04)]">
          <div className="flex items-center gap-3.5 mb-4">
            <RankEmblem level={level} size={48} />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-stone-400">
                Patamar Literário
              </p>
              <p className="text-sm font-bold text-[#1A1A1A] mt-0.5 truncate">
                {getLevelTitle(level)}{' '}
                <span className="font-semibold text-stone-400">
                  · {xp.toLocaleString('pt-BR')} XP acumulados
                </span>
              </p>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
              <span>
                Nível {level} → {level + 1}
              </span>
              <span className="tabular-nums">
                {xpInLevel} / {xpNeeded} XP
              </span>
            </div>
            <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(xpPercent, 3)}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="h-full bg-[#1A1A1A] rounded-full"
              />
            </div>
          </div>
        </section>

        {/* ── METAS (ABAS: SEMANAL & ANUAL) ── */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_14px_35px_rgba(0,0,0,0.04)] space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Target size={14} className="text-stone-400" />
              <h2 className="text-xl text-[#1A1A1A]" style={{ fontFamily: 'var(--font-serif)' }}>
                Metas
              </h2>
            </div>

            <div className="flex bg-stone-100 p-1 rounded-full gap-0.5">
              {([
                { id: 'weekly', label: 'Semanal' },
                { id: 'annual', label: `Anual ${currentYear}` },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGoalTab(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    goalTab === tab.id ? 'bg-white text-[#1A1A1A] shadow-2xs' : 'text-stone-500'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-5">
            <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#EFECE8"
                  strokeWidth="6.5"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={activeGoalPct >= 100 ? '#10B981' : '#1A1A1A'}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-base font-black leading-none tabular-nums">
                  {activeGoalPct}%
                </span>
                <span className="text-[8px] font-bold uppercase tracking-widest text-stone-400 mt-1">
                  {goalTab === 'weekly' ? 'semana' : String(currentYear)}
                </span>
              </div>
            </div>

            {goalTab === 'weekly' ? (
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black uppercase tracking-widest text-stone-400 mb-1">
                  Meta Semanal
                </p>
                <p className="text-2xl font-black leading-tight tabular-nums">
                  {weeklyPages}{' '}
                  <span className="text-sm font-semibold text-stone-400">/ {weeklyGoal} págs</span>
                </p>
                <p className="text-xs text-stone-400 mt-1">
                  {weeklyPercent >= 100
                    ? 'Meta semanal batida! Continue mantendo o ritmo.'
                    : `Faltam ${Math.max(0, weeklyGoal - weeklyPages)} páginas esta semana.`}
                </p>
              </div>
            ) : (
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black uppercase tracking-widest text-stone-400 mb-1">
                  Desafio {currentYear}
                </p>
                <p className="text-2xl font-black leading-tight tabular-nums">
                  {finishedThisYear}{' '}
                  <span className="text-sm font-semibold text-stone-400">/ {annualGoal} livros</span>
                </p>
                <p className="text-xs text-stone-400 mt-1">
                  {finishedThisYear >= annualGoal
                    ? 'Meta anual concluída! Ano memorável de leitura.'
                    : `Faltam ${annualGoal - finishedThisYear} ${
                        annualGoal - finishedThisYear === 1 ? 'livro' : 'livros'
                      } para fechar o desafio.`}
                </p>
              </div>
            )}
          </div>

          {goalTab === 'weekly' ? (
            <div className="pt-4 border-t border-stone-100">
              <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2.5">
                Ajustar Meta (páginas/semana)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {GOAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={savingGoal}
                    onClick={() => handleSaveGoal(preset)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                      weeklyGoal === preset
                        ? 'bg-[#1A1A1A] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}

                <div className="flex items-center gap-1.5 ml-auto">
                  <input
                    type="number"
                    min={5}
                    max={2000}
                    value={goalInput}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    className="w-16 bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-center outline-none focus:border-[#1A1A1A]"
                  />
                  <button
                    type="button"
                    disabled={savingGoal}
                    onClick={() => {
                      const parsed = Number(goalInput);
                      if (Number.isFinite(parsed) && parsed > 0) handleSaveGoal(parsed);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#1A1A1A] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40"
                  >
                    {goalSaved ? <Check size={13} /> : 'Salvar'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-4 border-t border-stone-100">
              <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2.5">
                Ajustar Meta (livros/{currentYear})
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {ANNUAL_GOAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSaveAnnualGoal(preset)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                      annualGoal === preset
                        ? 'bg-[#1A1A1A] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}

                <div className="flex items-center gap-1.5 ml-auto">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={annualGoalInput}
                    onChange={(e) => setAnnualGoalDraft(e.target.value)}
                    className="w-16 bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-center outline-none focus:border-[#1A1A1A]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = Number(annualGoalInput);
                      if (Number.isFinite(parsed) && parsed > 0) handleSaveAnnualGoal(parsed);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#1A1A1A] text-white text-xs font-bold flex items-center gap-1"
                  >
                    {annualSaved ? <Check size={13} /> : 'Salvar'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ── ESTATÍSTICAS RÁPIDAS ── */}
        <section className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm">
            <div className="flex items-center gap-2 text-stone-400 mb-2">
              <Flame
                size={16}
                className={streakActive ? 'text-orange-500' : 'text-stone-300'}
                fill={streakActive ? 'currentColor' : 'none'}
              />
              <span className="text-[10px] font-bold uppercase tracking-wider">Streak</span>
            </div>
            <p className={`text-2xl font-black ${streakActive ? 'text-orange-500' : 'text-stone-300'}`}>
              {streakCount} <span className="text-xs font-semibold text-stone-400">dias</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm">
            <div className="flex items-center gap-2 text-stone-400 mb-2">
              <BookMarked size={16} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Páginas</span>
            </div>
            <p className="text-2xl font-black text-[#1A1A1A]">
              {stats?.total_pages ?? 0} <span className="text-xs font-semibold text-stone-400">lidas</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm">
            <div className="flex items-center gap-2 text-stone-400 mb-2">
              <BookOpen size={16} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Acervo</span>
            </div>
            <p className="text-2xl font-black text-[#1A1A1A]">
              {books.length} <span className="text-xs font-semibold text-stone-400">obras</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm">
            <div className="flex items-center gap-2 text-stone-400 mb-2">
              <CheckCircle2 size={16} className="text-emerald-500" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Finalizados</span>
            </div>
            <p className="text-2xl font-black text-[#1A1A1A]">
              {finishedCount} <span className="text-xs font-semibold text-stone-400">livros</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm">
            <div className="flex items-center gap-2 text-stone-400 mb-2">
              <Clock size={16} className="text-amber-500" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Tempo Real</span>
            </div>
            <p className="text-2xl font-black text-[#1A1A1A]">
              {formatReadingDuration(totalMinutesYear)}
            </p>
            <p className="text-[10px] text-stone-400 mt-0.5">
              Hoje: {formatReadingDuration(todayMinutes)}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm">
            <div className="flex items-center gap-2 text-stone-400 mb-2">
              <Gauge size={16} className="text-indigo-500" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Velocidade</span>
            </div>
            <p className="text-2xl font-black text-[#1A1A1A]">
              {readingSpeedPph > 0 ? readingSpeedPph : '—'}{' '}
              <span className="text-xs font-semibold text-stone-400">
                {readingSpeedPph > 0 ? 'págs/h' : ''}
              </span>
            </p>
            <p className="text-[10px] text-stone-400 mt-0.5">
              {readingSpeedPph > 0 ? 'Ritmo médio real' : 'Leia 5+ min no leitor'}
            </p>
          </div>
        </section>

        {/* ── MAPA DE LEITURA (HEATMAP) ── */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_14px_35px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-stone-400" />
              <div>
                <h2
                  className="text-xl leading-none text-[#1A1A1A]"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  Mapa de Leitura
                </h2>
                <p className="text-[10px] text-stone-400 mt-1">Últimas 14 semanas</p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-[9px] font-bold text-stone-400">
              <span>Menos</span>
              <span className="w-2.5 h-2.5 rounded-[3px] bg-stone-100" />
              <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-200" />
              <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-500" />
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#1A1A1A]" />
              <span>Mais</span>
            </div>
          </div>

          <div className="grid grid-cols-14 gap-1">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1">
                {week.map((day) => {
                  const colorClass =
                    day.level === 0
                      ? 'bg-stone-100'
                      : day.level === 1
                      ? 'bg-emerald-200'
                      : day.level === 2
                      ? 'bg-emerald-500'
                      : 'bg-[#1A1A1A]';
                  const isSelected = selectedHeatmapDay === day.ymd;
                  return (
                    <button
                      key={day.ymd}
                      type="button"
                      onClick={() => setSelectedHeatmapDay(day.ymd)}
                      title={`${day.label}: ${day.pages} págs · ${day.minutes} min`}
                      className={`w-full aspect-square rounded-[4px] ${colorClass} transition-transform ${
                        isSelected ? 'ring-2 ring-amber-500 scale-110' : 'hover:scale-105'
                      }`}
                      aria-label={`Dia ${day.label}: ${day.pages} páginas e ${day.minutes} minutos`}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          <p className="text-[11px] font-semibold text-stone-400 min-h-[16px]">
            {(() => {
              const target = selectedHeatmapDay || todayYmd;
              const entry = readingHistory[target];
              const dt = new Date(`${target}T12:00:00`);
              const label = Number.isNaN(dt.getTime())
                ? target
                : dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
              if (!entry || (entry.pages === 0 && entry.minutes === 0)) {
                return `${label}: sem leitura registrada.`;
              }
              return `${label}: ${entry.pages} páginas · ${formatReadingDuration(entry.minutes)} lendo`;
            })()}
          </p>
        </section>

        {/* ── RESUMO COMPACTO DE CONQUISTAS -> PÁGINA DEDICADA ── */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_14px_35px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl text-[#1A1A1A]" style={{ fontFamily: 'var(--font-serif)' }}>
                Conquistas
              </h2>
              <p className="text-[11px] text-stone-400">
                {unlockedBadgeIds.length} de {BADGE_CATALOG.length} emblemas ({badgesCompletionPct}%)
              </p>
            </div>
            <Link
              href="/achievements"
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-[#1A1A1A] hover:text-white text-xs font-bold text-[#1A1A1A] transition-colors"
            >
              Ver todas
              <ChevronRight size={14} />
            </Link>
          </div>

          <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1A1A1A] rounded-full transition-all duration-700"
              style={{ width: `${Math.max(badgesCompletionPct, 3)}%` }}
            />
          </div>

          {unlockedPreviewBadges.length > 0 && (
            <div className="flex items-center gap-2.5 pt-1">
              {unlockedPreviewBadges.map((b) => (
                <Link key={b.id} href="/achievements" title={b.label}>
                  <BadgeEmblem badgeId={b.id} tier={b.tier} unlocked size={42} />
                </Link>
              ))}
              {unlockedBadgeIds.length > 5 && (
                <Link
                  href="/achievements"
                  className="w-[42px] h-[42px] rounded-2xl bg-stone-50 border border-stone-200/80 flex items-center justify-center text-[11px] font-black text-stone-500"
                >
                  +{unlockedBadgeIds.length - 5}
                </Link>
              )}
            </div>
          )}

          {nextClosestBadge && (
            <Link
              href="/achievements"
              className="flex items-center gap-3 p-3 rounded-2xl bg-stone-50 hover:bg-stone-100/80 border border-stone-100 transition-colors"
            >
              <BadgeEmblem
                badgeId={nextClosestBadge.badge.id}
                tier={nextClosestBadge.badge.tier}
                unlocked={false}
                size={38}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-600">
                    <Sparkles size={10} />
                    Próxima conquista
                  </span>
                  <span className="text-[10px] font-bold text-stone-400">
                    {nextClosestBadge.label}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#1A1A1A] truncate mt-0.5">
                  {nextClosestBadge.badge.label}
                </p>
              </div>
              <ChevronRight size={15} className="text-stone-400 flex-shrink-0" />
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}
