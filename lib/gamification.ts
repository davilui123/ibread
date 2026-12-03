import type { SupabaseClient } from '@supabase/supabase-js';
import type { Book } from './types';

export interface UserStats {
  user_id: string;
  streak_count: number;
  last_read_date: string | null;
  xp: number;
  level: number;
  total_pages: number;
  total_minutes?: number;
  weekly_goal: number;
  weekly_pages: number;
  week_start: string | null;
}

export type BadgeCategory = 'leitura' | 'acervo' | 'constancia' | 'notas' | 'secretas';
export type BadgeTier = 'bronze' | 'prata' | 'ouro' | 'secreta';

export interface BadgeContext {
  totalBooks: number;
  finishedBooks: number;
  physicalBooks: number;
  completedCollections: number;
  highlightsCount: number;
  bookmarksCount: number;
  secretFlags: Record<string, boolean>;
  dailyActivePages: number;
}

export interface BadgeProgressData {
  current: number;
  target: number;
  percent: number;
  label: string;
}

export interface Badge {
  id: string;
  label: string;
  description: string;
  hint?: string;
  icon: string;
  xpReward: number;
  category: BadgeCategory;
  tier: BadgeTier;
  secret?: boolean;
  seasonal?: boolean;
  progress?: (stats: UserStats, ctx: BadgeContext) => { current: number; target: number; unit: string };
  check: (stats: UserStats, ctx: BadgeContext) => boolean;
}

export const BADGE_CATEGORY_LABELS: Record<BadgeCategory, string> = {
  leitura: 'Leitura',
  acervo: 'Acervo',
  constancia: 'Constância',
  notas: 'Notas',
  secretas: 'Secretas',
};

export const XP_PER_PAGE = 2;

