import { NextResponse } from 'next/server';
import {
  classifyNewsCategory,
  decodeHtmlEntities,
  estimateReadMinutes,
  stripHtmlTags,
  type NewsArticle,
  type NewsArticleBlock,
  type NewsCategoryId,
} from '@/lib/news';

export const revalidate = 600; // 10 minutos de cache no servidor

interface FeedSpec {
  url: string;
  source: 'BBC News Brasil' | 'Agência Brasil';
  defaultCategory: NewsCategoryId;
  classifyFromText?: boolean;
  maxItems: number;
}

const FEEDS: FeedSpec[] = [
  {
    url: 'https://feeds.bbci.co.uk/portuguese/rss.xml',
    source: 'BBC News Brasil',
    defaultCategory: 'ciencia',
    classifyFromText: true,
    maxItems: 24,
  },
  {
    url: 'https://agenciabrasil.ebc.com.br/rss/politica/feed.xml',
    source: 'Agência Brasil',
    defaultCategory: 'politica',
    maxItems: 10,
  },
  {
    url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml',
    source: 'Agência Brasil',
    defaultCategory: 'economia',
    maxItems: 10,
  },
  {
    url: 'https://agenciabrasil.ebc.com.br/rss/cultura/feed.xml',
    source: 'Agência Brasil',
    defaultCategory: 'arte',
    maxItems: 10,
  },
  {
    url: 'https://agenciabrasil.ebc.com.br/rss/meio-ambiente/feed.xml',
    source: 'Agência Brasil',
    defaultCategory: 'ciencia',
    maxItems: 8,
  },
  {
    url: 'https://agenciabrasil.ebc.com.br/rss/educacao/feed.xml',
    source: 'Agência Brasil',
    defaultCategory: 'ciencia',
    classifyFromText: true,
    maxItems: 6,
  },
  {
    url: 'https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml',
    source: 'Agência Brasil',
    defaultCategory: 'viagens',
    classifyFromText: true,
    maxItems: 10,
  },
];

function extractTagValue(xml: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = xml.match(re);
  if (!match) return '';
  const inner = match[1].trim();
  const cdata = inner.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return (cdata ? cdata[1] : inner).trim();
}

function extractImageUrl(itemXml: string): string | null {
  // Agência Brasil: <imagem-destaque>URL</imagem-destaque>
  const abImg = extractTagValue(itemXml, 'imagem-destaque');
  if (abImg && abImg.startsWith('http')) {
    return decodeHtmlEntities(abImg);
  }

  // BBC / padrão MRSS: <media:thumbnail url="..." /> ou <media:content url="..." />
  const mediaMatch = itemXml.match(/<media:(?:thumbnail|content)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch?.[1]) {
    let url = decodeHtmlEntities(mediaMatch[1]);
    // Melhora nitidez das miniaturas da BBC (240px -> 976px)
    if (url.includes('ichef.bbci.co.uk/ace/standard/240/')) {
      url = url.replace('/ace/standard/240/', '/ace/standard/976/');
    } else if (url.includes('ichef.bbci.co.uk/news/240/')) {
      url = url.replace('/news/240/', '/news/976/');
    }
    return url;
  }

  // Fallback: enclosure
  const encMatch = itemXml.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
  if (encMatch?.[1] && encMatch[1].startsWith('http')) {
    return decodeHtmlEntities(encMatch[1]);
  }

  return null;
}

const NOISE_PHRASES = [
  'siga o canal da agencia brasil',
  'siga o canal da agência brasil',
  'baixe o aplicativo',
  'notícias relacionadas',
  'noticias relacionadas',
  'leia também',
  'leia tambem',
  'receba as notícias',
  'compartilhe esta',
  'assista também',
];

