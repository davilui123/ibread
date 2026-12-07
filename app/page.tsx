"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import {
  computeBadgeContext,
  ensureUserStats,
  hydrateCloudReadingState,
  pushCloudReadingState,
  syncUnlockedBadges,
  type Badge,
  type UserStats,
  type WrappedSummary,
} from '@/lib/gamification';
import { checkAndFireDailyReminder } from '@/lib/reminders';
import { playAchievementSparkle, playAppOpen } from '@/lib/sounds';
import {
  flushOfflineQueue,
  getUserSnapshot,
  listOfflineBookIds,
  listOfflineBooks,
  saveUserSnapshot,
} from '@/lib/offline';
import type { Book } from '@/lib/types';
import AuthScreen from '@/components/AuthScreen';
import HomeView from '@/components/HomeView';
import LibraryView from '@/components/LibraryView';
import NewsView from '@/components/NewsView';
import NotesView from '@/components/NotesView';
import ProgressView from '@/components/ProgressView';
import ProfileDrawer from '@/components/ProfileDrawer';
import BookUpload from '@/components/BookUpload';
import SocialShareModal, { type SocialMomentId } from '@/components/SocialShareModal';
import { BadgeEmblem } from '@/components/LiteraryIcons';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home as HomeIcon,
  Library,
  Newspaper,
  Highlighter,
  Target,
  Loader2,
  WifiOff,
} from 'lucide-react';

