"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import {
  XP_PER_PAGE,
  awardReadingMinutes,
  awardReadingXp,
  ensureUserStats,
  fetchAndBuildBadgeContext,
  getLocalDateString,
  recordBookReadingTelemetry,
  recordDailyStreak,
  recordReadingSessionSignals,
  syncUnlockedBadges,
} from '@/lib/gamification';
import {
  isSoundEnabled,
  playAchievementSparkle,
  playBookClose,
  playBookOpen,
  playPageTurn,
  setSoundEnabled,
} from '@/lib/sounds';
import {
  enqueueOfflineAction,
  flushOfflineQueue,
  getOfflineBook,
} from '@/lib/offline';
import {
  HIGHLIGHT_STYLES,
  type Book,
  type BookBookmark,
  type BookHighlight,
  type HighlightColor,
} from '@/lib/types';
import ReaderDrawers, { type TocItem } from '@/components/reader/ReaderDrawers';
import PdfViewer, {
  type ReaderFontFamily,
  type ReaderMarginPreset,
  type ReaderTheme,
} from '@/components/reader/PdfViewer';
import {
  ArrowLeft,
  Bookmark,
  List,
  Loader2,
  StickyNote,
  X,
  Check,
  Minus,
  Plus,
  Sparkles,
  Clock,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ThemeConfig {
  shell: string;
  chrome: string;
  chromeBorder: string;
  chromeText: string;
  viewer: string;
  swatchBg: string;
  swatchDot: string;
  epubBg: string;
  epubColor: string;
  epubFont: string;
}

const THEMES: Record<ReaderTheme, ThemeConfig> = {
  default: {
    shell:        '#FFFFFF',
    chrome:       'bg-white/92',
    chromeBorder: 'border-stone-200',
    chromeText:   'text-[#0A0A0A]',
    viewer:       'bg-white',
    swatchBg:     'bg-white',
    swatchDot:    'border-blue-500',
    epubBg:       '#FFFFFF',
    epubColor:    '#0A0A0A',
    epubFont:     'Georgia, serif',
  },
  sepia: {
    shell:        '#F4ECD8',
    chrome:       'bg-[#EDE3CC]/92',
    chromeBorder: 'border-[#D0C4A8]',
    chromeText:   'text-[#3D2B1F]',
    viewer:       'bg-[#F4ECD8]',
    swatchBg:     'bg-[#F4ECD8]',
    swatchDot:    'border-orange-500',
    epubBg:       '#F4ECD8',
    epubColor:    '#3D2B1F',
    epubFont:     'Georgia, serif',
  },
  kindle: {
    shell:        '#E4E4E0',
    chrome:       'bg-[#DCDCD8]/92',
    chromeBorder: 'border-[#C4C4C0]',
    chromeText:   'text-[#0A0A0A]',
    viewer:       'bg-[#E4E4E0]',
    swatchBg:     'bg-[#E4E4E0]',
    swatchDot:    'border-stone-500',
    epubBg:       '#E4E4E0',
    epubColor:    '#0A0A0A',
    epubFont:     'Georgia, serif',
  },
  comfort: {
    shell:        '#141414',
    chrome:       'bg-[#1C1C1C]/92',
    chromeBorder: 'border-stone-800',
    chromeText:   'text-[#CCCCCC]',
    viewer:       'bg-[#141414]',
    swatchBg:     'bg-[#141414]',
    swatchDot:    'border-stone-400',
    epubBg:       '#141414',
    epubColor:    '#CCCCCC',
    epubFont:     'Georgia, serif',
  },
};

const THEME_ORDER: ReaderTheme[] = ['default', 'sepia', 'kindle', 'comfort'];

const FONT_STACKS: Record<ReaderFontFamily, string> = {
  serif: 'Georgia, Cambria, "Times New Roman", serif',
  sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapEpubToc(items: any[], prefix = 'epub'): TocItem[] {
  if (!Array.isArray(items)) return [];
  return items.map((item, idx) => ({
    id: item.id || `${prefix}-${idx}`,
    label: (item.label || `Capítulo ${idx + 1}`).trim(),
    href: item.href,
    subitems: item.subitems ? mapEpubToc(item.subitems, `${prefix}-${idx}`) : [],
  }));
}

function flattenToc(items: TocItem[]): TocItem[] {
  const flat: TocItem[] = [];
  for (const item of items) {
    flat.push(item);
    if (item.subitems?.length) flat.push(...flattenToc(item.subitems));
  }
  return flat;
}

function ReaderContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params?.id as string;
  const queryCfi = searchParams.get('cfi');
  const queryPage = searchParams.get('page');
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [fileFormat, setFileFormat] = useState<'epub' | 'pdf' | null>(null);
  const isEpub = fileFormat === 'epub';
  const [pdfPublicUrl, setPdfPublicUrl] = useState<string | null>(null);
  const [loadingReader, setLoading] = useState(true);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ReaderTheme>('default');
  const [fontSize, setFontSize] = useState<number>(() => {
    if (typeof window === 'undefined') return 18;
    const saved = Number(localStorage.getItem('ibread_font_size'));
    return Number.isFinite(saved) && saved >= 14 && saved <= 28 ? saved : 18;
  });
  const [fontFamily, setFontFamily] = useState<ReaderFontFamily>(() => {
    if (typeof window === 'undefined') return 'serif';
    const saved = localStorage.getItem('ibread_font_family');
    return saved === 'sans' || saved === 'mono' || saved === 'serif' ? saved : 'serif';
  });
  const [lineHeight, setLineHeight] = useState<number>(() => {
    if (typeof window === 'undefined') return 1.75;
    const saved = Number(localStorage.getItem('ibread_line_height'));
    return saved === 1.4 || saved === 1.75 || saved === 2.1 ? saved : 1.75;
  });
  const [marginPreset, setMarginPreset] = useState<ReaderMarginPreset>(() => {
    if (typeof window === 'undefined') return 'normal';
    const saved = localStorage.getItem('ibread_margin_preset');
    return saved === 'compact' || saved === 'normal' || saved === 'wide' ? saved : 'normal';
  });
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [sessionPaused, setSessionPaused] = useState(false);
  const [pdfReflowMode, setPdfReflowMode] = useState(false);
  const [isTypographyOpen, setTypographyOpen] = useState(false);
  const [uiVisible, setUiVisible] = useState(true);

  // Leitor
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [currentChapter, setCurrentChapter] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState('Calculando...');
  const [scrubPage, setScrubPage] = useState<number | null>(null);

  // TOC, Marcadores & Destaques
  const [toc, setToc] = useState<TocItem[]>([]);
  const [isNavDrawerOpen, setNavDrawerOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<BookBookmark[]>([]);
  const [highlights, setHighlights] = useState<BookHighlight[]>([]);

  // Seleção de texto para Highlight / Nota
  const [pendingSelection, setPendingSelection] = useState<{
    text: string;
    cfi: string | null;
  } | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [selectedColor, setSelectedColor] = useState<HighlightColor>('amber');

  // Toast
  const [toast, setToast] = useState<{ icon: string; title: string; sub: string } | null>(null);

  // Refs
  const viewerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renditionRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const bookInstanceRef = useRef<any>(null);
  const applyThemeRef = useRef<
    ((
      th: ReaderTheme,
      size?: number,
      family?: ReaderFontFamily,
      lh?: number,
      margin?: ReaderMarginPreset
    ) => void) | null
  >(null);
  const themeRef = useRef<ReaderTheme>(theme);
  const fontSizeRef = useRef<number>(fontSize);
  const fontFamilyRef = useRef<ReaderFontFamily>(fontFamily);
  const lineHeightRef = useRef<number>(lineHeight);
  const marginPresetRef = useRef<ReaderMarginPreset>(marginPreset);
  const lastActivityAtRef = useRef<number>(Date.now());
  const pendingActiveSecondsRef = useRef<number>(0);
  const bookOpenSoundPlayedRef = useRef<boolean>(false);
  const offlineBufferRef = useRef<ArrayBuffer | null>(null);
  const pdfBlobUrlRef = useRef<string | null>(null);
  const currentCfiRef = useRef<string | null>(null);
  const currentPageRef = useRef<number>(1);
  const totalPagesRef = useRef<number>(0);
  const flatTocRef = useRef<TocItem[]>([]);
  const startTimeRef = useRef<number>(Date.now());
  const lastTurnAtRef = useRef<number>(Date.now());
  const lastTelemetryFlushRef = useRef<number>(Date.now());
  const hasStreakRef = useRef(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wakeLockRef = useRef<any>(null);
  const pendingXpRef = useRef(0);
  const xpFlushRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    fontSizeRef.current = fontSize;
    if (typeof window !== 'undefined') localStorage.setItem('ibread_font_size', String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    fontFamilyRef.current = fontFamily;
    if (typeof window !== 'undefined') localStorage.setItem('ibread_font_family', fontFamily);
  }, [fontFamily]);

  useEffect(() => {
    lineHeightRef.current = lineHeight;
    if (typeof window !== 'undefined') localStorage.setItem('ibread_line_height', String(lineHeight));
  }, [lineHeight]);

  useEffect(() => {
    marginPresetRef.current = marginPreset;
    if (typeof window !== 'undefined') localStorage.setItem('ibread_margin_preset', marginPreset);
  }, [marginPreset]);

  // Som sutil de abrir livro ao terminar o carregamento
  useEffect(() => {
    if (!loadingReader && book && !readerError && !bookOpenSoundPlayedRef.current) {
      bookOpenSoundPlayedRef.current = true;
      playBookOpen();
    }
  }, [loadingReader, book, readerError]);

  // Cronômetro real de sessão (pausa se aba ficar oculta ou >3 min sem interação)
  useEffect(() => {
    if (!userId || !book || readerError || sessionPaused) return;

    const markActive = () => {
      lastActivityAtRef.current = Date.now();
    };
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });

    const interval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastActivityAtRef.current > 180_000) return;

      setSessionSeconds((s) => s + 1);
      pendingActiveSecondsRef.current += 1;

      if (pendingActiveSecondsRef.current >= 60) {
        const minsToSave = Math.floor(pendingActiveSecondsRef.current / 60);
        pendingActiveSecondsRef.current = pendingActiveSecondsRef.current % 60;
        awardReadingMinutes(supabase, userId, minsToSave, book.id);
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      if (pendingActiveSecondsRef.current >= 30) {
        const remainingMins = Math.max(1, Math.round(pendingActiveSecondsRef.current / 60));
        pendingActiveSecondsRef.current = 0;
        awardReadingMinutes(supabase, userId, remainingMins, book.id);
      }
    };
  }, [userId, book, readerError, sessionPaused]);

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    totalPagesRef.current = totalPages;
  }, [totalPages]);

  const showToast = useCallback((icon: string, title: string, sub: string) => {
    setToast({ icon, title, sub });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  // ─── Auth + Dados do livro, marcadores e destaques ────────────────────────

  useEffect(() => {
    let active = true;

    async function loadData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace('/');
        return;
      }
      if (!active || !id) return;
      const uid = session.user.id;
      setUserId(uid);

      const offlineRecord = await getOfflineBook(id);
      if (offlineRecord?.fileBuffer) {
        offlineBufferRef.current = offlineRecord.fileBuffer;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!offlineRecord) {
          if (active) {
            setReaderError('Você está sem internet e este livro não foi baixado para leitura offline.');
            setLoading(false);
          }
          return;
        }

        const offlineBook = offlineRecord.book;
        if (!active) return;
        setBook(offlineBook);

        const bytes = new Uint8Array(offlineRecord.fileBuffer.slice(0, 4));
        const isPdfBytes =
          bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
        const detectedFormat: 'epub' | 'pdf' = isPdfBytes ? 'pdf' : 'epub';
        setFileFormat(detectedFormat);

        if (detectedFormat === 'pdf') {
          const blobUrl = URL.createObjectURL(
            new Blob([offlineRecord.fileBuffer], { type: 'application/pdf' })
          );
          pdfBlobUrlRef.current = blobUrl;
          setPdfPublicUrl(blobUrl);
          const startPage = queryPage ? Number(queryPage) : offlineBook.current_page || 1;
          setCurrentPage(Math.max(1, startPage));
          if (offlineBook.total_pages) setTotalPages(offlineBook.total_pages);
        }
        return;
      }

      await flushOfflineQueue(supabase, uid);

      const [bookRes, bmRes, hlRes] = await Promise.all([
        supabase.from('books').select('*').eq('id', id).single(),
        supabase
          .from('book_bookmarks')
          .select('*')
          .eq('book_id', id)
          .eq('user_id', uid)
          .order('created_at', { ascending: false }),
        supabase
          .from('book_highlights')
          .select('*')
          .eq('book_id', id)
          .eq('user_id', uid)
          .order('created_at', { ascending: false }),
      ]);

      if (!active) return;
      if (bookRes.error || !bookRes.data) {
        if (offlineRecord) {
          setBook(offlineRecord.book);
          const bytes = new Uint8Array(offlineRecord.fileBuffer.slice(0, 4));
          const isPdfBytes =
            bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
          setFileFormat(isPdfBytes ? 'pdf' : 'epub');
          if (isPdfBytes) {
            const blobUrl = URL.createObjectURL(
              new Blob([offlineRecord.fileBuffer], { type: 'application/pdf' })
            );
            pdfBlobUrlRef.current = blobUrl;
            setPdfPublicUrl(blobUrl);
          }
          return;
        }
        router.replace('/');
        return;
      }

      const loadedBook = bookRes.data as Book;
      setBook(loadedBook);

      if (!loadedBook.pdf_url) {
        setReaderError('Este livro foi cadastrado como obra física e não possui arquivo digital anexado.');
        setLoading(false);
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('pdfs')
        .getPublicUrl(loadedBook.pdf_url);

      const lowerUrl = (loadedBook.pdf_url || '').toLowerCase();
      let detectedFormat: 'epub' | 'pdf' = lowerUrl.endsWith('.pdf') ? 'pdf' : 'epub';
      if (offlineRecord?.fileBuffer) {
        const bytes = new Uint8Array(offlineRecord.fileBuffer.slice(0, 4));
        if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
          detectedFormat = 'pdf';
        } else if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
          detectedFormat = 'epub';
        }
      } else if (publicUrl) {
        try {
          const headRes = await fetch(publicUrl, { headers: { Range: 'bytes=0-3' } });
          if (headRes.ok || headRes.status === 206) {
            const bytes = new Uint8Array(await headRes.arrayBuffer());
            if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
              detectedFormat = 'pdf';
            } else if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
              detectedFormat = 'epub';
            }
          }
        } catch {
          // fallback para extensão do arquivo
        }
      }

      if (!active) return;
      setFileFormat(detectedFormat);

      if (detectedFormat === 'pdf' && loadedBook.pdf_url) {
        if (offlineRecord?.fileBuffer) {
          const blobUrl = URL.createObjectURL(
            new Blob([offlineRecord.fileBuffer], { type: 'application/pdf' })
          );
          pdfBlobUrlRef.current = blobUrl;
          setPdfPublicUrl(blobUrl);
        } else {
          setPdfPublicUrl(publicUrl);
        }
        const startPage = queryPage ? Number(queryPage) : loadedBook.current_page || 1;
        setCurrentPage(Math.max(1, startPage));
        if (loadedBook.total_pages) setTotalPages(loadedBook.total_pages);
      }

      if (!bmRes.error) setBookmarks((bmRes.data as BookBookmark[]) || []);
      if (!hlRes.error) setHighlights((hlRes.data as BookHighlight[]) || []);
    }

    loadData();
    return () => {
      active = false;
      if (pdfBlobUrlRef.current) {
        URL.revokeObjectURL(pdfBlobUrlRef.current);
        pdfBlobUrlRef.current = null;
      }
    };
  }, [id, router, queryPage]);

  // Sincroniza fila offline quando internet voltar dentro do leitor
  useEffect(() => {
    if (!userId || typeof window === 'undefined') return;
    const onOnline = () => {
      flushOfflineQueue(supabase, userId);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [userId]);

  // ─── Wake Lock ────────────────────────────────────────────────────────────

  useEffect(() => {
    const acquire = async () => {
      if (!('wakeLock' in navigator)) return;
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
      } catch {
        // dispositivo negou
      }
    };
    const onVisibility = async () => {
      if (document.visibilityState === 'visible') await acquire();
    };
    acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLockRef.current?.release();
    };
  }, []);

  // ─── Gamificação: Badges, Streak, XP ──────────────────────────────────────

  const checkBadgesInReader = useCallback(
    async (uid: string) => {
      const [stats, badgeRes, badgeCtx] = await Promise.all([
        ensureUserStats(supabase, uid),
        supabase.from('user_badges').select('badge_id').eq('user_id', uid),
        fetchAndBuildBadgeContext(supabase, uid),
      ]);

      if (!stats) return;
      const unlockedIds = badgeRes.data?.map((b: { badge_id: string }) => b.badge_id) ?? [];

      const { newlyUnlocked } = await syncUnlockedBadges(
        supabase,
        uid,
        stats,
        unlockedIds,
        badgeCtx
      );

      if (newlyUnlocked.length > 0) {
        const b = newlyUnlocked[0];
        playAchievementSparkle();
        showToast(b.icon, `Conquista: ${b.label}`, `+${b.xpReward} XP`);
      }
    },
    [showToast]
  );

  const updateStreak = useCallback(async () => {
    if (hasStreakRef.current || !userId) return;
    hasStreakRef.current = true;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineAction({ type: 'streak', userId });
      return;
    }

    const res = await recordDailyStreak(supabase, userId);
    if (!res.updated) return;

    if (res.newStreak === 1) {
      showToast('🔥', 'Streak iniciado!', '1 dia consecutivo');
    } else {
      showToast('🔥', `Streak: ${res.newStreak} dias!`, 'Incrível consistência');
    }
    await checkBadgesInReader(userId);
  }, [userId, showToast, checkBadgesInReader]);

  const flushXp = useCallback(async () => {
    const amount = pendingXpRef.current;
    if (amount === 0 || !userId) return;
    pendingXpRef.current = 0;

    const pagesTurned = Math.max(1, Math.floor(amount / XP_PER_PAGE));
    const nowMs = Date.now();
    const minsDelta = Math.min(10, Math.max(1, Math.round((nowMs - lastTelemetryFlushRef.current) / 60000)));
    lastTelemetryFlushRef.current = nowMs;
    recordReadingSessionSignals(userId, pagesTurned);
    recordBookReadingTelemetry(userId, id, pagesTurned, minsDelta);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineAction({ type: 'xp', userId, amount });
      return;
    }

    const result = await awardReadingXp(supabase, userId, amount);
    if (!result) return;

    if (result.leveledUp) {
      playAchievementSparkle();
      showToast('⭐', `Nível ${result.newLevel}!`, 'Você subiu de nível');
    }
    await checkBadgesInReader(userId);
  }, [userId, id, showToast, checkBadgesInReader]);

  const queueXp = useCallback(() => {
    pendingXpRef.current += XP_PER_PAGE;
    if (xpFlushRef.current) clearTimeout(xpFlushRef.current);
    xpFlushRef.current = setTimeout(flushXp, 3000);
  }, [flushXp]);

  // Validação real de Streak: exige >= 5 páginas viradas com >= 5s cada e >= 2 min de leitura ativa
  const recordActiveReadingTurn = useCallback(() => {
    const now = Date.now();
    const elapsedSecs = (now - lastTurnAtRef.current) / 1000;
    lastTurnAtRef.current = now;

    if (!userId || hasStreakRef.current) return;
    if (elapsedSecs < 5) return; // Ignora cliques/swipes rápidos seguidos

    const creditedSecs = Math.min(elapsedSecs, 180); // Limita tempo ocioso por página a 3 min
    const key = `ibread_daily_streak_${userId}_${getLocalDateString()}`;

    let state = { pages: 0, seconds: 0, earned: false };
    try {
      const raw = localStorage.getItem(key);
      if (raw) state = { ...state, ...JSON.parse(raw) };
    } catch {
      // ignora erro de parse
    }

    if (state.earned) {
      hasStreakRef.current = true;
      return;
    }

    state.pages += 1;
    state.seconds += creditedSecs;

    if (state.pages >= 5 && state.seconds >= 120) {
      state.earned = true;
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // silencioso
      }
      updateStreak();
    } else {
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // silencioso
      }
    }
  }, [userId, updateStreak]);

  const calcTime = useCallback((current: number, total: number) => {
    const now = Date.now();
    const secs = (now - startTimeRef.current) / 1000;
    startTimeRef.current = now;
    const remaining = total - current;
    if (remaining <= 0) return 'Fim do livro';
    const clampedSecs = secs > 5 && secs < 300 ? secs : 30;
    const mins = Math.ceil((remaining * clampedSecs) / 60);
    if (mins < 1) return 'Menos de 1 min';
    if (mins > 60) return `${Math.floor(mins / 60)}h ${mins % 60}m`;
    return `${mins} min`;
  }, []);

  // ─── Navegação PDF / EPUB ─────────────────────────────────────────────────

  const goToPdfPage = useCallback(
    async (nextPage: number, countXp = true) => {
      const total = totalPagesRef.current;
      if (!total || !book?.id) return;
      const clamped = Math.max(1, Math.min(nextPage, total));
      setCurrentPage(clamped);
      setTimeLeft(calcTime(clamped, total));

      // Atualiza capítulo atual pelo outline
      const matchingToc = [...flatTocRef.current]
        .reverse()
        .find((item) => item.pageNumber && item.pageNumber <= clamped);
      if (matchingToc) setCurrentChapter(matchingToc.label);

      const nowIso = new Date().toISOString();
      if (typeof navigator !== 'undefined' && !navigator.onLine && userId) {
        await enqueueOfflineAction({
          type: 'progress',
          userId,
          bookId: book.id,
          current_page: clamped,
          total_pages: total,
          updated_at: nowIso,
        });
      } else {
        await supabase
          .from('books')
          .update({
            current_page: clamped,
            total_pages: total,
            updated_at: nowIso,
          })
          .eq('id', book.id);
      }

      if (countXp && clamped !== currentPageRef.current) {
        recordActiveReadingTurn();
        queueXp();
      }
    },
    [book?.id, userId, calcTime, queueXp, recordActiveReadingTurn]
  );

  const goPrev = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    playPageTurn();
    if (isEpub) {
      renditionRef.current?.prev();
    } else {
      goToPdfPage(currentPageRef.current - 1);
    }
  }, [isEpub, goToPdfPage]);

  const goNext = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    playPageTurn();
    if (isEpub) {
      renditionRef.current?.next();
    } else {
      goToPdfPage(currentPageRef.current + 1);
    }
  }, [isEpub, goToPdfPage]);

  // Atalhos de teclado
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (noteMode || isNavDrawerOpen) return;
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, noteMode, isNavDrawerOpen]);

  // Swipe touch
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || isNavDrawerOpen || noteMode) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.changedTouches[0].clientY - (touchStartY.current ?? 0));
    touchStartX.current = null;
    if (dy > 80 || Math.abs(dx) < 50) return;
    if (dx < 0) goNext();
    else goPrev();
  };

  // ─── Inicialização do EPUB ────────────────────────────────────────────────

  const bookId = book?.id;
  const bookPdfUrl = book?.pdf_url;
  const initialPage = book?.current_page ?? 0;
  const initialCfi = book?.last_cfi ?? null;

  useEffect(() => {
    if (!bookId || !bookPdfUrl || !userId || !isEpub) return;
    if (!viewerRef.current) return;

    let mounted = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let localBook: any = null;

    async function initEpub() {
      try {
        const ePubModule = await import('epubjs');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ePub = (ePubModule as any).default || ePubModule;
        const { data: { publicUrl } } = supabase.storage.from('pdfs').getPublicUrl(bookPdfUrl!);
        const bi = offlineBufferRef.current
          ? ePub(offlineBufferRef.current.slice(0))
          : ePub(publicUrl, { openAs: 'epub' });
        localBook = bi;
        bookInstanceRef.current = bi;

        bi.on('openFailed', () => {
          if (mounted) {
            setReaderError('Não foi possível abrir este arquivo ePUB (arquivo inválido ou corrompido).');
            setLoading(false);
          }
        });

        const rendition = bi.renderTo(viewerRef.current, {
          width: '100%',
          height: '100%',
          flow: 'paginated',
        });
        renditionRef.current = rendition;

        lastTurnAtRef.current = Date.now();

        rendition.on('click', () => {
          setUiVisible((v) => !v);
        });

        // Seleção de texto -> Destaques & Notas
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        rendition.on('selected', (cfiRange: string, contents: any) => {
          const text = contents?.window?.getSelection?.()?.toString?.()?.trim() || '';
          if (text.length > 2) {
            setPendingSelection({ text, cfi: cfiRange });
            setNoteMode(false);
            setNoteInput('');
          }
        });

        const applyEpubTheme = (
          th: ReaderTheme,
          size: number = fontSizeRef.current,
          family: ReaderFontFamily = fontFamilyRef.current,
          lh: number = lineHeightRef.current,
          margin: ReaderMarginPreset = marginPresetRef.current
        ) => {
          const cfg = THEMES[th];
          const fontStack = FONT_STACKS[family];
          const paddingPx = margin === 'compact' ? '16px' : margin === 'wide' ? '54px' : '32px';
          rendition.themes.register('ibread', {
            'html, body': {
              background: `${cfg.epubBg} !important`,
              color: `${cfg.epubColor} !important`,
              'font-family': `${fontStack} !important`,
              'font-size': `${size}px !important`,
              'line-height': `${lh} !important`,
            },
            body: {
              padding: `28px ${paddingPx} !important`,
            },
            'p, div, span, li, blockquote, a': {
              'font-family': 'inherit !important',
              'font-size': 'inherit !important',
              'line-height': 'inherit !important',
            },
            'h1, h2, h3, h4': {
              'font-family': 'inherit !important',
            },
          });
          rendition.themes.select('ibread');
        };

        applyEpubTheme(
          themeRef.current,
          fontSizeRef.current,
          fontFamilyRef.current,
          lineHeightRef.current,
          marginPresetRef.current
        );
        applyThemeRef.current = applyEpubTheme;

        await bi.ready;
        if (!mounted) return;

        // Carrega sumário (TOC)
        try {
          const nav = await bi.loaded.navigation;
          if (mounted && nav?.toc) {
            const mappedToc = mapEpubToc(nav.toc);
            setToc(mappedToc);
            flatTocRef.current = flattenToc(mappedToc);
          }
        } catch {
          // sem TOC embutido
        }

        // Exibe o livro imediatamente (CFI exato ou capítulo inicial) antes de indexar todas as páginas
        const initialTarget = queryCfi || initialCfi || undefined;
        await rendition.display(initialTarget);
        if (!mounted) return;

        // Restaura destaques visuais salvos
        highlights.forEach((hl) => {
          if (!hl.cfi) return;
          try {
            const fill = HIGHLIGHT_STYLES[hl.color]?.epubFill || '#FCD34D';
            rendition.annotations.add('highlight', hl.cfi, {}, undefined, `hl-${hl.id}`, {
              fill,
              'fill-opacity': '0.35',
              'mix-blend-mode': 'multiply',
            });
          } catch {
            // CFI inválido para este arquivo
          }
        });

        setLoading(false);

        let isFirstRelocated = true;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        rendition.on('relocated', async (location: any) => {
          if (!mounted) return;

          const cfi = location?.start?.cfi || null;
          currentCfiRef.current = cfi;

          // Identifica capítulo atual
          const startHref = location?.start?.href?.split('#')[0];
          if (startHref && flatTocRef.current.length > 0) {
            const match = flatTocRef.current.find(
              (item) => item.href && item.href.split('#')[0].endsWith(startHref)
            );
            if (match) setCurrentChapter(match.label);
          }

          const totalLocs = bi.locations.length() || totalPagesRef.current;
          const pctLoc = cfi && bi.locations.length() > 0 ? bi.locations.percentageFromCfi(cfi) : 0;
          const current =
            bi.locations.length() > 0
              ? Math.max(1, Math.round(pctLoc * totalLocs) || 1)
              : Math.max(1, initialPage || 1);

          setCurrentPage(current);
          if (totalLocs > 0) {
            setTotalPages(totalLocs);
            setTimeLeft(calcTime(current, totalLocs));
          }

          const nowIso = new Date().toISOString();
          if (typeof navigator !== 'undefined' && !navigator.onLine && userId && bookId) {
            await enqueueOfflineAction({
              type: 'progress',
              userId,
              bookId,
              current_page: current,
              ...(totalLocs > 0 ? { total_pages: totalLocs } : {}),
              last_cfi: cfi,
              updated_at: nowIso,
            });
          } else {
            await supabase
              .from('books')
              .update({
                current_page: current,
                ...(totalLocs > 0 ? { total_pages: totalLocs } : {}),
                last_cfi: cfi,
                updated_at: nowIso,
              })
              .eq('id', bookId);
          }

          if (isFirstRelocated) {
            isFirstRelocated = false;
            return;
          }
          recordActiveReadingTurn();
          queueXp();
        });

        // Gera mapa de localizações em segundo plano para o slider e contagem total de páginas
        bi.locations.generate(1024).then(async () => {
          if (!mounted) return;
          const total = bi.locations.length();
          setTotalPages(total);

          if (!queryCfi && !initialCfi && initialPage > 1 && total > 0) {
            await rendition.display(
              bi.locations.cfiFromPercentage(Math.min(0.999, initialPage / total))
            );
          } else if (currentCfiRef.current && total > 0) {
            const pctLoc = bi.locations.percentageFromCfi(currentCfiRef.current);
            const current = Math.max(1, Math.round(pctLoc * total) || 1);
            setCurrentPage(current);
            setTimeLeft(calcTime(current, total));
          }
        }).catch(() => {
          // ignora erro na geração de localizações
        });
      } catch (err) {
        console.error('Erro ao carregar EPUB:', err);
        if (mounted) {
          setReaderError('Não foi possível abrir este arquivo ePUB.');
          setLoading(false);
        }
      }
    }

    initEpub();

    return () => {
      mounted = false;
      if (xpFlushRef.current) clearTimeout(xpFlushRef.current);
      if (pendingXpRef.current > 0) flushXp();
      renditionRef.current?.destroy();
      localBook?.destroy?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEpub, bookId, bookPdfUrl, userId]);

  // ─── Limpeza de XP ao fechar leitor PDF ───────────────────────────────────

  useEffect(() => {
    if (!bookId || !userId || fileFormat !== 'pdf') return;
    lastTurnAtRef.current = Date.now();

    return () => {
      if (xpFlushRef.current) clearTimeout(xpFlushRef.current);
      if (pendingXpRef.current > 0) flushXp();
    };
  }, [bookId, userId, fileFormat, flushXp]);

  // ─── Callbacks do PDF ─────────────────────────────────────────────────────

  const handlePdfReady = useCallback(
    (numPages: number, outline: TocItem[]) => {
      setTotalPages(numPages);
      setToc(outline);
      flatTocRef.current = flattenToc(outline);
      setLoading(false);
      const startPage = queryPage ? Number(queryPage) : initialPage || 1;
      const clamped = Math.max(1, Math.min(startPage, numPages));
      setCurrentPage(clamped);
      setTimeLeft(calcTime(clamped, numPages));

      if (bookId && numPages > 0) {
        supabase
          .from('books')
          .update({
            total_pages: numPages,
            updated_at: new Date().toISOString(),
          })
          .eq('id', bookId);
      }
    },
    [bookId, initialPage, queryPage, calcTime]
  );

  const handlePdfError = useCallback((msg: string) => {
    setReaderError(msg);
    setLoading(false);
  }, []);

  // ─── Mudança de tema & tipografia ─────────────────────────────────────────

  const changeTheme = (t: ReaderTheme) => {
    setTheme(t);
    applyThemeRef.current?.(t, fontSize, fontFamily, lineHeight, marginPreset);
  };

  const changeFontSize = (nextSize: number) => {
    const clamped = Math.max(14, Math.min(28, nextSize));
    setFontSize(clamped);
    applyThemeRef.current?.(theme, clamped, fontFamily, lineHeight, marginPreset);
  };

  const changeFontFamily = (nextFamily: ReaderFontFamily) => {
    setFontFamily(nextFamily);
    applyThemeRef.current?.(theme, fontSize, nextFamily, lineHeight, marginPreset);
  };

  const changeLineHeight = (nextLh: number) => {
    setLineHeight(nextLh);
    applyThemeRef.current?.(theme, fontSize, fontFamily, nextLh, marginPreset);
  };

  const changeMarginPreset = (nextMargin: ReaderMarginPreset) => {
    setMarginPreset(nextMargin);
    applyThemeRef.current?.(theme, fontSize, fontFamily, lineHeight, nextMargin);
  };

  const handleToggleReaderSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playPageTurn();
  };

  const handleCloseReader = () => {
    playBookClose();
    router.back();
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ─── Marcador (Bookmark) ──────────────────────────────────────────────────

  const currentBookmark = useMemo(() => {
    if (isEpub && currentCfiRef.current) {
      const byCfi = bookmarks.find((bm) => bm.cfi === currentCfiRef.current);
      if (byCfi) return byCfi;
    }
    return bookmarks.find((bm) => bm.page_number === currentPage) || null;
  }, [bookmarks, currentPage, isEpub]);

  const toggleBookmark = async () => {
    if (!userId || !book?.id) return;

    if (currentBookmark) {
      const { error } = await supabase
        .from('book_bookmarks')
        .delete()
        .eq('id', currentBookmark.id);
      if (!error) {
        setBookmarks((prev) => prev.filter((b) => b.id !== currentBookmark.id));
        showToast('🔖', 'Marcador removido', `Página ${currentBookmark.page_number}`);
      }
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineAction({
        type: 'bookmark_add',
        userId,
        bookId: book.id,
        cfi: isEpub ? currentCfiRef.current : null,
        page_number: currentPage,
        chapter_title: currentChapter,
      });
      setBookmarks((prev) => [
        {
          id: `offline-${Date.now()}`,
          user_id: userId,
          book_id: book.id,
          cfi: isEpub ? currentCfiRef.current : null,
          page_number: currentPage,
          chapter_title: currentChapter,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      showToast('🔖', 'Página marcada (offline)', `Página ${currentPage}`);
      return;
    }

    const { data, error } = await supabase
      .from('book_bookmarks')
      .insert({
        user_id: userId,
        book_id: book.id,
        cfi: isEpub ? currentCfiRef.current : null,
        page_number: currentPage,
        chapter_title: currentChapter,
      })
      .select()
      .single();

    if (!error && data) {
      setBookmarks((prev) => [data as BookBookmark, ...prev]);
      showToast('🔖', 'Página marcada!', `Página ${currentPage}`);
      await checkBadgesInReader(userId);
    }
  };

  const deleteBookmarkById = async (bmId: string) => {
    const { error } = await supabase.from('book_bookmarks').delete().eq('id', bmId);
    if (!error) setBookmarks((prev) => prev.filter((b) => b.id !== bmId));
  };

  // ─── Destaques (Highlights) & Notas ───────────────────────────────────────

  const saveHighlight = async (color: HighlightColor, noteText?: string) => {
    if (!pendingSelection || !userId || !book?.id) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineAction({
        type: 'bookmark_add',
        userId,
        bookId: book.id,
        cfi: isEpub ? currentCfiRef.current : null,
        page_number: currentPage,
        chapter_title: currentChapter,
      });
      setBookmarks((prev) => [
        {
          id: `offline-${Date.now()}`,
          user_id: userId,
          book_id: book.id,
          cfi: isEpub ? currentCfiRef.current : null,
          page_number: currentPage,
          chapter_title: currentChapter,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      showToast('🔖', 'Página marcada (offline)', `Página ${currentPage}`);
      return;
    }

    const { data, error } = await supabase
      .from('book_highlights')
      .insert({
        user_id: userId,
        book_id: book.id,
        cfi: pendingSelection.cfi,
        page_number: currentPage,
        selected_text: pendingSelection.text,
        note: noteText?.trim() || null,
        color,
        chapter_title: currentChapter,
      })
      .select()
      .single();

    if (!error && data) {
      const saved = data as BookHighlight;
      setHighlights((prev) => [saved, ...prev]);

      if (isEpub && saved.cfi && renditionRef.current?.annotations) {
        try {
          renditionRef.current.annotations.add(
            'highlight',
            saved.cfi,
            {},
            undefined,
            `hl-${saved.id}`,
            {
              fill: HIGHLIGHT_STYLES[color].epubFill,
              'fill-opacity': '0.35',
              'mix-blend-mode': 'multiply',
            }
          );
        } catch {
          // ignora erro de anotação
        }
      }

      setPendingSelection(null);
      setNoteMode(false);
      setNoteInput('');
      showToast('✨', noteText ? 'Nota salva!' : 'Trecho destacado!', `Página ${currentPage}`);
      await checkBadgesInReader(userId);
    }
  };

  const deleteHighlightById = async (hlId: string) => {
    const target = highlights.find((h) => h.id === hlId);
    const { error } = await supabase.from('book_highlights').delete().eq('id', hlId);
    if (!error) {
      setHighlights((prev) => prev.filter((h) => h.id !== hlId));
      if (isEpub && target?.cfi && renditionRef.current?.annotations) {
        try {
          renditionRef.current.annotations.remove(target.cfi, 'highlight');
        } catch {
          // ignora
        }
      }
    }
  };

  // ─── Salto via TOC, Bookmark, Highlight ou Scrubber ───────────────────────

  const handleSelectToc = (item: TocItem) => {
    if (isEpub && item.href) {
      renditionRef.current?.display(item.href);
    } else if (!isEpub && item.pageNumber) {
      goToPdfPage(item.pageNumber, false);
    }
  };

  const handleSelectBookmark = (bm: BookBookmark) => {
    if (isEpub) {
      if (bm.cfi) renditionRef.current?.display(bm.cfi);
      else if (totalPages > 0 && bookInstanceRef.current) {
        const cfi = bookInstanceRef.current.locations.cfiFromPercentage(bm.page_number / totalPages);
        renditionRef.current?.display(cfi);
      }
    } else {
      goToPdfPage(bm.page_number, false);
    }
  };

  const handleSelectHighlight = (hl: BookHighlight) => {
    if (isEpub && hl.cfi) {
      renditionRef.current?.display(hl.cfi);
    } else if (!isEpub) {
      goToPdfPage(hl.page_number, false);
    }
  };

  const commitScrub = (targetPage: number) => {
    setScrubPage(null);
    if (totalPages <= 0) return;

    if (isEpub && bookInstanceRef.current) {
      const pct = Math.min(0.999, Math.max(0, (targetPage - 1) / totalPages));
      const cfi = bookInstanceRef.current.locations.cfiFromPercentage(pct);
      renditionRef.current?.display(cfi);
    } else if (!isEpub) {
      goToPdfPage(targetPage, false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  // Atualizar dependências de flushXp caso id mude
  const handleFinishAndReview = async () => {
    if (!book?.id) return;
    const finalTotal = Math.max(1, totalPages || book.total_pages || currentPage || 1);
    if (typeof navigator === 'undefined' || navigator.onLine) {
      await supabase
        .from('books')
        .update({
          status: 'finalizado',
          current_page: finalTotal,
          total_pages: finalTotal,
          updated_at: new Date().toISOString(),
        })
        .eq('id', book.id);
    }
    router.push(`/book/${book.id}/review`);
  };

  const th = THEMES[theme];
  const displayPage = scrubPage ?? currentPage;
  const pct = totalPages > 0 ? Math.min(100, (displayPage / totalPages) * 100) : 0;
  const pctText = Math.round(pct);

  return (
    <div
      className="h-screen flex flex-col overflow-hidden relative select-none"
      style={{ background: th.shell }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* ── HEADER ── */}
      <AnimatePresence>
        {uiVisible && (
          <motion.header
            key="header"
            initial={{ y: -64, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -64, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className={`absolute top-0 left-0 right-0 z-30 px-4 py-3.5 border-b backdrop-blur-md flex justify-between items-center gap-3 ${th.chrome} ${th.chromeBorder} ${th.chromeText}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={handleCloseReader}
                className="p-1.5 rounded-full opacity-60 hover:opacity-100 transition-opacity"
                aria-label="Voltar para a estante"
              >
                <ArrowLeft size={20} />
              </button>
              <button
                onClick={() => setNavDrawerOpen(true)}
                className="p-1.5 rounded-full opacity-70 hover:opacity-100 transition-opacity"
                aria-label="Abrir sumário, marcadores e destaques"
              >
                <List size={19} />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-bold truncate max-w-[140px]">
                  {book?.title || ''}
                </p>
                {currentChapter && (
                  <p className="text-[9px] opacity-50 truncate max-w-[140px]">
                    {currentChapter}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {!readerError && book?.pdf_url && (
                <button
                  onClick={() => {
                    lastActivityAtRef.current = Date.now();
                    setSessionPaused((p) => !p);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold tabular-nums transition-colors ${
                    sessionPaused
                      ? 'bg-amber-500/20 text-amber-600'
                      : 'bg-black/5 hover:bg-black/10'
                  }`}
                  title={sessionPaused ? 'Retomar cronômetro da sessão' : 'Pausar cronômetro da sessão'}
                  aria-label="Cronômetro da sessão de leitura"
                >
                  {sessionPaused ? <Play size={10} fill="currentColor" /> : <Clock size={11} />}
                  <span>{formatTimer(sessionSeconds)}</span>
                  {!sessionPaused && <Pause size={9} className="opacity-50" />}
                </button>
              )}

              <button
                onClick={() => setTypographyOpen((v) => !v)}
                className={`px-2.5 py-1.5 rounded-full text-xs font-black tracking-tight transition-colors ${
                  isTypographyOpen ? 'bg-[#1A1A1A] text-white' : 'bg-black/5 hover:bg-black/10'
                }`}
                aria-label="Ajustar tamanho da fonte"
                title="Tamanho da fonte"
              >
                Aa
              </button>

              <button
                onClick={toggleBookmark}
                className="p-2 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
                aria-label={currentBookmark ? 'Remover marcador' : 'Marcar página'}
              >
                <Bookmark
                  size={16}
                  fill={currentBookmark ? 'currentColor' : 'none'}
                  className={currentBookmark ? 'text-amber-500' : ''}
                />
              </button>

              {/* Seletor de tema — 4 swatches */}
              <div className="flex bg-black/5 p-1 rounded-full gap-0.5">
                {THEME_ORDER.map((key) => (
                  <button
                    key={key}
                    onClick={() => changeTheme(key)}
                    aria-label={`Tema ${key}`}
                    className={`w-5 h-5 rounded-full border-2 transition-all ${THEMES[key].swatchBg} ${
                      theme === key ? THEMES[key].swatchDot : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      {/* ── POPOVER DE TIPOGRAFIA (Aa) ── */}
      <AnimatePresence>
        {uiVisible && isTypographyOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            className="absolute top-16 right-4 z-40 w-72 bg-white text-[#1A1A1A] border border-stone-200 rounded-2xl shadow-2xl p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-stone-400">
                Tipografia
              </span>
              <span className="text-xs font-bold text-[#1A1A1A]">{fontSize}px</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => changeFontSize(fontSize - 2)}
                disabled={fontSize <= 14}
                className="flex-1 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-40 flex items-center justify-center gap-1 text-xs font-bold"
                aria-label="Diminuir fonte"
              >
                <Minus size={13} />
                A-
              </button>
              <button
                onClick={() => changeFontSize(fontSize + 2)}
                disabled={fontSize >= 28}
                className="flex-1 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-40 flex items-center justify-center gap-1 text-sm font-bold"
                aria-label="Aumentar fonte"
              >
                <Plus size={14} />
                A+
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'serif', label: 'Serifa' },
                { id: 'sans', label: 'Sans' },
                { id: 'mono', label: 'Mono' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  onClick={() => changeFontFamily(f.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    fontFamily === f.id
                      ? 'bg-[#1A1A1A] text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Entrelinha */}
            <div className="pt-2 border-t border-stone-100 space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-stone-400">
                Entrelinha
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { value: 1.4, label: 'Compacta' },
                  { value: 1.75, label: 'Normal' },
                  { value: 2.1, label: 'Ampla' },
                ] as const).map((lh) => (
                  <button
                    key={lh.value}
                    onClick={() => changeLineHeight(lh.value)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                      lineHeight === lh.value
                        ? 'bg-[#1A1A1A] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {lh.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Margens */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-stone-400">
                Margens
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'compact', label: 'Estreita' },
                  { id: 'normal', label: 'Média' },
                  { id: 'wide', label: 'Larga' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => changeMarginPreset(m.id)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                      marginPreset === m.id
                        ? 'bg-[#1A1A1A] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Efeitos Sonoros Sutis */}
            <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} className="text-stone-400" />}
                <span className="text-[11px] font-bold">Sons sutis</span>
              </div>
              <button
                onClick={handleToggleReaderSound}
                className={`px-3 py-1 rounded-full text-[10px] font-bold transition-colors ${
                  soundOn ? 'bg-[#1A1A1A] text-white' : 'bg-stone-100 text-stone-500'
                }`}
              >
                {soundOn ? 'Ligado' : 'Mudo'}
              </button>
            </div>

            {fileFormat === 'pdf' && (
              <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold">Texto Adaptável</p>
                  <p className="text-[9px] text-stone-400">
                    Ajusta a fonte do PDF sem dar zoom
                  </p>
                </div>
                <button
                  onClick={() => setPdfReflowMode((v) => !v)}
                  className={`px-3 py-1.5 rounded-full text-[10px] font-bold transition-colors ${
                    pdfReflowMode
                      ? 'bg-[#1A1A1A] text-white'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {pdfReflowMode ? 'Ativo' : 'Ativar'}
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── VIEWER ── */}
      <main
        className="flex-1 relative flex items-center justify-center overflow-hidden"
        onClick={(e) => {
          if (e.target === e.currentTarget) setUiVisible((v) => !v);
        }}
      >
        {loadingReader && (
          <div className="absolute inset-0 flex items-center justify-center z-50" style={{ background: th.shell }}>
            <Loader2 className="animate-spin text-stone-300" size={36} />
          </div>
        )}

        {readerError ? (
          <div className="text-center px-6 max-w-sm">
            <p
              className={`text-sm font-bold mb-2 ${
                book && !book.pdf_url ? 'text-stone-700' : 'text-red-500'
              }`}
            >
              {readerError}
            </p>
            {book && !book.pdf_url && (
              <p className="text-xs text-stone-400 mb-4">
                {book.status === 'finalizado'
                  ? 'Obra marcada como 100% concluída na sua biblioteca.'
                  : 'Você pode gerenciar status, coleção e posts sociais pela Biblioteca.'}
              </p>
            )}
            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              <button
                onClick={() => router.back()}
                className="px-4 py-2 rounded-full bg-stone-100 text-[#1A1A1A] text-xs font-bold"
              >
                Voltar
              </button>
              {book && !book.pdf_url && (
                <Link
                  href={`/book/${book.id}/review`}
                  className="px-4 py-2 rounded-full bg-[#1A1A1A] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Sparkles size={13} />
                  Resumo & Avaliar
                </Link>
              )}
            </div>
          </div>
        ) : isEpub ? (
          <div
            ref={viewerRef}
            className={`h-full w-full max-w-4xl transition-colors duration-300 ${th.viewer}`}
            style={{
              paddingTop: uiVisible ? '60px' : 0,
              paddingBottom: uiVisible ? '86px' : 0,
              transition: 'padding 0.22s ease',
            }}
          />
        ) : pdfPublicUrl ? (
          <div
            className="h-full w-full"
            style={{
              paddingTop: uiVisible ? '60px' : 0,
              paddingBottom: uiVisible ? '86px' : 0,
              transition: 'padding 0.22s ease',
            }}
          >
            <PdfViewer
              url={pdfPublicUrl}
              pageNumber={currentPage}
              theme={theme}
              reflowMode={pdfReflowMode}
              fontSize={fontSize}
              fontFamily={fontFamily}
              lineHeight={lineHeight}
              marginPreset={marginPreset}
              onDocumentReady={handlePdfReady}
              onError={handlePdfError}
              onSelectText={(text) => {
                setPendingSelection({ text, cfi: null });
                setNoteMode(false);
                setNoteInput('');
              }}
              onCenterTap={() => setUiVisible((v) => !v)}
            />
          </div>
        ) : null}

        {/* Zonas de clique lateral */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
          aria-label="Página anterior"
          className="absolute left-0 top-16 bottom-24 w-[10%] z-20"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
          aria-label="Próxima página"
          className="absolute right-0 top-16 bottom-24 w-[10%] z-20"
        />
      </main>

      {/* ── DRAWER SUMÁRIO / MARCADORES / DESTAQUES ── */}
      <ReaderDrawers
        isOpen={isNavDrawerOpen}
        onClose={() => setNavDrawerOpen(false)}
        toc={toc}
        bookmarks={bookmarks}
        highlights={highlights}
        onSelectToc={handleSelectToc}
        onSelectBookmark={handleSelectBookmark}
        onDeleteBookmark={deleteBookmarkById}
        onSelectHighlight={handleSelectHighlight}
        onDeleteHighlight={deleteHighlightById}
      />

      {/* ── BARRA FLUTUANTE DE HIGHLIGHT / NOTA ── */}
      <AnimatePresence>
        {pendingSelection && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[90] bg-white text-[#1A1A1A] border border-stone-200 rounded-2xl shadow-2xl p-3.5 w-[calc(100%-2rem)] max-w-sm"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">
                Destacar ou Anotar
              </p>
              <button
                onClick={() => {
                  setPendingSelection(null);
                  setNoteMode(false);
                }}
                className="text-stone-300 hover:text-[#1A1A1A]"
                aria-label="Fechar seleção"
              >
                <X size={15} />
              </button>
            </div>

            <p className="text-xs italic text-stone-500 line-clamp-2 mb-3 font-serif">
              “{pendingSelection.text}”
            </p>

            {noteMode ? (
              <div className="space-y-2.5">
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Escreva sua nota sobre este trecho..."
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-xs font-medium outline-none focus:border-[#1A1A1A] resize-none"
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {(['amber', 'blue', 'green', 'rose'] as HighlightColor[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSelectedColor(c)}
                        className={`w-6 h-6 rounded-full ${HIGHLIGHT_STYLES[c].dot} border-2 ${
                          selectedColor === c ? 'border-[#1A1A1A] scale-110' : 'border-transparent'
                        } transition-transform`}
                        aria-label={`Cor ${HIGHLIGHT_STYLES[c].label}`}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() => saveHighlight(selectedColor, noteInput)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#1A1A1A] text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Check size={13} />
                    Salvar Nota
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {(['amber', 'blue', 'green', 'rose'] as HighlightColor[]).map((c) => (
                    <button
                      key={c}
                      onClick={() => saveHighlight(c)}
                      className={`w-7 h-7 rounded-full ${HIGHLIGHT_STYLES[c].dot} hover:scale-110 transition-transform border border-black/10`}
                      aria-label={`Destacar em ${HIGHLIGHT_STYLES[c].label}`}
                    />
                  ))}
                </div>
                <button
                  onClick={() => setNoteMode(true)}
                  className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <StickyNote size={13} />
                  Adicionar Nota
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── TOAST ── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 60, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[100] bg-[#0A0A0A] text-white rounded-2xl px-5 py-4 flex items-center gap-3 shadow-2xl shadow-black/30 min-w-[200px]"
          >
            <span className="text-2xl">{toast.icon}</span>
            <div>
              <p className="text-sm font-bold leading-tight">{toast.title}</p>
              <p className="text-[10px] text-stone-400 mt-0.5">{toast.sub}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── FOOTER COM BARRA DESLIZANTE DE PÁGINAS ── */}
      <AnimatePresence>
        {uiVisible && (
          <motion.footer
            key="footer"
            initial={{ y: 86, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 86, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className={`absolute bottom-0 left-0 right-0 z-30 px-6 py-3.5 border-t backdrop-blur-md ${th.chrome} ${th.chromeBorder} ${th.chromeText}`}
          >
            {scrubPage !== null && (
              <div className="absolute -top-9 left-1/2 -translate-x-1/2 bg-[#1A1A1A] text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-lg">
                Ir para pág. {scrubPage} ({pctText}%)
              </div>
            )}

            <div className="max-w-3xl mx-auto space-y-2">
              <input
                type="range"
                min={1}
                max={Math.max(1, totalPages)}
                value={Math.min(Math.max(1, displayPage), Math.max(1, totalPages))}
                disabled={totalPages <= 1}
                onChange={(e) => setScrubPage(Number(e.target.value))}
                onMouseUp={(e) => commitScrub(Number((e.target as HTMLInputElement).value))}
                onTouchEnd={(e) => commitScrub(Number((e.target as HTMLInputElement).value))}
                onKeyUp={(e) => commitScrub(Number((e.target as HTMLInputElement).value))}
                aria-label="Barra deslizante de páginas"
                className="w-full h-1.5 accent-[#1A1A1A] cursor-pointer"
              />

              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-70 tabular-nums">
                <span>
                  {displayPage} / {totalPages || '...'}
                </span>
                {pctText >= 95 && book && totalPages > 0 ? (
                  <button
                    type="button"
                    onClick={handleFinishAndReview}
                    className="px-3 py-1 rounded-full bg-[#1A1A1A] text-white text-[10px] font-bold tracking-normal normal-case inline-flex items-center gap-1 shadow-sm"
                  >
                    <Sparkles size={11} />
                    {book.status === 'finalizado' ? 'Ver Resumo & Review' : 'Concluir & Avaliar'}
                  </button>
                ) : (
                  <span>{timeLeft}</span>
                )}
                <span>{pctText}%</span>
              </div>
            </div>
          </motion.footer>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ReaderPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-[#F8F9F7]">
          <Loader2 className="animate-spin text-stone-300" size={32} />
        </div>
      }
    >
      <ReaderContent />
    </Suspense>
  );
}