export const BADGE_CATALOG: Badge[] = [
  // ── LEITURA (Páginas & Livros Finalizados) ───────────────────────────────
  {
    id: 'pages_100',
    label: 'Centenário',
    description: '100 páginas lidas no total',
    icon: '💯',
    xpReward: 100,
    category: 'leitura',
    tier: 'bronze',
    progress: (s) => ({ current: s.total_pages ?? 0, target: 100, unit: 'págs' }),
    check: (s) => (s.total_pages ?? 0) >= 100,
  },
  {
    id: 'pages_500',
    label: 'Meio Milhar',
    description: '500 páginas lidas no total',
    icon: '📚',
    xpReward: 250,
    category: 'leitura',
    tier: 'prata',
    progress: (s) => ({ current: s.total_pages ?? 0, target: 500, unit: 'págs' }),
    check: (s) => (s.total_pages ?? 0) >= 500,
  },
  {
    id: 'pages_1000',
    label: 'Milhar',
    description: '1.000 páginas lidas no total',
    icon: '🏛️',
    xpReward: 500,
    category: 'leitura',
    tier: 'ouro',
    progress: (s) => ({ current: s.total_pages ?? 0, target: 1000, unit: 'págs' }),
    check: (s) => (s.total_pages ?? 0) >= 1000,
  },
  {
    id: 'pages_2500',
    label: 'Biblionauta',
    description: '2.500 páginas exploradas',
    icon: '🧭',
    xpReward: 900,
    category: 'leitura',
    tier: 'ouro',
    progress: (s) => ({ current: s.total_pages ?? 0, target: 2500, unit: 'págs' }),
    check: (s) => (s.total_pages ?? 0) >= 2500,
  },
  {
    id: 'finished_1',
    label: 'Ponto Final',
    description: 'Concluiu seu primeiro livro',
    icon: '🏁',
    xpReward: 100,
    category: 'leitura',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.finishedBooks, target: 1, unit: 'livro' }),
    check: (_s, ctx) => ctx.finishedBooks >= 1,
  },
  {
    id: 'finished_5',
    label: 'Estante Consagrada',
    description: 'Finalizou 5 livros na biblioteca',
    icon: '🏅',
    xpReward: 300,
    category: 'leitura',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.finishedBooks, target: 5, unit: 'livros' }),
    check: (_s, ctx) => ctx.finishedBooks >= 5,
  },
  {
    id: 'finished_10',
    label: 'Devorador de Obras',
    description: 'Finalizou 10 livros inteiros',
    icon: '👑',
    xpReward: 650,
    category: 'leitura',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.finishedBooks, target: 10, unit: 'livros' }),
    check: (_s, ctx) => ctx.finishedBooks >= 10,
  },

  // ── ACERVO & COLEÇÕES ────────────────────────────────────────────────────
  {
    id: 'first_book',
    label: 'Primeira Página',
    description: 'Adicionou o primeiro livro à estante',
    icon: '📖',
    xpReward: 50,
    category: 'acervo',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.totalBooks, target: 1, unit: 'obra' }),
    check: (_s, ctx) => ctx.totalBooks > 0,
  },
  {
    id: 'collector_5',
    label: 'Colecionador',
    description: 'Tem 5 livros na estante',
    icon: '🗂️',
    xpReward: 120,
    category: 'acervo',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.totalBooks, target: 5, unit: 'obras' }),
    check: (_s, ctx) => ctx.totalBooks >= 5,
  },
  {
    id: 'collector_15',
    label: 'Curador Literário',
    description: 'Reuniu 15 obras na sua biblioteca',
    icon: '📜',
    xpReward: 320,
    category: 'acervo',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.totalBooks, target: 15, unit: 'obras' }),
    check: (_s, ctx) => ctx.totalBooks >= 15,
  },
  {
    id: 'collection_complete',
    label: 'Série Completa',
    description: 'Finalizou todos os livros de uma coleção (2+ obras)',
    icon: '🧩',
    xpReward: 350,
    category: 'acervo',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.completedCollections, target: 1, unit: 'coleção' }),
    check: (_s, ctx) => ctx.completedCollections >= 1,
  },
  {
    id: 'physical_reader',
    label: 'Papel & Tinta',
    description: 'Registrou um livro físico na sua estante',
    icon: '📕',
    xpReward: 80,
    category: 'acervo',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.physicalBooks, target: 1, unit: 'livro físico' }),
    check: (_s, ctx) => ctx.physicalBooks >= 1,
  },

  // ── CONSTÂNCIA & METAS ───────────────────────────────────────────────────
  {
    id: 'streak_3',
    label: 'Trilogia',
    description: '3 dias consecutivos de leitura',
    icon: '🔥',
    xpReward: 75,
    category: 'constancia',
    tier: 'bronze',
    progress: (s) => ({ current: s.streak_count ?? 0, target: 3, unit: 'dias' }),
    check: (s) => (s.streak_count ?? 0) >= 3,
  },
  {
    id: 'streak_7',
    label: 'Uma Semana',
    description: '7 dias consecutivos de leitura',
    icon: '⚡',
    xpReward: 200,
    category: 'constancia',
    tier: 'prata',
    progress: (s) => ({ current: s.streak_count ?? 0, target: 7, unit: 'dias' }),
    check: (s) => (s.streak_count ?? 0) >= 7,
  },
  {
    id: 'streak_14',
    label: 'Quinzena Firme',
    description: '14 dias consecutivos sem quebrar o ritmo',
    icon: '🌟',
    xpReward: 450,
    category: 'constancia',
    tier: 'prata',
    progress: (s) => ({ current: s.streak_count ?? 0, target: 14, unit: 'dias' }),
    check: (s) => (s.streak_count ?? 0) >= 14,
  },
  {
    id: 'streak_30',
    label: 'Mês de Leitor',
    description: '30 dias consecutivos de leitura',
    icon: '🌕',
    xpReward: 1000,
    category: 'constancia',
    tier: 'ouro',
    progress: (s) => ({ current: s.streak_count ?? 0, target: 30, unit: 'dias' }),
    check: (s) => (s.streak_count ?? 0) >= 30,
  },
  {
    id: 'goal_week',
    label: 'Meta Cumprida',
    description: 'Atingiu a meta semanal de páginas',
    icon: '🎯',
    xpReward: 100,
    category: 'constancia',
    tier: 'bronze',
    progress: (s) => ({
      current: s.weekly_pages ?? 0,
      target: Math.max(1, s.weekly_goal || 50),
      unit: 'págs',
    }),
    check: (s) => (s.weekly_goal ?? 0) > 0 && (s.weekly_pages ?? 0) >= s.weekly_goal,
  },

  // ── NOTAS & MARCADORES ───────────────────────────────────────────────────
  {
    id: 'highlight_1',
    label: 'Primeiro Grifo',
    description: 'Destacou o primeiro trecho memorável',
    icon: '🖍️',
    xpReward: 60,
    category: 'notas',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.highlightsCount, target: 1, unit: 'grifo' }),
    check: (_s, ctx) => ctx.highlightsCount >= 1,
  },
  {
    id: 'highlight_10',
    label: 'Pensador Crítico',
    description: 'Criou 10 destaques ou anotações',
    icon: '✍️',
    xpReward: 220,
    category: 'notas',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.highlightsCount, target: 10, unit: 'grifos' }),
    check: (_s, ctx) => ctx.highlightsCount >= 10,
  },
  {
    id: 'bookmark_5',
    label: 'Fita de Cetim',
    description: 'Salvou 5 marcadores de página',
    icon: '🔖',
    xpReward: 100,
    category: 'notas',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.bookmarksCount, target: 5, unit: 'marcadores' }),
    check: (_s, ctx) => ctx.bookmarksCount >= 5,
  },

  // ── SECRETAS & SAZONAIS ──────────────────────────────────────────────────
  {
    id: 'secret_night_owl',
    label: 'Coruja Literária',
    description: 'Leu de madrugada entre 23h e 04h59',
    hint: 'Quando a casa inteira já dorme...',
    icon: '🦉',
    xpReward: 180,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.night_owl),
  },
  {
    id: 'secret_early_bird',
    label: 'Café & Capítulo',
    description: 'Leu logo cedo entre 05h e 07h30',
    hint: 'Nas primeiras horas da manhã...',
    icon: '☕',
    xpReward: 180,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.early_bird),
  },
  {
    id: 'secret_weekend_reader',
    label: 'Fim de Semana no Sofá',
    description: 'Registrou leitura ativa em um sábado ou domingo',
    hint: 'Aproveitando o tempo livre do fim de semana...',
    icon: '🛋️',
    xpReward: 150,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.weekend_reader),
  },
  {
    id: 'secret_marathon_30',
    label: 'Maratonista',
    description: 'Leu 30 ou mais páginas ativas em um único dia',
    hint: 'Um ritmo difícil de largar em um só dia...',
    icon: '🏃',
    xpReward: 250,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    check: (_s, ctx) => ctx.dailyActivePages >= 30 || Boolean(ctx.secretFlags.marathon_30),
  },
  {
    id: 'seasonal_december',
    label: 'Dezembro Literário',
    description: 'Edição Sazonal · Leu na reta final de dezembro',
    hint: 'Edição sazonal da temporada de fim de ano...',
    icon: '❄️',
    xpReward: 200,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    seasonal: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.seasonal_december),
  },
];

