import type { SupabaseClient } from '@supabase/supabase-js';
import {
  awardReadingXp,
  recordDailyStreak,
  type UserStats,
} from '@/lib/gamification';
import type { Book } from '@/lib/types';

const DB_NAME = 'ibread-offline-db';
const DB_VERSION = 1;
const STORE_BOOKS = 'books';
const STORE_CACHE = 'cache';
const STORE_QUEUE = 'sync_queue';

export interface OfflineBookRecord {
  id: string;
  book: Book;
  fileBuffer: ArrayBuffer;
  mimeType: string;
  coverDataUrl?: string | null;
  savedAt: number;
}

export type OfflineQueueItem =
  | {
      id?: number;
      type: 'progress';
      userId: string;
      bookId: string;
      current_page: number;
      total_pages?: number;
      last_cfi?: string | null;
      updated_at: string;
    }
  | {
      id?: number;
      type: 'xp';
      userId: string;
      amount: number;
    }
  | {
      id?: number;
      type: 'streak';
      userId: string;
    }
  | {
      id?: number;
      type: 'bookmark_add';
      userId: string;
      bookId: string;
      cfi: string | null;
      page_number: number;
      chapter_title: string | null;
    };

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB indisponível'));
      return;
    }

    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export async function downloadBookOffline(
  supabase: SupabaseClient,
  book: Book
): Promise<OfflineBookRecord> {
  if (!book.pdf_url) {
    throw new Error('Livro físico não possui arquivo digital para download offline.');
  }
  const { data: { publicUrl } } = supabase.storage.from('pdfs').getPublicUrl(book.pdf_url);
  const fileRes = await fetch(publicUrl);
  if (!fileRes.ok) {
    throw new Error('Falha ao baixar o arquivo do livro.');
  }
  const fileBuffer = await fileRes.arrayBuffer();
  const mimeType = fileRes.headers.get('content-type') || 'application/octet-stream';

  let coverDataUrl: string | null = null;
  if (book.cover_url) {
    try {
      const coverFetchUrl = book.cover_url.startsWith('https://')
        ? `/api/image-proxy?url=${encodeURIComponent(book.cover_url)}`
        : book.cover_url;
      const coverRes = await fetch(coverFetchUrl);
      if (coverRes.ok) {
        const coverBlob = await coverRes.blob();
        coverDataUrl = await blobToDataUrl(coverBlob);
      }
    } catch {
      // capa opcional no modo offline
    }
  }

  const record: OfflineBookRecord = {
    id: book.id,
    book: { ...book, cover_url: coverDataUrl || book.cover_url },
    fileBuffer,
    mimeType,
    coverDataUrl,
    savedAt: Date.now(),
  };

  const db = await openOfflineDb();
  const tx = db.transaction(STORE_BOOKS, 'readwrite');
  await txPromise(tx.objectStore(STORE_BOOKS).put(record));

  // Pre-cacheia a rota do leitor no CacheStorage para abrir sem internet
  if ('caches' in window) {
    try {
      const cache = await window.caches.open('ibread-pages-v1');
      await cache.add(`/reader/${book.id}`);
    } catch {
      // ignora se navegador bloquear cache da rota
    }
  }

  return record;
}

export async function removeOfflineBook(bookId: string): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(STORE_BOOKS, 'readwrite');
  await txPromise(tx.objectStore(STORE_BOOKS).delete(bookId));
}

export async function getOfflineBook(bookId: string): Promise<OfflineBookRecord | null> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const result = await txPromise(tx.objectStore(STORE_BOOKS).get(bookId));
    return (result as OfflineBookRecord) || null;
  } catch {
    return null;
  }
}

export async function listOfflineBookIds(): Promise<string[]> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const keys = await txPromise(tx.objectStore(STORE_BOOKS).getAllKeys());
    return keys.map(String);
  } catch {
    return [];
  }
}

export async function listOfflineBooks(): Promise<Book[]> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const records = (await txPromise(
      tx.objectStore(STORE_BOOKS).getAll()
    )) as OfflineBookRecord[];
    return records
      .sort((a, b) => b.savedAt - a.savedAt)
      .map((r) => r.book);
  } catch {
    return [];
  }
}

// ─── Snapshot da Estante e Stats para carregamento offline ────────────────────

export async function saveUserSnapshot(
  userId: string,
  snapshot: {
    books: Book[];
    stats: UserStats | null;
    unlockedBadgeIds: string[];
  }
): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_CACHE, 'readwrite');
    await txPromise(
      tx.objectStore(STORE_CACHE).put({
        key: `snapshot_${userId}`,
        value: snapshot,
      })
    );
  } catch {
    // silencioso
  }
}

export async function getUserSnapshot(userId: string): Promise<{
  books: Book[];
  stats: UserStats | null;
  unlockedBadgeIds: string[];
} | null> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_CACHE, 'readonly');
    const entry = (await txPromise(
      tx.objectStore(STORE_CACHE).get(`snapshot_${userId}`)
    )) as { key: string; value: { books: Book[]; stats: UserStats | null; unlockedBadgeIds: string[] } } | undefined;
    return entry?.value ?? null;
  } catch {
    return null;
  }
}

// ─── Fila de Sincronização Offline ────────────────────────────────────────────

export async function enqueueOfflineAction(item: OfflineQueueItem): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    await txPromise(tx.objectStore(STORE_QUEUE).add(item));
  } catch {
    // silencioso
  }
}

export async function flushOfflineQueue(
  supabase: SupabaseClient,
  userId: string
): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;

  let items: OfflineQueueItem[] = [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    items = ((await txPromise(tx.objectStore(STORE_QUEUE).getAll())) as OfflineQueueItem[]) || [];
  } catch {
    return 0;
  }

  const userItems = items.filter((item) => item.userId === userId);
  if (userItems.length === 0) return 0;

  let synced = 0;

  for (const item of userItems) {
    try {
      if (item.type === 'progress') {
        const { error } = await supabase
          .from('books')
          .update({
            current_page: item.current_page,
            ...(item.total_pages ? { total_pages: item.total_pages } : {}),
            ...(item.last_cfi !== undefined ? { last_cfi: item.last_cfi } : {}),
            updated_at: item.updated_at,
          })
          .eq('id', item.bookId);
        if (error) continue;
      } else if (item.type === 'xp') {
        await awardReadingXp(supabase, userId, item.amount);
      } else if (item.type === 'streak') {
        await recordDailyStreak(supabase, userId);
      } else if (item.type === 'bookmark_add') {
        await supabase.from('book_bookmarks').insert({
          user_id: userId,
          book_id: item.bookId,
          cfi: item.cfi,
          page_number: item.page_number,
          chapter_title: item.chapter_title,
        });
      }

      if (item.id != null) {
        const db = await openOfflineDb();
        const delTx = db.transaction(STORE_QUEUE, 'readwrite');
        await txPromise(delTx.objectStore(STORE_QUEUE).delete(item.id));
        synced++;
      }
    } catch {
      // mantém na fila para a próxima tentativa
    }
  }

  return synced;
}
