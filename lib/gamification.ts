import type { SupabaseClient } from '@supabase/supabase-js';
import { hasBookReviewContent, parseBookReview, type Book } from './types';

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

export type BadgeCategory = 'leitura' | 'acervo' | 'constancia' | 'notas' | 'noticias' | 'secretas';
export type BadgeTier = 'bronze' | 'prata' | 'ouro' | 'secreta';

export interface BadgeContext {
  totalBooks: number;
  finishedBooks: number;
  physicalBooks: number;
  distinctCollections: number;
  completedCollections: number;
  highlightsCount: number;
  highlightsWithNotesCount: number;
  bookmarksCount: number;
  reviewsCount: number;
  offlineBooksCount: number;
  newsReadCount: number;
  newsSavedCount: number;
  newsCategoriesReadCount: number;
  secretFlags: Record<string, boolean>;
  dailyActivePages: number;
}

export interface BookTelemetry {
  firstReadDate: string | null;
  lastReadDate: string | null;
  activeDates: string[];
  totalMinutes: number;
  dailyPages: Record<string, number>;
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
  notas: 'Notas & Social',
  noticias: 'Notícias',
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
    id: 'pages_5000',
    label: 'Lenda de Papel',
    description: '5.000 páginas lidas no total',
    icon: '🪶',
    xpReward: 1500,
    category: 'leitura',
    tier: 'ouro',
    progress: (s) => ({ current: s.total_pages ?? 0, target: 5000, unit: 'págs' }),
    check: (s) => (s.total_pages ?? 0) >= 5000,
  },
  {
    id: 'pages_10000',
    label: 'Biblioteca Viva',
    description: '10.000 páginas lidas no IBRead',
    icon: '🌌',
    xpReward: 2500,
    category: 'leitura',
    tier: 'ouro',
    progress: (s) => ({ current: s.total_pages ?? 0, target: 10000, unit: 'págs' }),
    check: (s) => (s.total_pages ?? 0) >= 10000,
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
  {
    id: 'finished_20',
    label: 'Soberano das Páginas',
    description: 'Concluiu 20 obras completas',
    icon: '🦁',
    xpReward: 1100,
    category: 'leitura',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.finishedBooks, target: 20, unit: 'livros' }),
    check: (_s, ctx) => ctx.finishedBooks >= 20,
  },
  {
    id: 'finished_35',
    label: 'Imortal Literário',
    description: 'Marca épica de 35 livros concluídos',
    icon: '🏆',
    xpReward: 1800,
    category: 'leitura',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.finishedBooks, target: 35, unit: 'livros' }),
    check: (_s, ctx) => ctx.finishedBooks >= 35,
  },
  {
    id: 'level_5',
    label: 'Estudioso Dedicado',
    description: 'Alcançou o Nível 5 no IBRead',
    icon: '⭐',
    xpReward: 200,
    category: 'leitura',
    tier: 'prata',
    progress: (s) => ({ current: s.level ?? 1, target: 5, unit: 'nível' }),
    check: (s) => (s.level ?? 1) >= 5,
  },
  {
    id: 'level_10',
    label: 'Patamar Lendário',
    description: 'Alcançou o Nível 10 em leitura',
    icon: '💫',
    xpReward: 500,
    category: 'leitura',
    tier: 'ouro',
    progress: (s) => ({ current: s.level ?? 1, target: 10, unit: 'nível' }),
    check: (s) => (s.level ?? 1) >= 10,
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
    id: 'collector_30',
    label: 'Acervo Nobre',
    description: 'Reuniu 30 livros na biblioteca',
    icon: '🏺',
    xpReward: 600,
    category: 'acervo',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.totalBooks, target: 30, unit: 'obras' }),
    check: (_s, ctx) => ctx.totalBooks >= 30,
  },
  {
    id: 'collector_50',
    label: 'Grande Biblioteca',
    description: 'Catalogou 50 obras no IBRead',
    icon: '🏰',
    xpReward: 1000,
    category: 'acervo',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.totalBooks, target: 50, unit: 'obras' }),
    check: (_s, ctx) => ctx.totalBooks >= 50,
  },
  {
    id: 'collections_3',
    label: 'Organizador de Estante',
    description: 'Organizou livros em 3 coleções diferentes',
    icon: '🏷️',
    xpReward: 120,
    category: 'acervo',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.distinctCollections, target: 3, unit: 'coleções' }),
    check: (_s, ctx) => ctx.distinctCollections >= 3,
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
    id: 'collection_complete_3',
    label: 'Mestre das Sagas',
    description: 'Concluiu 3 coleções inteiras',
    icon: '🗺️',
    xpReward: 750,
    category: 'acervo',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.completedCollections, target: 3, unit: 'coleções' }),
    check: (_s, ctx) => ctx.completedCollections >= 3,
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
  {
    id: 'physical_5',
    label: 'Cheiro de Livro',
    description: 'Catalogou 5 livros físicos na biblioteca',
    icon: '📦',
    xpReward: 220,
    category: 'acervo',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.physicalBooks, target: 5, unit: 'físicos' }),
    check: (_s, ctx) => ctx.physicalBooks >= 5,
  },
  {
    id: 'offline_first',
    label: 'Leitor Preparado',
    description: 'Baixou um livro para ler offline no dispositivo',
    icon: '☁️',
    xpReward: 90,
    category: 'acervo',
    tier: 'bronze',
    progress: (_s, ctx) => ({
      current: ctx.offlineBooksCount > 0 || ctx.secretFlags.offline_first ? 1 : 0,
      target: 1,
      unit: 'livro',
    }),
    check: (_s, ctx) => ctx.offlineBooksCount > 0 || Boolean(ctx.secretFlags.offline_first),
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
    id: 'streak_60',
    label: 'Dois Meses de Hábito',
    description: '60 dias consecutivos lendo no IBRead',
    icon: '☀️',
    xpReward: 1600,
    category: 'constancia',
    tier: 'ouro',
    progress: (s) => ({ current: s.streak_count ?? 0, target: 60, unit: 'dias' }),
    check: (s) => (s.streak_count ?? 0) >= 60,
  },
  {
    id: 'streak_100',
    label: 'Centurião',
    description: '100 dias seguidos sem interromper a sequência',
    icon: '💎',
    xpReward: 2500,
    category: 'constancia',
    tier: 'ouro',
    progress: (s) => ({ current: s.streak_count ?? 0, target: 100, unit: 'dias' }),
    check: (s) => (s.streak_count ?? 0) >= 100,
  },
  {
    id: 'streak_365',
    label: 'Ciclo Solar',
    description: '365 dias seguidos de leitura ativa',
    icon: '🪐',
    xpReward: 5000,
    category: 'constancia',
    tier: 'ouro',
    progress: (s) => ({ current: s.streak_count ?? 0, target: 365, unit: 'dias' }),
    check: (s) => (s.streak_count ?? 0) >= 365,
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
  {
    id: 'goal_double',
    label: 'Supermeta Semanal',
    description: 'Bateu o dobro (200%) da sua meta semanal',
    icon: '🚀',
    xpReward: 240,
    category: 'constancia',
    tier: 'prata',
    progress: (s) => ({
      current: s.weekly_pages ?? 0,
      target: Math.max(2, (s.weekly_goal || 50) * 2),
      unit: 'págs',
    }),
    check: (s) => (s.weekly_goal ?? 0) > 0 && (s.weekly_pages ?? 0) >= s.weekly_goal * 2,
  },

  // ── NOTAS, REVIEWS & SOCIAL ──────────────────────────────────────────────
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
    id: 'highlight_25',
    label: 'Analista Literário',
    description: 'Registrou 25 trechos marcantes',
    icon: '🖋️',
    xpReward: 380,
    category: 'notas',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.highlightsCount, target: 25, unit: 'grifos' }),
    check: (_s, ctx) => ctx.highlightsCount >= 25,
  },
  {
    id: 'highlight_50',
    label: 'Arquivista',
    description: 'Colecionou 50 destaques nas leituras',
    icon: '🗄️',
    xpReward: 700,
    category: 'notas',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.highlightsCount, target: 50, unit: 'grifos' }),
    check: (_s, ctx) => ctx.highlightsCount >= 50,
  },
  {
    id: 'note_writer',
    label: 'Comentarista',
    description: 'Escreveu sua primeira anotação em um destaque',
    icon: '💬',
    xpReward: 90,
    category: 'notas',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.highlightsWithNotesCount, target: 1, unit: 'nota' }),
    check: (_s, ctx) => ctx.highlightsWithNotesCount >= 1,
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
  {
    id: 'bookmark_15',
    label: 'Guardião de Páginas',
    description: 'Salvou 15 marcadores nas suas obras',
    icon: '📑',
    xpReward: 220,
    category: 'notas',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.bookmarksCount, target: 15, unit: 'marcadores' }),
    check: (_s, ctx) => ctx.bookmarksCount >= 15,
  },
  {
    id: 'review_first',
    label: 'Crítico IBRead',
    description: 'Registrou sua primeira avaliação/review pós-leitura',
    icon: '📝',
    xpReward: 120,
    category: 'notas',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.reviewsCount, target: 1, unit: 'review' }),
    check: (_s, ctx) => ctx.reviewsCount >= 1,
  },
  {
    id: 'review_5',
    label: 'Curador de Resenhas',
    description: 'Avaliou 5 livros com nota e impressões',
    icon: '🎭',
    xpReward: 350,
    category: 'notas',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.reviewsCount, target: 5, unit: 'reviews' }),
    check: (_s, ctx) => ctx.reviewsCount >= 5,
  },
  {
    id: 'social_sharer',
    label: 'Vitrine Literária',
    description: 'Criou e exportou um Post Social do IBRead',
    icon: '📣',
    xpReward: 100,
    category: 'notas',
    tier: 'bronze',
    progress: (_s, ctx) => ({
      current: ctx.secretFlags.social_sharer ? 1 : 0,
      target: 1,
      unit: 'post',
    }),
    check: (_s, ctx) => Boolean(ctx.secretFlags.social_sharer),
  },

  // ── NOTÍCIAS EDITORIAIS ──────────────────────────────────────────────────
  {
    id: 'news_first',
    label: 'Primeira Edição',
    description: 'Leu sua primeira matéria no Jornal IBRead',
    icon: '📰',
    xpReward: 60,
    category: 'noticias',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.newsReadCount, target: 1, unit: 'matéria' }),
    check: (_s, ctx) => ctx.newsReadCount >= 1,
  },
  {
    id: 'news_10',
    label: 'Leitor Informado',
    description: 'Leu 10 matérias no modo editorial sem anúncios',
    icon: '🗞️',
    xpReward: 140,
    category: 'noticias',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.newsReadCount, target: 10, unit: 'matérias' }),
    check: (_s, ctx) => ctx.newsReadCount >= 10,
  },
  {
    id: 'news_30',
    label: 'Assinante Fiel',
    description: 'Alcançou 30 reportagens lidas no IBRead',
    icon: '📑',
    xpReward: 320,
    category: 'noticias',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.newsReadCount, target: 30, unit: 'matérias' }),
    check: (_s, ctx) => ctx.newsReadCount >= 30,
  },
  {
    id: 'news_100',
    label: 'Correspondente',
    description: 'Marca de 100 matérias lidas no Jornal IBRead',
    icon: '🌐',
    xpReward: 750,
    category: 'noticias',
    tier: 'ouro',
    progress: (_s, ctx) => ({ current: ctx.newsReadCount, target: 100, unit: 'matérias' }),
    check: (_s, ctx) => ctx.newsReadCount >= 100,
  },
  {
    id: 'news_saver_5',
    label: 'Recorte de Jornal',
    description: 'Salvou 5 matérias para ler com calma depois',
    icon: '✂️',
    xpReward: 100,
    category: 'noticias',
    tier: 'bronze',
    progress: (_s, ctx) => ({ current: ctx.newsSavedCount, target: 5, unit: 'salvas' }),
    check: (_s, ctx) => ctx.newsSavedCount >= 5,
  },
  {
    id: 'news_all_categories',
    label: 'Visão Panorâmica',
    description: 'Leu matérias em todas as 5 editorias de Notícias',
    icon: '🧭',
    xpReward: 300,
    category: 'noticias',
    tier: 'prata',
    progress: (_s, ctx) => ({ current: ctx.newsCategoriesReadCount, target: 5, unit: 'editorias' }),
    check: (_s, ctx) => ctx.newsCategoriesReadCount >= 5,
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
    id: 'secret_midnight',
    label: 'Virada à Meia-Noite',
    description: 'Estava lendo exatamente entre 00h00 e 00h59',
    hint: 'Entre o fim de um dia e o começo do outro...',
    icon: '🕛',
    xpReward: 220,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.midnight),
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
    id: 'secret_marathon_60',
    label: 'Fôlego Épico',
    description: 'Leu 60 ou mais páginas ativas em um único dia',
    hint: 'Uma maratona ainda maior em 24 horas...',
    icon: '⚡',
    xpReward: 450,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    check: (_s, ctx) => ctx.dailyActivePages >= 60 || Boolean(ctx.secretFlags.marathon_60),
  },
  {
    id: 'seasonal_december',
    label: 'Dezembro Literário',
    description: 'Edição Sazonal · Leu na temporada de dezembro',
    hint: 'Edição sazonal da temporada de fim de ano...',
    icon: '❄️',
    xpReward: 200,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    seasonal: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.seasonal_december),
  },
  {
    id: 'seasonal_new_year',
    label: 'Ano Novo, Livro Novo',
    description: 'Edição Sazonal · Leu durante o mês de janeiro',
    hint: 'Edição sazonal do começo de ano...',
    icon: '🥂',
    xpReward: 200,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    seasonal: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.seasonal_new_year),
  },
  {
    id: 'seasonal_book_day',
    label: 'Dia Mundial do Livro',
    description: 'Edição Sazonal · Leu em 23 de abril',
    hint: 'Uma data especial em abril dedicada aos livros...',
    icon: '🌹',
    xpReward: 250,
    category: 'secretas',
    tier: 'secreta',
    secret: true,
    seasonal: true,
    check: (_s, ctx) => Boolean(ctx.secretFlags.seasonal_book_day),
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
  1: 'Novato',
  2: 'Aprendiz',
  3: 'Leitor',
  4: 'Curioso',
  5: 'Estudioso',
  6: 'Voraz',
  7: 'Erudito',
  8: 'Artífice',
  9: 'Bibliófilo',
  10: 'Sábio',
  11: 'Cronista',
  12: 'Guardião',
  13: 'Aedo',
  14: 'Escolar',
  15: 'Arquivista',
  16: 'Polímata',
  17: 'Oráculo',
  18: 'Escriba',
  19: 'Alquimista',
  20: 'Mestre',
  21: 'Vidente',
  22: 'Lendário',
  23: 'Soberano',
  24: 'Eterno',
  25: 'Imortal',
};