export function getBadgeProgress(
  badge: Badge,
  stats: UserStats | null,
  ctx: BadgeContext
): BadgeProgressData | null {
  if (!badge.progress) return null;
  const safeStats: UserStats = stats ?? {
    user_id: '',
    streak_count: 0,
    last_read_date: null,
    xp: 0,
    level: 1,
    total_pages: 0,
    weekly_goal: 50,
    weekly_pages: 0,
    week_start: null,
  };
  const { current, target, unit } = badge.progress(safeStats, ctx);
  const clampedTarget = Math.max(1, target);
  const clampedCurrent = Math.max(0, Math.min(current, clampedTarget));
  const percent = Math.min(100, Math.round((clampedCurrent / clampedTarget) * 100));
  return {
    current: clampedCurrent,
    target: clampedTarget,
    percent,
    label: `${clampedCurrent} / ${clampedTarget} ${unit}`,
  };
}

// ─── Datas Locais ─────────────────────────────────────────────────────────────

export const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getYesterdayDateString = (now: Date = new Date()): string => {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  return getLocalDateString(yesterday);
};

const parseYmd = (ymd: string): Date => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const isNewWeekStarted = (weekStart: string | null | undefined, now: Date = new Date()): boolean => {
  if (!weekStart) return true;
  const start = parseYmd(weekStart);
  const today = parseYmd(getLocalDateString(now));
  const diffDays = (today.getTime() - start.getTime()) / 86400000;
  return diffDays >= 7;
};

export const isStreakActiveForDate = (lastReadDate: string | null | undefined, now: Date = new Date()): boolean => {
  if (!lastReadDate) return false;
  const today = getLocalDateString(now);
  const yesterday = getYesterdayDateString(now);
  return lastReadDate === today || lastReadDate === yesterday;
};