type MainTab = 'home' | 'library' | 'news' | 'notes' | 'progress';

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<MainTab>('home');

  const [books, setBooks] = useState<Book[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [unlockedBadgeIds, setUnlockedBadgeIds] = useState<string[]>([]);
  const [noteCounts, setNoteCounts] = useState<{
    highlightsCount: number;
    highlightsWithNotesCount: number;
    bookmarksCount: number;
  }>({
    highlightsCount: 0,
    highlightsWithNotesCount: 0,
    bookmarksCount: 0,
  });
  const [dataLoading, setDataLoading] = useState(false);
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [newBadge, setNewBadge] = useState<Badge | null>(null);
  const [offlineIds, setOfflineIds] = useState<string[]>([]);
  const [isOffline, setIsOffline] = useState(false);
  const [shareState, setShareState] = useState<{
    book: Book | null;
    moment: SocialMomentId;
    badge?: Badge | null;
    wrapped?: WrappedSummary | null;
  } | null>(null);

  const checkingBadgesRef = useRef(false);

  // Registra Service Worker e monitora estado online/offline
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const syncStatus = () => {
      setIsOffline(!navigator.onLine);
    };
    syncStatus();

    const onOnline = () => {
      setIsOffline(false);
      if (user?.id) {
        flushOfflineQueue(supabase, user.id).then((synced) => {
          if (synced > 0) loadUserDataRef.current?.(user.id);
        });
      }
    };
    const onOffline = () => setIsOffline(true);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [user?.id]);

  // Monitora sessão Auth
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
      if (!session) {
        setBooks([]);
        setStats(null);
        setUnlockedBadgeIds([]);
        setStatsLoaded(false);
        setActiveTab('home');
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadUserDataRef = useRef<((uid: string) => Promise<void>) | null>(null);
  const lastSyncRefreshRef = useRef<number>(0);

  const loadUserData = useCallback(async (uid: string) => {
    setDataLoading(true);
    try {
      const savedOfflineIds = await listOfflineBookIds();
      setOfflineIds(savedOfflineIds);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const [snapshot, offlineBooks] = await Promise.all([
          getUserSnapshot(uid),
          listOfflineBooks(),
        ]);
        if (offlineBooks.length > 0) {
          setBooks(offlineBooks);
        } else if (snapshot?.books) {
          setBooks(snapshot.books);
        }
        if (snapshot?.stats) setStats(snapshot.stats);
        if (snapshot?.unlockedBadgeIds) setUnlockedBadgeIds(snapshot.unlockedBadgeIds);
        setStatsLoaded(true);
        return;
      }

      await flushOfflineQueue(supabase, uid);

      const [freshUserRes, booksRes, loadedStats, badgeRes, hlRes, hlNotesRes, bmRes] =
        await Promise.all([
          supabase.auth.getUser(),
          supabase
            .from('books')
            .select('*')
            .eq('user_id', uid)
            .order('updated_at', { ascending: false }),
          ensureUserStats(supabase, uid),
          supabase.from('user_badges').select('badge_id, unlocked_at').eq('user_id', uid),
          supabase
            .from('book_highlights')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', uid),
          supabase
            .from('book_highlights')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', uid)
            .not('note', 'is', null),
          supabase
            .from('book_bookmarks')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', uid),
        ]);

      if (freshUserRes.data.user) {
        hydrateCloudReadingState(uid, freshUserRes.data.user.user_metadata);
        setUser(freshUserRes.data.user);
        // Sobe qualquer progresso local mais recente para manter celular e computador idênticos
        pushCloudReadingState(supabase, uid).catch(() => {});
      }

      const nextBooks = !booksRes.error ? ((booksRes.data as Book[]) || []) : [];
      const badgeRows = (badgeRes.data as { badge_id: string; unlocked_at?: string | null }[] | null) ?? [];
      const nextBadges = badgeRows.map((b) => b.badge_id);

      setBooks(nextBooks);
      setUnlockedBadgeIds(nextBadges);
      setNoteCounts({
        highlightsCount: hlRes.count ?? 0,
        highlightsWithNotesCount: hlNotesRes.count ?? 0,
        bookmarksCount: bmRes.count ?? 0,
      });
      if (loadedStats) setStats(loadedStats);
      setStatsLoaded(true);
      setBadgeSignalTick((v) => v + 1);
      lastSyncRefreshRef.current = Date.now();

      await saveUserSnapshot(uid, {
        books: nextBooks,
        stats: loadedStats,
        unlockedBadgeIds: nextBadges,
      });
    } catch {
      const [snapshot, offlineBooks] = await Promise.all([
        getUserSnapshot(uid),
        listOfflineBooks(),
      ]);
      if (offlineBooks.length > 0) setBooks(offlineBooks);
      else if (snapshot?.books) setBooks(snapshot.books);
      if (snapshot?.stats) setStats(snapshot.stats);
      if (snapshot?.unlockedBadgeIds) setUnlockedBadgeIds(snapshot.unlockedBadgeIds);
      setStatsLoaded(true);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUserDataRef.current = loadUserData;
  }, [loadUserData]);

  useEffect(() => {
    if (user?.id) {
      playAppOpen();
      loadUserData(user.id);
    }
  }, [user?.id, loadUserData]);

  // Re-sincroniza XP, Mapa de Leitura e perfil ao voltar para o app (celular ↔ PC)
  useEffect(() => {
    if (!user?.id || typeof window === 'undefined') return;
    const uid = user.id;
    const handleResume = () => {
      if (document.visibilityState === 'hidden') return;
      if (!navigator.onLine) return;
      if (Date.now() - lastSyncRefreshRef.current < 10_000) return;
      loadUserDataRef.current?.(uid);
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [user?.id]);

  // Verifica lembrete diário de streak (PWA Notification)
  useEffect(() => {
    if (!user?.id || !statsLoaded) return;
    const runCheck = () => {
      checkAndFireDailyReminder(user.id, stats?.last_read_date, stats?.streak_count ?? 0);
    };
    runCheck();
    const timer = setInterval(runCheck, 60000);
    return () => clearInterval(timer);
  }, [user?.id, statsLoaded, stats?.last_read_date, stats?.streak_count]);

  const [badgeSignalTick, setBadgeSignalTick] = useState(0);

  const badgeContext = useMemo(
    () =>
      computeBadgeContext(
        books,
        {
          ...noteCounts,
          offlineBooksCount: offlineIds.length,
        },
        user?.id || ''
      ),
    // badgeSignalTick forces re-evaluation when local secret signals change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [books, noteCounts, offlineIds.length, user?.id, badgeSignalTick]
  );

  // Verifica conquistas após stats + badges iniciais carregarem (apenas quando online)
  useEffect(() => {
    if (isOffline || !user?.id || !statsLoaded || !stats || checkingBadgesRef.current) return;

    let cancelled = false;
    const runBadgeSync = async () => {
      checkingBadgesRef.current = true;
      try {
        const result = await syncUnlockedBadges(
          supabase,
          user.id,
          stats,
          unlockedBadgeIds,
          badgeContext
        );
        if (cancelled) return;
        if (result.newlyUnlocked.length > 0) {
          setUnlockedBadgeIds(result.updatedBadgeIds);
          setStats(result.updatedStats);
          playAchievementSparkle();
          setNewBadge(result.newlyUnlocked[0]);
          setTimeout(() => setNewBadge(null), 3500);
        }
      } finally {
        checkingBadgesRef.current = false;
      }
    };

    runBadgeSync();
    return () => {
      cancelled = true;
    };
  }, [isOffline, user?.id, statsLoaded, stats, unlockedBadgeIds, badgeContext]);

  const existingCollections = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.category?.trim()) set.add(b.category.trim());
    });
    return Array.from(set);
  }, [books]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9F7] flex items-center justify-center">
        <Loader2 className="animate-spin text-stone-300" size={32} />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F8F9F7]">
      {isOffline && (
        <div className="bg-[#1A1A1A] text-white text-[11px] font-bold px-4 py-2 flex items-center justify-center gap-2">
          <WifiOff size={13} />
          <span>Modo offline — exibindo livros salvos no dispositivo</span>
        </div>
      )}

      {dataLoading && books.length === 0 ? (
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="animate-spin text-stone-300" size={32} />
        </div>
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeView
              user={user}
              books={books}
              stats={stats}
              onOpenProgress={() => setActiveTab('progress')}
              onOpenProfile={() => setIsProfileOpen(true)}
              onOpenLibrary={() => setActiveTab('library')}
              onOpenUpload={() => setIsUploadOpen(true)}
              onShareBook={(targetBook) =>
                setShareState({
                  book: targetBook,
                  moment: targetBook.status === 'finalizado' ? 'finished' : 'pages_milestone',
                })
              }
            />
          )}

          {activeTab === 'library' && (
            <LibraryView
              books={books}
              onBooksChange={setBooks}
              onOpenUpload={() => setIsUploadOpen(true)}
              onShareBook={(targetBook) =>
                setShareState({
                  book: targetBook,
                  moment: targetBook.status === 'finalizado' ? 'finished' : 'pages_milestone',
                })
              }
              offlineBookIds={offlineIds}
              onOfflineIdsChange={setOfflineIds}
            />
          )}

          {activeTab === 'news' && (
            <NewsView
              userId={user.id}
              onNewsActivity={() => setBadgeSignalTick((v) => v + 1)}
            />
          )}

          {activeTab === 'notes' && (
            <NotesView userId={user.id} books={books} />
          )}

          {activeTab === 'progress' && (
            <ProgressView
              user={user}
              books={books}
              stats={stats}
              unlockedBadgeIds={unlockedBadgeIds}
              badgeContext={badgeContext}
              onStatsUpdated={setStats}
              onOpenProfile={() => setIsProfileOpen(true)}
            />
          )}
        </>
      )}

      {/* ── MODAL UPLOAD ── */}
      <AnimatePresence>
        {isUploadOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsUploadOpen(false)}
            className="fixed inset-0 bg-black/30 backdrop-blur-xs z-[110] flex items-center justify-center p-4"
          >
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md flex justify-center">
              <BookUpload
                user={user}
                existingCollections={existingCollections}
                onClose={() => setIsUploadOpen(false)}
                onSuccess={() => {
                  setIsUploadOpen(false);
                  loadUserData(user.id);
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODAL SOCIAL SHARE ── */}
      <SocialShareModal
        isOpen={Boolean(shareState)}
        onClose={() => setShareState(null)}
        book={shareState?.book ?? null}
        books={books}
        streakCount={stats?.streak_count ?? 0}
        initialMoment={shareState?.moment ?? 'pages_milestone'}
        unlockedBadgeIds={unlockedBadgeIds}
        initialBadge={shareState?.badge ?? null}
        wrappedSummary={shareState?.wrapped ?? null}
        userId={user.id}
        onShared={() => setBadgeSignalTick((v) => v + 1)}
      />

      {/* ── DRAWER DE PERFIL & PREFERÊNCIAS ── */}
      <ProfileDrawer
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={user}
        stats={stats}
        onUserUpdated={setUser}
      />

      {/* ── TOAST DE CONQUISTA ── */}
      <AnimatePresence>
        {newBadge && (
          <motion.div
            initial={{ opacity: 0, y: 80, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[120] bg-[#1A1A1A] text-white rounded-2xl px-5 py-4 flex items-center gap-3 shadow-2xl shadow-black/25 min-w-[240px]"
          >
            <BadgeEmblem badgeId={newBadge.id} tier={newBadge.tier} unlocked size={38} />
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-stone-400 mb-0.5">
                Conquista desbloqueada
              </p>
              <p className="text-sm font-bold">{newBadge.label}</p>
              <p className="text-[10px] text-amber-400 font-black">+{newBadge.xpReward} XP</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── BARRA INFERIOR FLUTUANTE (5 ABAS) ── */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] bg-white/90 backdrop-blur-xl border border-stone-200/70 shadow-[0_16px_40px_rgba(0,0,0,0.10)] rounded-full p-1.5 flex items-center gap-0.5 w-[calc(100%-1.5rem)] max-w-md"
      >
        {([
          { id: 'home', label: 'Início', icon: HomeIcon },
          { id: 'library', label: 'Biblioteca', icon: Library },
          { id: 'news', label: 'Notícias', icon: Newspaper },
          { id: 'notes', label: 'Notas', icon: Highlighter },
          { id: 'progress', label: 'Progresso', icon: Target },
        ] as const).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex-1 min-w-0 px-1.5 py-2 rounded-full flex flex-col items-center justify-center gap-0.5 transition-all ${
                active ? 'text-[#1A1A1A]' : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-stone-100 rounded-full -z-10"
                />
              )}
              <Icon size={18} strokeWidth={active ? 2.2 : 1.75} />
              <span className={`text-[9px] tracking-tight ${active ? 'font-bold' : 'font-medium'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