export const getLevelTitle = (level: number): string =>
  LEVEL_TITLES[Math.max(1, Math.min(level, 25))] ?? 'Imortal';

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
  if (pagesRead > 0) {
    recordDailyReadingLog(userId, { pages: pagesRead });
  }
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

  pushCloudReadingState(supabase, userId).catch(() => {});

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

export function setBadgeSecretFlag(userId: string, flag: string) {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const raw = localStorage.getItem(`ibread_secret_flags_${userId}`);
    const parsed: Record<string, boolean> = raw ? JSON.parse(raw) || {} : {};
    if (parsed[flag]) return;
    parsed[flag] = true;
    localStorage.setItem(`ibread_secret_flags_${userId}`, JSON.stringify(parsed));
  } catch {
    // silencioso
  }
}

export function markSocialShareSignal(userId: string) {
  setBadgeSecretFlag(userId, 'social_sharer');
}

export function markOfflineDownloadSignal(userId: string) {
  setBadgeSecretFlag(userId, 'offline_first');
}

export function getBookTelemetry(userId: string, bookId: string): BookTelemetry {
  const empty: BookTelemetry = {
    firstReadDate: null,
    lastReadDate: null,
    activeDates: [],
    totalMinutes: 0,
    dailyPages: {},
  };
  if (typeof window === 'undefined' || !userId || !bookId) return empty;

  try {
    const raw = localStorage.getItem(`ibread_book_telemetry_${userId}_${bookId}`);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<BookTelemetry>;
    return {
      firstReadDate: parsed.firstReadDate ?? null,
      lastReadDate: parsed.lastReadDate ?? null,
      activeDates: Array.isArray(parsed.activeDates) ? parsed.activeDates : [],
      totalMinutes: typeof parsed.totalMinutes === 'number' ? parsed.totalMinutes : 0,
      dailyPages: parsed.dailyPages && typeof parsed.dailyPages === 'object' ? parsed.dailyPages : {},
    };
  } catch {
    return empty;
  }
}

