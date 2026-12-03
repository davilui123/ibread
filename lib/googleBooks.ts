export interface BookMetadataResult {
  title: string;
  author: string;
  description: string;
  pageCount: number;
  coverUrl: string;
}

function buildGoogleQuery(title?: string, author?: string): string {
  const cleanTitle = title?.trim();
  const cleanAuthor = author?.trim();
  if (cleanTitle && cleanAuthor) {
    return `intitle:${cleanTitle} inauthor:${cleanAuthor}`;
  }
  if (cleanTitle) return `intitle:${cleanTitle}`;
  if (cleanAuthor) return `inauthor:${cleanAuthor}`;
  return '';
}

async function searchFromGoogleBooks(
  title?: string,
  author?: string
): Promise<BookMetadataResult | null> {
  const q = buildGoogleQuery(title, author);
  if (!q) return null;

  try {
    const response = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=3`
    );
    if (!response.ok) return null;

    const data = await response.json();
    if (!data.items?.length) return null;

    // Prioriza resultado que tenha capa
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chosen = data.items.find((it: any) => it.volumeInfo?.imageLinks?.thumbnail) || data.items[0];
    const info = chosen.volumeInfo;

    return {
      title: info.title || title?.trim() || '',
      author: info.authors ? info.authors.join(', ') : author?.trim() || 'Autor desconhecido',
      description: info.description || '',
      pageCount: info.pageCount || 0,
      coverUrl:
        info.imageLinks?.thumbnail?.replace('http://', 'https://') ||
        info.imageLinks?.smallThumbnail?.replace('http://', 'https://') ||
        '',
    };
  } catch {
    return null;
  }
}

async function searchFromOpenLibrary(
  title?: string,
  author?: string
): Promise<BookMetadataResult | null> {
  const cleanTitle = title?.trim();
  const cleanAuthor = author?.trim();
  if (!cleanTitle && !cleanAuthor) return null;

  try {
    const params = new URLSearchParams({ limit: '5' });
    if (cleanTitle) params.set('title', cleanTitle);
    if (cleanAuthor) params.set('author', cleanAuthor);

    const response = await fetch(`https://openlibrary.org/search.json?${params.toString()}`);
    if (!response.ok) return null;

    const data = await response.json();
    if (!data.docs?.length) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chosen = data.docs.find((doc: any) => doc.cover_i) || data.docs[0];
    const coverUrl = chosen.cover_i
      ? `https://covers.openlibrary.org/b/id/${chosen.cover_i}-L.jpg`
      : '';

    return {
      title: chosen.title || cleanTitle || '',
      author: Array.isArray(chosen.author_name)
        ? chosen.author_name.slice(0, 2).join(', ')
        : cleanAuthor || 'Autor desconhecido',
      description: '',
      pageCount: chosen.number_of_pages_median || 0,
      coverUrl,
    };
  } catch {
    return null;
  }
}

export const searchBookMetadata = async ({
  title,
  author,
}: {
  title?: string;
  author?: string;
}): Promise<BookMetadataResult | null> => {
  const fromGoogle = await searchFromGoogleBooks(title, author);
  if (fromGoogle && (fromGoogle.coverUrl || fromGoogle.title)) {
    // Se Google retornou sem capa, tenta completar a capa via Open Library
    if (!fromGoogle.coverUrl) {
      const fromOl = await searchFromOpenLibrary(fromGoogle.title || title, fromGoogle.author || author);
      if (fromOl?.coverUrl) {
        return { ...fromGoogle, coverUrl: fromOl.coverUrl };
      }
    }
    return fromGoogle;
  }

  return searchFromOpenLibrary(title, author);
};

export const searchBookByTitle = async (title: string) => {
  return searchBookMetadata({ title });
};