// ─── XP / Níveis ──────────────────────────────────────────────────────────────

export const xpForLevel = (level: number): number => Math.floor(100 * Math.pow(level, 1.6));

export const totalXpForLevel = (level: number): number => {
  let total = 0;
  for (let i = 1; i < level; i++) total += xpForLevel(i);
  return total;
};

export const getLevelFromXp = (xp: number): number => {
  let level = 1;
  while (xp >= totalXpForLevel(level + 1)) level++;
  return level;
};

export const xpProgressInLevel = (xp: number, level: number) => {
  const start = totalXpForLevel(level);
  const end = totalXpForLevel(level + 1);
  return { current: Math.max(0, xp - start), needed: Math.max(1, end - start) };
};

const LEVEL_TITLES: Record<number, string> = {
  1: 'Iniciante',
  2: 'Aprendiz',
  3: 'Leitor',
  4: 'Curioso',
  5: 'Estudioso',
  6: 'Voraz',
  7: 'Erudito',
  8: 'Sábio',
  9: 'Mestre',
  10: 'Lendário',
};

export const getLevelTitle = (level: number): string =>
  LEVEL_TITLES[Math.min(level, 10)] ?? 'Lendário';

// ─── Operações no Supabase ────────────────────────────────────────────────────

export async function ensureUserStats(
  supabase: SupabaseClient,
  userId: string
): Promise<UserStats | null> {
  const today = getLocalDateString();

  const { data: existing, error: fetchError } = await supabase
    .from('user_stats')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (fetchError) {
    console.error('Erro ao buscar user_stats:', fetchError);
    return null;
  }

  if (!existing) {
    const initialRow: UserStats = {
      user_id: userId,
      streak_count: 0,
      last_read_date: null,
      xp: 0,
      level: 1,
      total_pages: 0,
      weekly_goal: 50,
      weekly_pages: 0,
      week_start: today,
    };

    const { data: inserted, error: insertError } = await supabase
      .from('user_stats')
      .insert(initialRow)
      .select()
      .single();

    if (insertError) {
      console.error('Erro ao criar user_stats:', insertError);
      return null;
    }
    return inserted as UserStats;
  }

  const stats = existing as UserStats;
  const updates: Partial<UserStats> = {};

  const computedLevel = getLevelFromXp(stats.xp ?? 0);
  if (computedLevel !== stats.level) {
    updates.level = computedLevel;
  }

  if (isNewWeekStarted(stats.week_start)) {
    updates.weekly_pages = 0;
    updates.week_start = today;
  }

  if (stats.streak_count > 0 && !isStreakActiveForDate(stats.last_read_date)) {
    updates.streak_count = 0;
  }

  if (Object.keys(updates).length > 0) {
    const { data: updated } = await supabase
      .from('user_stats')
      .update(updates)
      .eq('user_id', userId)
      .select()
      .single();

    if (updated) return updated as UserStats;
    return { ...stats, ...updates };
  }

  return stats;
}

export async function recordDailyStreak(
  supabase: SupabaseClient,
  userId: string
): Promise<{ updated: boolean; newStreak: number }> {
  const stats = await ensureUserStats(supabase, userId);
  if (!stats) return { updated: false, newStreak: 0 };

  const today = getLocalDateString();
  if (stats.last_read_date === today) {
    return { updated: false, newStreak: stats.streak_count };
  }

  const yesterday = getYesterdayDateString();
  const newStreak = stats.last_read_date === yesterday ? (stats.streak_count ?? 0) + 1 : 1;

  const { error } = await supabase
    .from('user_stats')
    .update({ streak_count: newStreak, last_read_date: today })
    .eq('user_id', userId);

  if (error) {
    console.error('Erro ao atualizar streak:', error);
    return { updated: false, newStreak: stats.streak_count };
  }

  return { updated: true, newStreak };
}