export function recordBookReadingTelemetry(
  userId: string,
  bookId: string,
  pagesIncrement = 0,
  minutesIncrement = 0,
  now: Date = new Date()
): BookTelemetry {
  const current = getBookTelemetry(userId, bookId);
  if (typeof window === 'undefined' || !userId || !bookId) return current;

  const today = getLocalDateString(now);
  const nextDates = current.activeDates.includes(today)
    ? current.activeDates
    : [...current.activeDates, today];
  const nextDaily = { ...current.dailyPages };
  if (pagesIncrement > 0) {
    nextDaily[today] = (nextDaily[today] || 0) + pagesIncrement;
  }

  const next: BookTelemetry = {
    firstReadDate: current.firstReadDate || today,
    lastReadDate: today,
    activeDates: nextDates,
    totalMinutes: current.totalMinutes + Math.max(0, minutesIncrement),
    dailyPages: nextDaily,
  };

  try {
    localStorage.setItem(`ibread_book_telemetry_${userId}_${bookId}`, JSON.stringify(next));
  } catch {
    // silencioso
  }
  return next;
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
  const dayOfMonth = now.getDate();

  if (hour === 0) nextFlags.midnight = true;
  if (hour >= 23 || hour < 5) nextFlags.night_owl = true;
  if (hour >= 5 && (hour < 7 || (hour === 7 && minute <= 30))) nextFlags.early_bird = true;
  if (dayOfWeek === 0 || dayOfWeek === 6) nextFlags.weekend_reader = true;
  if (month === 11) nextFlags.seasonal_december = true;
  if (month === 0) nextFlags.seasonal_new_year = true;
  if (month === 3 && dayOfMonth === 23) nextFlags.seasonal_book_day = true;

  const nextDailyPages = dailyActivePages + Math.max(0, pagesIncrement);
  if (nextDailyPages >= 30) nextFlags.marathon_30 = true;
  if (nextDailyPages >= 60) nextFlags.marathon_60 = true;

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
  books: Pick<Book, 'id' | 'status' | 'category' | 'pdf_url' | 'personal_notes'>[],
  counts: {
    highlightsCount: number;
    highlightsWithNotesCount?: number;
    bookmarksCount: number;
    offlineBooksCount?: number;
  },
  userId: string
): BadgeContext {
  const collections = new Map<string, { total: number; finished: number }>();
  let finishedBooks = 0;
  let physicalBooks = 0;
  let reviewsCount = 0;

  for (const book of books) {
    if (book.status === 'finalizado') finishedBooks++;
    if (!book.pdf_url) physicalBooks++;
    if (hasBookReviewContent(book.personal_notes)) reviewsCount++;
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
  const newsStats = getNewsReadingStats(userId);

  return {
    totalBooks: books.length,
    finishedBooks,
    physicalBooks,
    distinctCollections: collections.size,
    completedCollections,
    highlightsCount: counts.highlightsCount,
    highlightsWithNotesCount: counts.highlightsWithNotesCount ?? 0,
    bookmarksCount: counts.bookmarksCount,
    reviewsCount,
    offlineBooksCount: counts.offlineBooksCount ?? 0,
    newsReadCount: newsStats.readIds.length,
    newsSavedCount: newsStats.savedCount,
    newsCategoriesReadCount: newsStats.categories.length,
    secretFlags,
    dailyActivePages,
  };
}

export async function fetchAndBuildBadgeContext(
  supabase: SupabaseClient,
  userId: string,
  booksOverride?: Pick<Book, 'id' | 'status' | 'category' | 'pdf_url' | 'personal_notes'>[]
): Promise<BadgeContext> {
  const [booksRes, hlRes, hlNotesRes, bmRes] = await Promise.all([
    booksOverride
      ? Promise.resolve({ data: booksOverride, error: null })
      : supabase
          .from('books')
          .select('id, status, category, pdf_url, personal_notes')
          .eq('user_id', userId),
    supabase
      .from('book_highlights')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('book_highlights')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .not('note', 'is', null),
    supabase
      .from('book_bookmarks')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
  ]);

  const books =
    (booksRes.data as
      | Pick<Book, 'id' | 'status' | 'category' | 'pdf_url' | 'personal_notes'>[]
      | null) ?? [];

  return computeBadgeContext(
    books,
    {
      highlightsCount: hlRes.count ?? 0,
      highlightsWithNotesCount: hlNotesRes.count ?? 0,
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

// ─── Histórico Diário, Tempo Real, Meta Anual & IBRead Wrapped ────────────────

export interface DailyReadingEntry {
  pages: number;
  minutes: number;
  bookIds?: string[];
}

export type ReadingHistoryMap = Record<string, DailyReadingEntry>;

export function getReadingHistory(userId: string): ReadingHistoryMap {
  if (typeof window === 'undefined' || !userId) return {};
  try {
    const raw = localStorage.getItem(`ibread_reading_history_${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ReadingHistoryMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordDailyReadingLog(
  userId: string,
  delta: { pages?: number; minutes?: number; bookId?: string },
  now: Date = new Date()
): ReadingHistoryMap {
  const history = getReadingHistory(userId);
  if (typeof window === 'undefined' || !userId) return history;

  const ymd = getLocalDateString(now);
  const current = history[ymd] || { pages: 0, minutes: 0, bookIds: [] };
  const nextBookIds = new Set(current.bookIds || []);
  if (delta.bookId) nextBookIds.add(delta.bookId);

  const nextEntry: DailyReadingEntry = {
    pages: current.pages + Math.max(0, Math.round(delta.pages ?? 0)),
    minutes: current.minutes + Math.max(0, Math.round(delta.minutes ?? 0)),
    bookIds: Array.from(nextBookIds),
  };

  const nextHistory: ReadingHistoryMap = { ...history, [ymd]: nextEntry };
  try {
    localStorage.setItem(`ibread_reading_history_${userId}`, JSON.stringify(nextHistory));
  } catch {
    // silencioso
  }
  return nextHistory;
}

export async function awardReadingMinutes(
  supabase: SupabaseClient,
  userId: string,
  minutesDelta: number,
  bookId?: string
): Promise<number | null> {
  const cleanMinutes = Math.max(0, Math.round(minutesDelta));
  if (cleanMinutes <= 0) return null;

  recordDailyReadingLog(userId, { minutes: cleanMinutes, bookId });

  const stats = await ensureUserStats(supabase, userId);
  if (!stats) return null;

  const nextTotalMinutes = (stats.total_minutes ?? 0) + cleanMinutes;
  const { error } = await supabase
    .from('user_stats')
    .update({ total_minutes: nextTotalMinutes })
    .eq('user_id', userId);

  if (error) {
    console.error('Erro ao salvar minutos de leitura:', error);
    return null;
  }

  pushCloudReadingState(supabase, userId).catch(() => {});

  return nextTotalMinutes;
}

// ─── Progresso de Notícias + Sincronização em Nuvem (Celular ↔ PC) ────────────

export interface NewsReadingStats {
  readIds: string[];
  categories: string[];
  savedCount: number;
}

export function getNewsReadingStats(userId: string): NewsReadingStats {
  if (typeof window === 'undefined' || !userId) {
    return { readIds: [], categories: [], savedCount: 0 };
  }
  let readIds: string[] = [];
  let categories: string[] = [];
  let savedCount = 0;

  try {
    const rawRead = localStorage.getItem(`ibread_news_read_${userId}`);
    if (rawRead) {
      const parsed = JSON.parse(rawRead);
      if (Array.isArray(parsed)) readIds = parsed;
    }
  } catch {
    readIds = [];
  }

  try {
    const rawCats = localStorage.getItem(`ibread_news_cats_${userId}`);
    if (rawCats) {
      const parsed = JSON.parse(rawCats);
      if (Array.isArray(parsed)) categories = parsed;
    }
  } catch {
    categories = [];
  }

  try {
    const rawSaved = localStorage.getItem(`ibread_news_saved_${userId}`);
    if (rawSaved) {
      const parsed = JSON.parse(rawSaved);
      if (Array.isArray(parsed)) savedCount = parsed.length;
    }
    const rawPeak = Number(localStorage.getItem(`ibread_news_saved_peak_${userId}`) || 0);
    savedCount = Math.max(savedCount, Number.isFinite(rawPeak) ? rawPeak : 0);
  } catch {
    // silencioso
  }

  return { readIds, categories, savedCount };
}

export function recordNewsReadActivity(
  userId: string,
  articleId: string,
  category: string
): NewsReadingStats {
  const current = getNewsReadingStats(userId);
  if (typeof window === 'undefined' || !userId) return current;

  const nextReadIds = current.readIds.includes(articleId)
    ? current.readIds
    : [articleId, ...current.readIds].slice(0, 180);
  const nextCategories = current.categories.includes(category)
    ? current.categories
    : [...current.categories, category];

  try {
    localStorage.setItem(`ibread_news_read_${userId}`, JSON.stringify(nextReadIds));
    localStorage.setItem(`ibread_news_cats_${userId}`, JSON.stringify(nextCategories));
  } catch {
    // silencioso
  }

  return { readIds: nextReadIds, categories: nextCategories, savedCount: current.savedCount };
}

export function recordNewsSavedPeak(userId: string, currentCount: number): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const prev = Number(localStorage.getItem(`ibread_news_saved_peak_${userId}`) || 0);
    if (currentCount > prev) {
      localStorage.setItem(`ibread_news_saved_peak_${userId}`, String(currentCount));
    }
  } catch {
    // silencioso
  }
}

export interface CloudReadingSyncPayload {
  h?: Record<string, [number, number]>;
  f?: Record<string, boolean>;
  g?: Record<string, number>;
  nr?: string[];
  nc?: string[];
  ns?: number;
}

/**
 * Mescla o estado salvo na nuvem (Supabase Auth user_metadata.ibread_sync)
 * com o cache local para garantir dados idênticos no celular e no computador.
 */
export function hydrateCloudReadingState(
  userId: string,
  userMetadata: Record<string, unknown> | null | undefined
): void {
  if (typeof window === 'undefined' || !userId || !userMetadata) return;
  const cloud = userMetadata.ibread_sync as CloudReadingSyncPayload | undefined;
  if (!cloud || typeof cloud !== 'object') return;

  // 1. Mescla Mapa de Leitura (mantém o maior valor entre local e nuvem por dia)
  if (cloud.h && typeof cloud.h === 'object') {
    const localHist = getReadingHistory(userId);
    const merged: ReadingHistoryMap = { ...localHist };
    for (const [ymd, tuple] of Object.entries(cloud.h)) {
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
    try {
      localStorage.setItem(`ibread_reading_history_${userId}`, JSON.stringify(merged));
    } catch {
      // silencioso
    }
  }

  // 2. Mescla flags secretas / sociais / offline
  if (cloud.f && typeof cloud.f === 'object') {
    const { secretFlags } = getBadgeSecretState(userId);
    const mergedFlags = { ...cloud.f, ...secretFlags };
    try {
      localStorage.setItem(`ibread_secret_flags_${userId}`, JSON.stringify(mergedFlags));
    } catch {
      // silencioso
    }
  }

  // 3. Mescla metas anuais
  if (cloud.g && typeof cloud.g === 'object') {
    for (const [yr, val] of Object.entries(cloud.g)) {
      const n = Number(val);
      if (Number.isFinite(n) && n >= 1) {
        try {
          localStorage.setItem(`ibread_annual_goal_${userId}_${yr}`, String(Math.round(n)));
        } catch {
          // silencioso
        }
      }
    }
  }

  // 4. Mescla progresso de notícias
  const localNews = getNewsReadingStats(userId);
  const mergedReadIds = Array.from(new Set([...(cloud.nr || []), ...localNews.readIds])).slice(
    0,
    180
  );
  const mergedCats = Array.from(new Set([...(cloud.nc || []), ...localNews.categories]));
  const mergedSavedPeak = Math.max(Number(cloud.ns) || 0, localNews.savedCount);

  try {
    if (mergedReadIds.length > 0) {
      localStorage.setItem(`ibread_news_read_${userId}`, JSON.stringify(mergedReadIds));
    }
    if (mergedCats.length > 0) {
      localStorage.setItem(`ibread_news_cats_${userId}`, JSON.stringify(mergedCats));
    }
    if (mergedSavedPeak > 0) {
      localStorage.setItem(`ibread_news_saved_peak_${userId}`, String(mergedSavedPeak));
    }
  } catch {
    // silencioso
  }
}

let lastCloudPushAt = 0;

/**
 * Envia o snapshot compacto do Mapa de Leitura, Metas Anuais, Secretas e Notícias
 * para o Supabase Auth user_metadata (sincronizado entre celular e computador).
 */
export async function pushCloudReadingState(
  supabase: SupabaseClient,
  userId: string,
  force = false
): Promise<void> {
  if (typeof window === 'undefined' || !userId) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const now = Date.now();
  if (!force && now - lastCloudPushAt < 8000) return;
  lastCloudPushAt = now;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || user.id !== userId) return;

    // Primeiro mescla o que já está na nuvem para nunca sobrescrever progresso do outro aparelho
    hydrateCloudReadingState(userId, user.user_metadata);

    const history = getReadingHistory(userId);
    const sortedDays = Object.keys(history).sort().slice(-110);
    const compactHistory: Record<string, [number, number]> = {};
    for (const ymd of sortedDays) {
      const e = history[ymd];
      if ((e?.pages ?? 0) > 0 || (e?.minutes ?? 0) > 0) {
        compactHistory[ymd] = [e.pages || 0, e.minutes || 0];
      }
    }

    const { secretFlags } = getBadgeSecretState(userId);
    const newsStats = getNewsReadingStats(userId);
    const year = new Date().getFullYear();
    const annualGoal = getAnnualGoal(userId, year);

    const payload: CloudReadingSyncPayload = {
      h: compactHistory,
      f: secretFlags,
      g: { [String(year)]: annualGoal },
      nr: newsStats.readIds.slice(0, 150),
      nc: newsStats.categories,
      ns: newsStats.savedCount,
    };

    await supabase.auth.updateUser({
      data: { ibread_sync: payload },
    });
  } catch {
    // silencioso em caso de rede instável
  }
}

export function getAnnualGoal(userId: string, year: number = new Date().getFullYear()): number {
  if (typeof window === 'undefined' || !userId) return 12;
  try {
    const raw = localStorage.getItem(`ibread_annual_goal_${userId}_${year}`);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed >= 1 ? Math.round(parsed) : 12;
  } catch {
    return 12;
  }
}

export function setAnnualGoal(
  userId: string,
  goal: number,
  year: number = new Date().getFullYear()
): number {
  const clamped = Math.max(1, Math.min(365, Math.round(goal)));
  if (typeof window !== 'undefined' && userId) {
    try {
      localStorage.setItem(`ibread_annual_goal_${userId}_${year}`, String(clamped));
    } catch {
      // silencioso
    }
  }
  return clamped;
}

export function formatReadingDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins === 0) return '0 min';
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs === 0) return `${rem} min`;
  if (rem === 0) return `${hrs}h`;
  return `${hrs}h ${rem}m`;
}

export interface WrappedSummary {
  period: 'month' | 'year';
  periodLabel: string;
  finishedBooksCount: number;
  pagesRead: number;
  totalMinutes: number;
  activeDays: number;
  pagesPerHour: number;
  bestDayPages: number;
  highlightBookTitle: string | null;
  streakCount: number;
}

const PT_MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function computeWrappedSummary(params: {
  period: 'month' | 'year';
  books: Book[];
  stats: UserStats | null;
  history: ReadingHistoryMap;
  now?: Date;
}): WrappedSummary {
  const now = params.now ?? new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const yearPrefix = `${year}-`;
  const prefix = params.period === 'month' ? monthPrefix : yearPrefix;

  let pagesFromHistory = 0;
  let minutesFromHistory = 0;
  let activeDays = 0;
  let bestDayPages = 0;

  for (const [ymd, entry] of Object.entries(params.history)) {
    if (!ymd.startsWith(prefix)) continue;
    const p = entry.pages || 0;
    const m = entry.minutes || 0;
    if (p > 0 || m > 0) {
      activeDays += 1;
      pagesFromHistory += p;
      minutesFromHistory += m;
      if (p > bestDayPages) bestDayPages = p;
    }
  }

  // Livros finalizados no período
  const finishedInPeriod = params.books.filter((b) => {
    if (b.status !== 'finalizado') return false;
    const rev = parseBookReview(b.personal_notes);
    const refDate = rev.finishedAt || b.updated_at || '';
    return refDate.startsWith(prefix);
  });

  const finishedBooksCount = finishedInPeriod.length;

  // Para o ano, combina com stats globais caso o usuário tenha lido antes do histórico diário existir
  const pagesRead =
    params.period === 'year'
      ? Math.max(pagesFromHistory, params.stats?.total_pages ?? 0)
      : Math.max(pagesFromHistory, params.stats?.weekly_pages ?? 0);

  const totalMinutes =
    params.period === 'year'
      ? Math.max(minutesFromHistory, params.stats?.total_minutes ?? 0)
      : minutesFromHistory;

  const pagesPerHour =
    totalMinutes >= 5 && pagesRead > 0
      ? Math.max(1, Math.round(pagesRead / (totalMinutes / 60)))
      : 0;

  const highlightBook =
    finishedInPeriod.find((b) => (parseBookReview(b.personal_notes).rating ?? 0) >= 4) ||
    finishedInPeriod[0] ||
    params.books[0] ||
    null;

  return {
    period: params.period,
    periodLabel: params.period === 'month' ? `${PT_MONTHS[month]} ${year}` : `${year}`,
    finishedBooksCount,
    pagesRead,
    totalMinutes,
    activeDays:
      activeDays > 0
        ? activeDays
        : params.stats?.last_read_date?.startsWith(prefix)
        ? 1
        : 0,
    pagesPerHour,
    bestDayPages,
    highlightBookTitle: highlightBook?.title ?? null,
    streakCount: params.stats?.streak_count ?? 0,
  };
}


