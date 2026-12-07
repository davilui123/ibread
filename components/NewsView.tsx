"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import {
  pushCloudReadingState,
  recordNewsReadActivity,
  recordNewsSavedPeak,
} from '@/lib/gamification';
import {
  NEWS_CATEGORIES,
  NEWS_CATEGORY_LABELS,
  formatRelativeTimePt,
  type NewsArticle,
  type NewsArticleBlock,
  type NewsCategoryId,
} from '@/lib/news';
import { playBookClose, playBookOpen } from '@/lib/sounds';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Clock,
  Loader2,
  Minus,
  Newspaper,
  Plus,
  RefreshCw,
} from 'lucide-react';

interface NewsViewProps {
  userId: string;
  onNewsActivity?: () => void;
}

type NewsFilter = 'all' | NewsCategoryId | 'saved';
type ArticleTheme = 'paper' | 'sepia' | 'night';

const ARTICLE_THEMES: Record<
  ArticleTheme,
  { shell: string; header: string; text: string; muted: string; border: string; swatch: string }
> = {
  paper: {
    shell: 'bg-[#F8F9F7]',
    header: 'bg-[#F8F9F7]/92',
    text: 'text-[#1A1A1A]',
    muted: 'text-stone-500',
    border: 'border-stone-200/70',
    swatch: 'bg-white border-stone-300',
  },
  sepia: {
    shell: 'bg-[#F4ECD8]',
    header: 'bg-[#F4ECD8]/92',
    text: 'text-[#3D2B1F]',
    muted: 'text-[#856D5A]',
    border: 'border-[#DDD0B4]',
    swatch: 'bg-[#F4ECD8] border-[#C9B694]',
  },
  night: {
    shell: 'bg-[#121212]',
    header: 'bg-[#121212]/92',
    text: 'text-stone-200',
    muted: 'text-stone-400',
    border: 'border-stone-800',
    swatch: 'bg-[#1A1A1A] border-stone-600',
  },
};