function parseHtmlToBlocks(rawHtml: string): NewsArticleBlock[] {
  const decoded = decodeHtmlEntities(rawHtml);
  const blocks: NewsArticleBlock[] = [];

  // Captura parágrafos e subtítulos
  const regex = /<(h2|h3|p)[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(decoded)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];
    if (inner.includes('logo-agenciabrasil')) continue;
    const clean = stripHtmlTags(inner);
    if (clean.length < 25) continue;

    const lower = clean.toLowerCase();
    if (NOISE_PHRASES.some((p) => lower.includes(p))) continue;

    blocks.push({
      type: tag === 'h2' || tag === 'h3' ? 'h2' : 'p',
      text: clean,
    });
  }

  return blocks;
}

function makeStableId(url: string): string {
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    hash = (hash * 31 + url.charCodeAt(i)) | 0;
  }
  return `n_${Math.abs(hash).toString(36)}`;
}

async function fetchFeed(spec: FeedSpec): Promise<NewsArticle[]> {
  try {
    const res = await fetch(spec.url, {
      headers: { 'User-Agent': 'IBRead-Editorial/1.0' },
      next: { revalidate: 600 },
    });
    if (!res.ok) return [];
    const xml = await res.text();

    const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
    const results: NewsArticle[] = [];

    for (const itemXml of items.slice(0, spec.maxItems)) {
      const title = stripHtmlTags(extractTagValue(itemXml, 'title'));
      const rawLink = decodeHtmlEntities(extractTagValue(itemXml, 'link'));
      const cleanLink = rawLink.split('?')[0];
      if (!title || !cleanLink.startsWith('http')) continue;

      const rawDesc = extractTagValue(itemXml, 'description');
      const pubRaw = extractTagValue(itemXml, 'pubDate');
      const pubDate = pubRaw ? new Date(pubRaw) : new Date();
      const publishedAt = Number.isNaN(pubDate.getTime())
        ? new Date().toISOString()
        : pubDate.toISOString();

      let summary = '';
      let inlineBlocks: NewsArticleBlock[] | undefined;

      if (spec.source === 'Agência Brasil') {
        const blocks = parseHtmlToBlocks(rawDesc);
        if (blocks.length > 0) {
          inlineBlocks = blocks;
          summary = blocks[0].text;
        } else {
          summary = stripHtmlTags(rawDesc);
        }
      } else {
        summary = stripHtmlTags(rawDesc);
      }

      if (summary.length > 220) {
        summary = summary.slice(0, 217).trimEnd() + '…';
      }

      const category = spec.classifyFromText
        ? classifyNewsCategory(title, summary, spec.defaultCategory)
        : spec.defaultCategory;

      const fullTextForTime = inlineBlocks
        ? inlineBlocks.map((b) => b.text).join(' ')
        : `${title} ${summary}`;

      results.push({
        id: makeStableId(cleanLink),
        title,
        summary: summary || 'Toque para ler a matéria completa no modo editorial.',
        url: cleanLink,
        source: spec.source,
        category,
        imageUrl: extractImageUrl(itemXml),
        publishedAt,
        readMinutes: inlineBlocks ? estimateReadMinutes(fullTextForTime) : 4,
        ...(inlineBlocks && inlineBlocks.length >= 2 ? { inlineBlocks } : {}),
      });
    }

    return results;
  } catch {
    return [];
  }
}

export async function GET() {
  const batches = await Promise.all(FEEDS.map(fetchFeed));
  const merged = batches.flat();

  // Deduplicação por URL e título normalizado
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: NewsArticle[] = [];

  for (const item of merged) {
    const titleKey = item.title.toLowerCase().replace(/[^a-z0-9]/gi, '').slice(0, 48);
    if (seenUrls.has(item.url) || seenTitles.has(titleKey)) continue;
    seenUrls.add(item.url);
    seenTitles.add(titleKey);
    unique.push(item);
  }

  unique.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return NextResponse.json(
    {
      articles: unique.slice(0, 60),
      updatedAt: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200',
      },
    }
  );
}