export async function awardReadingXp(
  supabase: SupabaseClient,
  userId: string,
  xpAmount: number
): Promise<{ newLevel: number; leveledUp: boolean } | null> {
  if (xpAmount <= 0) return null;

  const stats = await ensureUserStats(supabase, userId);
  if (!stats) return null;

  const pagesRead = Math.floor(xpAmount / XP_PER_PAGE);
  const newXp = (stats.xp ?? 0) + xpAmount;
  const prevLevel = stats.level ?? 1;
  const newLevel = getLevelFromXp(newXp);
  const newTotalPages = (stats.total_pages ?? 0) + pagesRead;

  const newWeek = isNewWeekStarted(stats.week_start);
  const newWeeklyPages = newWeek ? pagesRead : (stats.weekly_pages ?? 0) + pagesRead;

  const { error } = await supabase
    .from('user_stats')
    .update({
      xp: newXp,
      level: newLevel,
      total_pages: newTotalPages,
      weekly_pages: newWeeklyPages,
      ...(newWeek ? { week_start: getLocalDateString() } : {}),
    })
    .eq('user_id', userId);

  if (error) {
    console.error('Erro ao salvar XP:', error);
    return null;
  }

  return { newLevel, leveledUp: newLevel > prevLevel };
}

export function getBadgeSecretState(userId: string): {
  secretFlags: Record<string, boolean>;
  dailyActivePages: number;
} {
  if (typeof window === 'undefined' || !userId) {
    return { secretFlags: {}, dailyActivePages: 0 };
  }

  let secretFlags: Record<string, boolean> = {};
  let dailyActivePages = 0;
  try {
    const rawFlags = localStorage.getItem(`ibread_secret_flags_${userId}`);
    if (rawFlags) secretFlags = JSON.parse(rawFlags) || {};
  } catch {
    secretFlags = {};
  }

  try {
    const rawDaily = localStorage.getItem(
      `ibread_daily_active_pages_${userId}_${getLocalDateString()}`
    );
    dailyActivePages = rawDaily ? Number(rawDaily) || 0 : 0;
  } catch {
    dailyActivePages = 0;
  }

  return { secretFlags, dailyActivePages };
}

export function recordReadingSessionSignals(
  userId: string,
  pagesIncrement = 0,
  now: Date = new Date()
): { secretFlags: Record<string, boolean>; dailyActivePages: number } {
  const { secretFlags, dailyActivePages } = getBadgeSecretState(userId);
  if (typeof window === 'undefined' || !userId) {
    return { secretFlags, dailyActivePages };
  }

  const nextFlags = { ...secretFlags };
  const hour = now.getHours();
  const minute = now.getMinutes();
  const dayOfWeek = now.getDay();
  const month = now.getMonth();

  if (hour >= 23 || hour < 5) nextFlags.night_owl = true;
  if (hour >= 5 && (hour < 7 || (hour === 7 && minute <= 30))) nextFlags.early_bird = true;
  if (dayOfWeek === 0 || dayOfWeek === 6) nextFlags.weekend_reader = true;
  if (month === 11) nextFlags.seasonal_december = true;

  const nextDailyPages = dailyActivePages + Math.max(0, pagesIncrement);
  if (nextDailyPages >= 30) nextFlags.marathon_30 = true;

  try {
    localStorage.setItem(`ibread_secret_flags_${userId}`, JSON.stringify(nextFlags));
    if (pagesIncrement > 0) {
      localStorage.setItem(
        `ibread_daily_active_pages_${userId}_${getLocalDateString(now)}`,
        String(nextDailyPages)
      );
    }
  } catch {
    // silencioso
  }

  return { secretFlags: nextFlags, dailyActivePages: nextDailyPages };
}

export function computeBadgeContext(
  books: Pick<Book, 'id' | 'status' | 'category' | 'pdf_url'>[],
  counts: { highlightsCount: number; bookmarksCount: number },
  userId: string
): BadgeContext {
  const collections = new Map<string, { total: number; finished: number }>();
  let finishedBooks = 0;
  let physicalBooks = 0;

  for (const book of books) {
    if (book.status === 'finalizado') finishedBooks++;
    if (!book.pdf_url) physicalBooks++;
    const catKey = book.category?.trim().toLowerCase();
    if (catKey) {
      const entry = collections.get(catKey) || { total: 0, finished: 0 };
      entry.total += 1;
      if (book.status === 'finalizado') entry.finished += 1;
      collections.set(catKey, entry);
    }
  }

  let completedCollections = 0;
  collections.forEach((entry) => {
    if (entry.total >= 2 && entry.finished === entry.total) {
      completedCollections += 1;
    }
  });

  const { secretFlags, dailyActivePages } = getBadgeSecretState(userId);

  return {
    totalBooks: books.length,
    finishedBooks,
    physicalBooks,
    completedCollections,
    highlightsCount: counts.highlightsCount,
    bookmarksCount: counts.bookmarksCount,
    secretFlags,
    dailyActivePages,
  };
}