function readStorageList<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export default function NewsView({ userId, onNewsActivity }: NewsViewProps) {
  const savedKey = `ibread_news_saved_${userId}`;
  const readKey = `ibread_news_read_${userId}`;

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<NewsFilter>('all');

  const [savedArticles, setSavedArticles] = useState<NewsArticle[]>(() =>
    readStorageList<NewsArticle>(savedKey)
  );
  const [readIds, setReadIds] = useState<string[]>(() => readStorageList<string>(readKey));

  // Leitor editorial interno (100% dentro do IBRead)
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);
  const [articleBlocks, setArticleBlocks] = useState<NewsArticleBlock[]>([]);
  const [articleImage, setArticleImage] = useState<string | null>(null);
  const [articleReadMins, setArticleReadMins] = useState<number>(4);
  const [loadingArticle, setLoadingArticle] = useState(false);
  const [readerTheme, setReaderTheme] = useState<ArticleTheme>('paper');
  const [readerFontSize, setReaderFontSize] = useState<number>(18);

  const loadFeed = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/news');
      if (!res.ok) throw new Error('Falha ao buscar notícias.');
      const data = (await res.json()) as { articles?: NewsArticle[] };
      setArticles(data.articles || []);
    } catch {
      setError('Não foi possível atualizar a edição agora. Tente novamente em instantes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFeed(false);
  }, [loadFeed]);

  const savedIds = useMemo(() => new Set(savedArticles.map((a) => a.id)), [savedArticles]);

  const toggleSave = (article: NewsArticle) => {
    setSavedArticles((prev) => {
      const exists = prev.some((a) => a.id === article.id);
      const next = exists ? prev.filter((a) => a.id !== article.id) : [article, ...prev].slice(0, 40);
      try {
        localStorage.setItem(savedKey, JSON.stringify(next));
      } catch {
        // silencioso
      }
      recordNewsSavedPeak(userId, next.length);
      pushCloudReadingState(supabase, userId).catch(() => {});
      onNewsActivity?.();
      return next;
    });
  };

  const markAsRead = (article: NewsArticle) => {
    const updated = recordNewsReadActivity(userId, article.id, article.category);
    setReadIds(updated.readIds);
    pushCloudReadingState(supabase, userId).catch(() => {});
    onNewsActivity?.();
  };

  const openArticle = async (article: NewsArticle) => {
    playBookOpen();
    markAsRead(article);
    setActiveArticle(article);
    setArticleImage(article.imageUrl);
    setArticleReadMins(article.readMinutes);

    if (article.inlineBlocks && article.inlineBlocks.length >= 2) {
      setArticleBlocks(article.inlineBlocks);
      setLoadingArticle(false);
      return;
    }

    setArticleBlocks([]);
    setLoadingArticle(true);
    try {
      const res = await fetch(`/api/news/article?url=${encodeURIComponent(article.url)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          imageUrl?: string | null;
          blocks?: NewsArticleBlock[];
          readMinutes?: number;
        };
        if (data.imageUrl && !article.imageUrl) {
          setArticleImage(data.imageUrl);
        }
        if (data.blocks && data.blocks.length > 0) {
          setArticleBlocks(data.blocks);
        } else {
          setArticleBlocks([{ type: 'p', text: article.summary }]);
        }
        if (data.readMinutes) setArticleReadMins(data.readMinutes);
      } else {
        setArticleBlocks([{ type: 'p', text: article.summary }]);
      }
    } catch {
      setArticleBlocks([{ type: 'p', text: article.summary }]);
    } finally {
      setLoadingArticle(false);
    }
  };

  const closeArticle = () => {
    playBookClose();
    setActiveArticle(null);
  };

  const filteredArticles = useMemo(() => {
    if (filter === 'saved') return savedArticles;
    if (filter === 'all') return articles;
    return articles.filter((a) => a.category === filter);
  }, [articles, savedArticles, filter]);

  const heroArticle = filteredArticles[0] ?? null;
  const listArticles = filteredArticles.slice(1);

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
    });
  }, []);

  const rth = ARTICLE_THEMES[readerTheme];

  return (
    <div className="min-h-screen bg-[#F8F9F7] text-[#1A1A1A] font-sans pb-36">
      <div className="max-w-lg mx-auto px-6 pt-8">
        {/* ── MASTHEAD EDITORIAL ── */}
        <header className="flex items-start justify-between gap-3 mb-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400 mb-1">
              {todayFormatted}
            </p>
            <h1
              className="text-4xl leading-none tracking-tight text-[#1A1A1A]"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              Notícias
            </h1>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadFeed(true)}
            className="w-9 h-9 rounded-full bg-white border border-stone-200/70 text-stone-500 hover:text-[#1A1A1A] flex items-center justify-center shadow-2xs transition-colors flex-shrink-0 mt-1"
            aria-label="Atualizar notícias"
            title="Atualizar edição"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </header>

        {/* ── FILTROS DE EDITORIAS ── */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-5">
          {NEWS_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                filter === cat.id
                  ? 'bg-[#1A1A1A] text-white'
                  : 'bg-white border border-stone-200/70 text-stone-500 hover:text-[#1A1A1A]'
              }`}
            >
              {cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFilter('saved')}
            className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap inline-flex items-center gap-1 transition-all ${
              filter === 'saved'
                ? 'bg-[#1A1A1A] text-white'
                : 'bg-white border border-stone-200/70 text-stone-500 hover:text-[#1A1A1A]'
            }`}
          >
            <Bookmark size={11} />
            Salvos{savedArticles.length > 0 ? ` (${savedArticles.length})` : ''}
          </button>
        </div>

        {/* ── CONTEÚDO ── */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-400">
            <Loader2 size={28} className="animate-spin text-stone-300" />
            <p className="text-xs font-medium">Preparando sua edição limpa...</p>
          </div>
        ) : error && filteredArticles.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center border border-stone-100 space-y-3">
            <Newspaper size={24} className="mx-auto text-stone-300" />
            <p className="text-xs font-semibold text-stone-500">{error}</p>
            <button
              type="button"
              onClick={() => loadFeed(true)}
              className="px-4 py-2 rounded-full bg-[#1A1A1A] text-white text-xs font-bold"
            >
              Tentar novamente
            </button>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-stone-100">
            <Newspaper size={24} className="mx-auto text-stone-300 mb-3" />
            <p className="text-sm font-bold text-[#1A1A1A] mb-1">
              {filter === 'saved' ? 'Nenhuma matéria salva ainda' : 'Sem matérias nesta editoria'}
            </p>
            <p className="text-xs text-stone-400">
              {filter === 'saved'
                ? 'Toque no marcador em qualquer notícia para ler com calma depois.'
                : 'Toque em Todas ou atualize a edição para ver mais reportagens.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* ── MATÉRIA DE CAPA (FOTO PRETO E BRANCO) ── */}
            {heroArticle && (
              <article
                onClick={() => openArticle(heroArticle)}
                className="bg-white rounded-3xl overflow-hidden border border-stone-100 shadow-[0_18px_42px_rgba(0,0,0,0.05)] cursor-pointer group active:scale-[0.99] transition-transform"
              >
                {heroArticle.imageUrl && (
                  <div className="relative aspect-[16/10] w-full bg-stone-200 overflow-hidden">
                    <img
                      src={heroArticle.imageUrl}
                      alt={heroArticle.title}
                      className="w-full h-full object-cover grayscale contrast-[1.08] group-hover:scale-[1.02] transition-transform duration-500"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent" />
                    <span className="absolute top-3 left-3 text-[9px] font-black uppercase tracking-[0.18em] px-2.5 py-1 rounded-full bg-black/75 text-white backdrop-blur-xs">
                      {NEWS_CATEGORY_LABELS[heroArticle.category]}
                    </span>
                  </div>
                )}

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-stone-400 mb-2">
                    <span className="uppercase tracking-wider">{heroArticle.source}</span>
                    <div className="flex items-center gap-2">
                      <span>{formatRelativeTimePt(heroArticle.publishedAt)}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock size={10} />
                        {heroArticle.readMinutes} min
                      </span>
                    </div>
                  </div>

                  <h2
                    className="text-2xl leading-snug text-[#1A1A1A] mb-2"
                    style={{ fontFamily: 'var(--font-serif)' }}
                  >
                    {heroArticle.title}
                  </h2>

                  <p className="text-xs leading-relaxed text-stone-500 line-clamp-3">
                    {heroArticle.summary}
                  </p>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-stone-100">
                    <span className="text-[11px] font-bold text-[#1A1A1A]">
                      Ler no modo editorial →
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSave(heroArticle);
                      }}
                      className="p-1.5 rounded-full hover:bg-stone-100 text-stone-400 hover:text-[#1A1A1A] transition-colors"
                      aria-label={savedIds.has(heroArticle.id) ? 'Remover dos salvos' : 'Salvar matéria'}
                    >
                      <Bookmark
                        size={15}
                        fill={savedIds.has(heroArticle.id) ? 'currentColor' : 'none'}
                        className={savedIds.has(heroArticle.id) ? 'text-[#1A1A1A]' : ''}
                      />
                    </button>
                  </div>
                </div>
              </article>
            )}

            {/* ── LISTA EDITORIAL ── */}
            <div className="space-y-3">
              {listArticles.map((article) => {
                const isSaved = savedIds.has(article.id);
                const isRead = readIds.includes(article.id);
                return (
                  <article
                    key={article.id}
                    onClick={() => openArticle(article)}
                    className="bg-white rounded-2xl p-4 border border-stone-100 shadow-2xs hover:shadow-sm cursor-pointer transition-all flex gap-3.5 active:scale-[0.99]"
                  >
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-stone-400 mb-1.5">
                          <span className="text-stone-600">
                            {NEWS_CATEGORY_LABELS[article.category].split(' ')[0]}
                          </span>
                          <span>·</span>
                          <span className="truncate">{article.source}</span>
                        </div>

                        <h3
                          className={`text-base leading-snug line-clamp-2 ${
                            isRead ? 'text-stone-500' : 'text-[#1A1A1A]'
                          }`}
                          style={{ fontFamily: 'var(--font-serif)' }}
                        >
                          {article.title}
                        </h3>

                        <p className="text-[11px] text-stone-400 line-clamp-2 mt-1 leading-relaxed">
                          {article.summary}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2.5">
                        <div className="flex items-center gap-2 text-[10px] font-semibold text-stone-400">
                          <span>{formatRelativeTimePt(article.publishedAt)}</span>
                          <span>·</span>
                          <span>{article.readMinutes} min</span>
                          {isRead && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600">
                              <Check size={10} />
                              Lida
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSave(article);
                          }}
                          className="p-1 rounded-full text-stone-300 hover:text-[#1A1A1A] transition-colors"
                          aria-label={isSaved ? 'Remover dos salvos' : 'Salvar matéria'}
                        >
                          <Bookmark
                            size={14}
                            fill={isSaved ? 'currentColor' : 'none'}
                            className={isSaved ? 'text-[#1A1A1A]' : ''}
                          />
                        </button>
                      </div>
                    </div>

                    {article.imageUrl && (
                      <div className="w-24 h-24 rounded-xl overflow-hidden bg-stone-100 flex-shrink-0 self-center">
                        <img
                          src={article.imageUrl}
                          alt={article.title}
                          className="w-full h-full object-cover grayscale contrast-[1.08]"
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── LEITOR EDITORIAL LIMPO (100% DENTRO DO IBREAD, SEM LINK EXTERNO) ── */}
      <AnimatePresence>
        {activeArticle && (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.22 }}
            className={`fixed inset-0 z-[135] overflow-y-auto ${rth.shell} ${rth.text}`}
          >
            {/* Header fixo do leitor */}
            <div
              className={`sticky top-0 z-20 px-4 py-3 border-b backdrop-blur-md flex items-center justify-between gap-2 ${rth.header} ${rth.border}`}
            >
              <button
                type="button"
                onClick={closeArticle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/5 hover:bg-black/10 text-xs font-bold transition-colors"
              >
                <ArrowLeft size={14} />
                Notícias
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setReaderFontSize((s) => Math.max(15, s - 1))}
                  className="p-1.5 rounded-full bg-black/5 hover:bg-black/10"
                  aria-label="Diminuir fonte"
                >
                  <Minus size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setReaderFontSize((s) => Math.min(24, s + 1))}
                  className="p-1.5 rounded-full bg-black/5 hover:bg-black/10"
                  aria-label="Aumentar fonte"
                >
                  <Plus size={13} />
                </button>

                <div className="flex items-center gap-1 px-1">
                  {(['paper', 'sepia', 'night'] as ArticleTheme[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setReaderTheme(t)}
                      className={`w-5 h-5 rounded-full border-2 transition-transform ${
                        ARTICLE_THEMES[t].swatch
                      } ${readerTheme === t ? 'scale-110 ring-1 ring-amber-500' : 'opacity-70'}`}
                      aria-label={`Tema ${t}`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => toggleSave(activeArticle)}
                  className="p-1.5 rounded-full bg-black/5 hover:bg-black/10"
                  aria-label="Salvar matéria"
                >
                  <Bookmark
                    size={15}
                    fill={savedIds.has(activeArticle.id) ? 'currentColor' : 'none'}
                  />
                </button>
              </div>
            </div>

            {/* Corpo da matéria */}
            <article className="max-w-xl mx-auto px-6 pt-6 pb-24">
              {articleImage && (
                <div className="w-full aspect-[16/10] rounded-2xl overflow-hidden bg-stone-200 mb-6 shadow-md">
                  <img
                    src={articleImage}
                    alt={activeArticle.title}
                    className="w-full h-full object-cover grayscale contrast-[1.08]"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] mb-3 opacity-60">
                <span>{NEWS_CATEGORY_LABELS[activeArticle.category]}</span>
                <span>·</span>
                <span>{activeArticle.source}</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl leading-tight mb-3"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                {activeArticle.title}
              </h1>

              <div className={`flex items-center gap-2 text-xs font-medium pb-6 mb-6 border-b ${rth.muted} ${rth.border}`}>
                <span>{formatRelativeTimePt(activeArticle.publishedAt)}</span>
                <span>·</span>
                <span>{articleReadMins} min de leitura</span>
              </div>

              {loadingArticle ? (
                <div className="py-12 flex flex-col items-center gap-3 opacity-60">
                  <Loader2 size={24} className="animate-spin" />
                  <p className="text-xs font-medium">Formatando matéria sem anúncios...</p>
                </div>
              ) : (
                <div
                  className="space-y-5 leading-[1.82] font-serif"
                  style={{ fontSize: `${readerFontSize}px` }}
                >
                  {articleBlocks.map((block, idx) =>
                    block.type === 'h2' ? (
                      <h2
                        key={idx}
                        className="text-xl sm:text-2xl font-bold pt-3 leading-snug"
                        style={{ fontFamily: 'var(--font-serif)' }}
                      >
                        {block.text}
                      </h2>
                    ) : (
                      <p key={idx}>{block.text}</p>
                    )
                  )}
                </div>
              )}

              {/* Colofão editorial (sem link externo) */}
              <div className={`mt-12 pt-6 border-t text-center space-y-4 ${rth.border}`}>
                <p className={`text-[10px] font-black uppercase tracking-[0.22em] ${rth.muted}`}>
                  ✦ Fim da matéria · {activeArticle.source}
                </p>
                <button
                  type="button"
                  onClick={closeArticle}
                  className="px-5 py-2.5 rounded-full bg-[#1A1A1A] text-white text-xs font-bold shadow-sm"
                >
                  Voltar para Notícias
                </button>
              </div>
            </article>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
