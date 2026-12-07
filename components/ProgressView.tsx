"use client";

import { useMemo, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import { parseBookReview, type Book } from '@/lib/types';
import {
  BADGE_CATALOG,
  BADGE_CATEGORY_LABELS,
  computeWrappedSummary,
  formatReadingDuration,
  getAnnualGoal,
  getBadgeProgress,
  getLevelTitle,
  getLocalDateString,
  getReadingHistory,
  isStreakActiveForDate,
  setAnnualGoal,
  updateWeeklyGoal,
  xpProgressInLevel,
  type Badge,
  type BadgeCategory,
  type BadgeContext,
  type BadgeTier,
  type ReadingHistoryMap,
  type UserStats,
  type WrappedSummary,
} from '@/lib/gamification';
import {
  getNotificationPermissionState,
  getReminderConfig,
  requestReminderPermission,
  saveReminderConfig,
  showStreakNotification,
  type StreakReminderConfig,
} from '@/lib/reminders';
import {
  isSoundEnabled,
  playAchievementSparkle,
  setSoundEnabled,
} from '@/lib/sounds';
import { motion } from 'framer-motion';
import {
  Flame,
  Target,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Lock,
  LogOut,
  User,
  Check,
  Share2,
  Sparkles,
  Clock,
  Gauge,
  Calendar,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  Trophy,
} from 'lucide-react';

interface ProgressViewProps {
  user: SupabaseUser;
  books: Book[];
  stats: UserStats | null;
  unlockedBadgeIds: string[];
  unlockedBadgeDates?: Record<string, string>;
  badgeContext?: BadgeContext;
  onStatsUpdated: (stats: UserStats) => void;
  onOpenShare?: () => void;
  onShareBadge?: (badge: Badge) => void;
  onShareWrapped?: (wrapped: WrappedSummary) => void;
}

const GOAL_PRESETS = [25, 50, 100, 200];
const ANNUAL_GOAL_PRESETS = [6, 12, 24, 36];

const TIER_STYLES: Record<BadgeTier, { label: string; className: string }> = {
  bronze: {
    label: 'Bronze',
    className: 'bg-amber-50 text-amber-700 border-amber-200/60',
  },
  prata: {
    label: 'Prata',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  ouro: {
    label: 'Ouro',
    className: 'bg-yellow-50 text-yellow-700 border-yellow-300/70',
  },
  secreta: {
    label: 'Secreta',
    className: 'bg-stone-900 text-white border-stone-900',
  },
};

export default function ProgressView({
  user,
  books,
  stats,
  unlockedBadgeIds,
  unlockedBadgeDates = {},
  badgeContext,
  onStatsUpdated,
  onOpenShare,
  onShareBadge,
  onShareWrapped,
}: ProgressViewProps) {
  const currentYear = new Date().getFullYear();
  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalSaved, setGoalSaved] = useState(false);
  const [annualGoal, setAnnualGoalState] = useState<number>(() =>
    getAnnualGoal(user.id, currentYear)
  );
  const [annualGoalDraft, setAnnualGoalDraft] = useState<string | null>(null);
  const [annualSaved, setAnnualSaved] = useState(false);
  const [wrappedPeriod, setWrappedPeriod] = useState<'month' | 'year'>('year');
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [reminderCfg, setReminderCfg] = useState<StreakReminderConfig>(() =>
    getReminderConfig(user.id)
  );
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | BadgeCategory>('all');
  const goalInput = goalDraft ?? String(stats?.weekly_goal ?? 50);
  const annualGoalInput = annualGoalDraft ?? String(annualGoal);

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

  // Histórico diário combinado com registros conhecidos de livros/streak
  const readingHistory: ReadingHistoryMap = useMemo(() => {
    const base = getReadingHistory(user.id);
    const merged: ReadingHistoryMap = { ...base };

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
  }, [user.id, stats, books]);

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

  const annualPercent = Math.min(100, Math.round((finishedThisYear / Math.max(1, annualGoal)) * 100));

  const heatmapWeeks = useMemo(() => {
    const weeks: { ymd: string; label: string; pages: number; minutes: number; level: number }[][] = [];
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    // 14 semanas (98 dias) terminando no sábado da semana atual
    const endOffset = 6 - today.getDay();
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + endOffset);

    const totalDays = 14 * 7;
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - (totalDays - 1));

    for (let w = 0; w < 14; w++) {
      const col: { ymd: string; label: string; pages: number; minutes: number; level: number }[] = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startDate);
        cur.setDate(startDate.getDate() + w * 7 + d);
        const ymd = getLocalDateString(cur);
        const entry = readingHistory[ymd];
        const pages = entry?.pages ?? 0;
        const minutes = entry?.minutes ?? 0;
        const score = pages + minutes;
        const level = score <= 0 ? 0 : score < 15 ? 1 : score < 40 ? 2 : 3;
        col.push({
          ymd,
          label: cur.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
          pages,
          minutes,
          level,
        });
      }
      weeks.push(col);
    }
    return weeks;
  }, [readingHistory]);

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

  const handleSaveAnnualGoal = (next: number) => {
    const saved = setAnnualGoal(user.id, next, currentYear);
    setAnnualGoalState(saved);
    setAnnualGoalDraft(null);
    setAnnualSaved(true);
    setTimeout(() => setAnnualSaved(false), 1800);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playAchievementSparkle();
  };

  const handleToggleReminder = async () => {
    if (!reminderCfg.enabled) {
      const perm = await requestReminderPermission();
      setNotifPerm(perm);
      if (perm !== 'granted') {
        setReminderFeedback(
          perm === 'unsupported'
            ? 'Este navegador não suporta notificações PWA.'
            : 'Permita notificações no navegador para ativar o lembrete.'
        );
        return;
      }
      const next = { ...reminderCfg, enabled: true };
      saveReminderConfig(user.id, next);
      setReminderCfg(next);
      setReminderFeedback(`Lembrete ativado para as ${next.time}!`);
      setTimeout(() => setReminderFeedback(null), 2600);
    } else {
      const next = { ...reminderCfg, enabled: false };
      saveReminderConfig(user.id, next);
      setReminderCfg(next);
      setReminderFeedback('Lembrete desativado.');
      setTimeout(() => setReminderFeedback(null), 2000);
    }
  };

  const handleReminderTimeChange = (nextTime: string) => {
    const next = { ...reminderCfg, time: nextTime };
    saveReminderConfig(user.id, next);
    setReminderCfg(next);
  };

  const handleTestNotification = async () => {
    const perm = await requestReminderPermission();
    setNotifPerm(perm);
    if (perm !== 'granted') {
      setReminderFeedback('Autorize notificações no navegador para testar.');
      return;
    }
    const ok = await showStreakNotification(
      '🔥 IBRead · Lembrete de Leitura',
      'Tudo certo! Seus lembretes diários de streak estão funcionando.'
    );
    setReminderFeedback(ok ? 'Notificação de teste enviada!' : 'Não foi possível enviar a notificação.');
    setTimeout(() => setReminderFeedback(null), 2500);
  };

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
        secretFlags: {},
        dailyActivePages: 0,
      },
    [badgeContext, books, finishedCount]
  );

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

  const filteredBadges = useMemo(() => {
    const list = BADGE_CATALOG.filter((badge) => {
      if (badgeFilter === 'all') return true;
      if (badgeFilter === 'unlocked') return unlockedBadgeIds.includes(badge.id);
      return badge.category === badgeFilter;
    });
    return [...list].sort((a, b) => {
      const aUnlocked = unlockedBadgeIds.includes(a.id) ? 0 : 1;
      const bUnlocked = unlockedBadgeIds.includes(b.id) ? 0 : 1;
      return aUnlocked - bUnlocked;
    });
  }, [badgeFilter, unlockedBadgeIds]);

  const badgesCompletionPct = Math.round(
    (unlockedBadgeIds.length / BADGE_CATALOG.length) * 100
  );

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - weeklyPercent / 100);

  const displayName =
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    user.email?.split('@')[0] ||
    'Leitor';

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

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen bg-[#F8F9F7] text-[#1A1A1A] font-sans pb-36">
      <div className="max-w-lg mx-auto px-6 pt-8 space-y-7">
        {/* ── HEADER ── */}
        <header className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400 mb-1">
              Gamificação & Perfil
            </p>
            <h1
              className="text-4xl leading-none tracking-tight"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              Progresso
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {onOpenShare && books.length > 0 && (
              <button
                onClick={onOpenShare}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1A1A1A] text-white text-[11px] font-bold hover:opacity-90 transition-opacity shadow-sm"
              >
                <Share2 size={13} />
                Post Social
              </button>
            )}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-stone-200/70 text-[11px] font-bold text-red-500 hover:bg-red-50 transition-colors shadow-sm"
            >
              <LogOut size={13} />
              Sair
            </button>
          </div>
        </header>

        {/* ── CARD PERFIL + NÍVEL + XP ── */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_20px_40px_rgba(0,0,0,0.04)]">
          <div className="flex items-center gap-4 mb-5">
            <div className="relative">
              <div className="w-14 h-14 rounded-full bg-stone-100 flex items-center justify-center">
                <User size={22} className="text-stone-500" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#1A1A1A] rounded-full flex items-center justify-center border-2 border-white">
                <span className="text-white text-[9px] font-black">{level}</span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold truncate">{displayName}</h2>
              <p className="text-xs text-stone-400 truncate">{user.email}</p>
              <p className="text-[11px] font-bold text-[#1A1A1A] mt-0.5">
                {getLevelTitle(level)} · {xp} XP acumulados
              </p>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
              <span>Nível {level} → {level + 1}</span>
              <span>{xpInLevel} / {xpNeeded} XP</span>
            </div>
            <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${xpPercent}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="h-full bg-[#1A1A1A] rounded-full"
              />
            </div>
          </div>
        </section>

        {/* ── META SEMANAL (ANEL + CONFIGURAÇÃO) ── */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_16px_36px_rgba(0,0,0,0.04)]">
          <div className="flex items-center gap-5 mb-5">
            <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#F5F5F4"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={weeklyPercent >= 100 ? '#10B981' : '#1A1A1A'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="absolute text-center">
                <p className="text-lg font-black leading-none">{weeklyPercent}%</p>
                <p className="text-[9px] font-bold text-stone-400 uppercase mt-0.5">Meta</p>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-1">
                <Target size={12} />
                Meta Semanal
              </div>
              <p className="text-xl font-black text-[#1A1A1A]">
                {weeklyPages} <span className="text-xs font-semibold text-stone-400">/ {weeklyGoal} págs</span>
              </p>
              <p className="text-xs text-stone-400 mt-1">
                {weeklyPercent >= 100
                  ? 'Meta semanal batida! Continue mantendo o ritmo.'
                  : `Faltam ${Math.max(0, weeklyGoal - weeklyPages)} páginas esta semana.`}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-100">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2.5">
              Ajustar Meta (páginas/semana)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {GOAL_PRESETS.map((preset) => (
                <button
                  key={preset}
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

        {/* ── META ANUAL DE LIVROS ── */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_14px_35px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-stone-400">
                Desafio {currentYear}
              </p>
              <h2
                className="text-xl text-[#1A1A1A]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Meta Anual de Livros
              </h2>
            </div>
            <span className="text-xs font-black text-[#1A1A1A] bg-stone-100 px-3 py-1 rounded-full">
              {finishedThisYear} / {annualGoal}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1A1A1A] rounded-full transition-all duration-700"
                style={{ width: `${Math.max(annualPercent, finishedThisYear > 0 ? 4 : 0)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-stone-400">
              <span>{annualPercent}% da meta de {currentYear}</span>
              <span>
                {finishedThisYear >= annualGoal
                  ? 'Meta anual atingida! 🎉'
                  : `Faltam ${annualGoal - finishedThisYear} ${annualGoal - finishedThisYear === 1 ? 'livro' : 'livros'}`}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-2">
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
        </section>

        {/* ── CALENDÁRIO / HEATMAP DE LEITURA ── */}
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

        {/* ── IBREAD WRAPPED (RESUMO MENSAL / ANUAL) ── */}
        <section className="bg-[#1A1A1A] text-white rounded-3xl p-6 shadow-xl shadow-black/15 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.22em] text-amber-400 flex items-center gap-1">
                <Trophy size={11} />
                IBRead Wrapped
              </p>
              <h2 className="text-2xl leading-tight mt-0.5" style={{ fontFamily: 'var(--font-serif)' }}>
                Resumo · {wrappedSummary.periodLabel}
              </h2>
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
              <p className="text-xl font-black mt-0.5">{wrappedSummary.finishedBooksCount}</p>
            </div>
            <div className="bg-white/10 rounded-2xl p-3">
              <p className="text-[9px] uppercase tracking-wider text-stone-400 font-bold">Páginas</p>
              <p className="text-xl font-black mt-0.5">{wrappedSummary.pagesRead}</p>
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
              {wrappedSummary.activeDays} {wrappedSummary.activeDays === 1 ? 'dia ativo' : 'dias ativos'}
              {wrappedSummary.pagesPerHour > 0 ? ` · ${wrappedSummary.pagesPerHour} págs/h` : ''}
            </span>
            {onShareWrapped && (
              <button
                type="button"
                onClick={() => onShareWrapped(wrappedSummary)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#1A1A1A] text-[11px] font-bold hover:opacity-90 transition-opacity"
              >
                <Share2 size={12} />
                Postar Wrapped
              </button>
            )}
          </div>
        </section>

        {/* ── PREFERÊNCIAS: SONS SUTIS & LEMBRETE DE STREAK ── */}
        <section className="bg-white rounded-3xl p-6 border border-stone-100 shadow-[0_14px_35px_rgba(0,0,0,0.04)] space-y-4">
          <h2 className="text-xl text-[#1A1A1A]" style={{ fontFamily: 'var(--font-serif)' }}>
            Experiência & Lembretes
          </h2>

          {/* Efeitos Sonoros */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-stone-100">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-stone-100 flex items-center justify-center text-[#1A1A1A] flex-shrink-0">
                {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} className="text-stone-400" />}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1A1A1A]">Efeitos Sonoros Sutis</p>
                <p className="text-[11px] text-stone-400">
                  Virada de página, abrir/fechar livro e brilho nas conquistas
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleSound}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold flex-shrink-0 transition-colors ${
                soundOn ? 'bg-[#1A1A1A] text-white' : 'bg-stone-100 text-stone-500'
              }`}
            >
              {soundOn ? 'Ligado' : 'Mudo'}
            </button>
          </div>

          {/* Lembrete Diário de Streak */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-stone-100 flex items-center justify-center text-[#1A1A1A] flex-shrink-0">
                  {reminderCfg.enabled ? (
                    <Bell size={18} className="text-amber-500" />
                  ) : (
                    <BellOff size={18} className="text-stone-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1A1A1A]">Lembrete Diário de Streak</p>
                  <p className="text-[11px] text-stone-400">
                    Notificação PWA caso você ainda não tenha lido no dia
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleReminder}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold flex-shrink-0 transition-colors ${
                  reminderCfg.enabled ? 'bg-[#1A1A1A] text-white' : 'bg-stone-100 text-stone-500'
                }`}
              >
                {reminderCfg.enabled ? 'Ativo' : 'Ativar'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pl-13">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-stone-400">Horário:</span>
                <input
                  type="time"
                  value={reminderCfg.time}
                  onChange={(e) => handleReminderTimeChange(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1 text-xs font-bold outline-none focus:border-[#1A1A1A]"
                />
              </div>
              <button
                type="button"
                onClick={handleTestNotification}
                disabled={notifPerm === 'unsupported'}
                className="text-[11px] font-bold text-stone-500 hover:text-[#1A1A1A] disabled:opacity-40"
              >
                Testar agora
              </button>
            </div>

            {reminderFeedback && (
              <p className="text-[11px] font-semibold text-amber-600">{reminderFeedback}</p>
            )}
          </div>
        </section>

        {/* ── CONQUISTAS ── */}
        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2
                className="text-xl text-[#1A1A1A]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Conquistas
              </h2>
              <p className="text-[11px] text-stone-400">
                {badgesCompletionPct}% do acervo de medalhas desbloqueado
              </p>
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-stone-500 bg-white border border-stone-100 px-2.5 py-1 rounded-full shadow-2xs">
              {unlockedBadgeIds.length} / {BADGE_CATALOG.length}
            </span>
          </div>

          <div className="w-full h-1.5 bg-stone-200/70 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1A1A1A] rounded-full transition-all duration-700"
              style={{ width: `${Math.max(badgesCompletionPct, 2)}%` }}
            />
          </div>

          {/* Próxima conquista quase lá */}
          {nextClosestBadge && (
            <div className="bg-white rounded-2xl p-4 border border-amber-200/70 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-amber-600">
                  <Sparkles size={11} />
                  Quase lá · Próxima Conquista
                </span>
                <span className="text-[10px] font-black text-amber-600">
                  +{nextClosestBadge.badge.xpReward} XP
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-xl flex-shrink-0">
                  {nextClosestBadge.badge.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#1A1A1A] truncate">
                      {nextClosestBadge.badge.label}
                    </p>
                    <span className="text-[10px] font-bold text-stone-400 flex-shrink-0">
                      {nextClosestBadge.label}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden mt-1.5">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(nextClosestBadge.percent, 6)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Filtros de conquistas */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {([
              { id: 'all', label: 'Todas' },
              { id: 'unlocked', label: `Desbloqueadas (${unlockedBadgeIds.length})` },
              { id: 'leitura', label: BADGE_CATEGORY_LABELS.leitura },
              { id: 'acervo', label: BADGE_CATEGORY_LABELS.acervo },
              { id: 'constancia', label: BADGE_CATEGORY_LABELS.constancia },
              { id: 'notas', label: BADGE_CATEGORY_LABELS.notas },
              { id: 'secretas', label: BADGE_CATEGORY_LABELS.secretas },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBadgeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors ${
                  badgeFilter === tab.id
                    ? 'bg-[#1A1A1A] text-white'
                    : 'bg-white border border-stone-200/70 text-stone-500 hover:text-[#1A1A1A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredBadges.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center border border-stone-100 text-xs text-stone-400">
                Nenhuma conquista neste filtro ainda.
              </div>
            ) : (
              filteredBadges.map((badge) => {
                const unlocked = unlockedBadgeIds.includes(badge.id);
                const isHiddenSecret = Boolean(badge.secret && !unlocked);
                const prog = !isHiddenSecret && !unlocked ? getBadgeProgress(badge, stats, effectiveCtx) : null;
                const tierCfg = TIER_STYLES[badge.tier];
                const rawDate = unlockedBadgeDates[badge.id];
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
                        : 'bg-stone-100/50 border-stone-200/40'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0 ${
                          unlocked
                            ? 'bg-stone-50 border border-stone-100'
                            : 'bg-stone-200/50 grayscale opacity-40'
                        }`}
                      >
                        {isHiddenSecret ? '🔒' : badge.icon}
                      </div>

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
                            <span className="text-[10px] font-black text-amber-500">
                              +{badge.xpReward} XP
                            </span>
                            {onShareBadge && (
                              <button
                                type="button"
                                onClick={() => onShareBadge(badge)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 hover:bg-[#1A1A1A] hover:text-white text-[#1A1A1A] text-[10px] font-bold transition-colors"
                                title="Criar post social desta conquista"
                              >
                                <Share2 size={10} />
                                Postar
                              </button>
                            )}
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
          </div>
        </section>
      </div>
    </div>
  );
}