export async function fetchAndBuildBadgeContext(
  supabase: SupabaseClient,
  userId: string,
  booksOverride?: Pick<Book, 'id' | 'status' | 'category' | 'pdf_url'>[]
): Promise<BadgeContext> {
  const [booksRes, hlRes, bmRes] = await Promise.all([
    booksOverride
      ? Promise.resolve({ data: booksOverride, error: null })
      : supabase.from('books').select('id, status, category, pdf_url').eq('user_id', userId),
    supabase
      .from('book_highlights')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('book_bookmarks')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
  ]);

  const books =
    (booksRes.data as Pick<Book, 'id' | 'status' | 'category' | 'pdf_url'>[] | null) ?? [];

  return computeBadgeContext(
    books,
    {
      highlightsCount: hlRes.count ?? 0,
      bookmarksCount: bmRes.count ?? 0,
    },
    userId
  );
}

export async function syncUnlockedBadges(
  supabase: SupabaseClient,
  userId: string,
  stats: UserStats,
  unlockedBadgeIds: string[],
  ctxOrTotalBooks: BadgeContext | number
): Promise<{
  newlyUnlocked: Badge[];
  updatedStats: UserStats;
  updatedBadgeIds: string[];
}> {
  const ctx: BadgeContext =
    typeof ctxOrTotalBooks === 'number'
      ? {
          totalBooks: ctxOrTotalBooks,
          finishedBooks: 0,
          physicalBooks: 0,
          completedCollections: 0,
          highlightsCount: 0,
          bookmarksCount: 0,
          secretFlags: {},
          dailyActivePages: 0,
        }
      : ctxOrTotalBooks;

  const eligible = BADGE_CATALOG.filter(
    (badge) => !unlockedBadgeIds.includes(badge.id) && badge.check(stats, ctx)
  );

  if (eligible.length === 0) {
    return { newlyUnlocked: [], updatedStats: stats, updatedBadgeIds: unlockedBadgeIds };
  }

  const newlyUnlocked: Badge[] = [];
  let bonusXp = 0;

  for (const badge of eligible) {
    const { error } = await supabase.from('user_badges').insert({
      user_id: userId,
      badge_id: badge.id,
    });

    if (error) {
      // 23505 = unique_violation (badge já existe no banco)
      if (error.code === '23505') {
        if (!unlockedBadgeIds.includes(badge.id)) {
          unlockedBadgeIds = [...unlockedBadgeIds, badge.id];
        }
        continue;
      }
      console.error(`Erro ao salvar badge ${badge.id}:`, error);
      continue;
    }

    newlyUnlocked.push(badge);
    bonusXp += badge.xpReward;
  }

  const updatedBadgeIds = Array.from(
    new Set([...unlockedBadgeIds, ...newlyUnlocked.map((b) => b.id)])
  );

  if (bonusXp === 0) {
    return { newlyUnlocked: [], updatedStats: stats, updatedBadgeIds };
  }

  const newXp = (stats.xp ?? 0) + bonusXp;
  const newLevel = getLevelFromXp(newXp);

  const { error: statsError } = await supabase
    .from('user_stats')
    .update({ xp: newXp, level: newLevel })
    .eq('user_id', userId);

  if (statsError) {
    console.error('Erro ao creditar XP de badges:', statsError);
  }

  return {
    newlyUnlocked,
    updatedStats: { ...stats, xp: newXp, level: newLevel },
    updatedBadgeIds,
  };
}

export async function updateWeeklyGoal(
  supabase: SupabaseClient,
  userId: string,
  weeklyGoal: number
): Promise<UserStats | null> {
  const clamped = Math.max(5, Math.min(2000, Math.round(weeklyGoal)));
  await ensureUserStats(supabase, userId);

  const { data, error } = await supabase
    .from('user_stats')
    .update({ weekly_goal: clamped })
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    console.error('Erro ao atualizar meta semanal:', error);
    return null;
  }

  return data as UserStats;
}

