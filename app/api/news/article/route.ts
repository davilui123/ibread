import { NextResponse } from 'next/server';
import {
  decodeHtmlEntities,
  estimateReadMinutes,
  stripHtmlTags,
  type NewsArticleBlock,
} from '@/lib/news';

const ALLOWED_ARTICLE_HOSTS = new Set([
  'www.bbc.com',
  'bbc.com',
  'agenciabrasil.ebc.com.br',
]);

const SKIP_EXACT_OR_SUBSTRING = [
  'leia também',
  'leia tambem',
  'siga o canal',
  'assista também',
  'assista tambem',
  'baixe o aplicativo',
  'receba as notícias',
  'end of podcast',
  'crédito,',
  'credito,',
  'getty images',
  'reuters',
  'bbc news brasil',
  'este conteúdo foi publicado',
  'copyright',
  'todos os direitos reservados',
  'compartilhe',
  'whatsapp',
  'telegram',
];

function extractMetaContent(html: string, key: string): string | null {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
    'i'
  );
  const m = html.match(re1) || html.match(re2);
  return m?.[1] ? decodeHtmlEntities(m[1]).trim() : null;
}

function extractMainArticleHtml(html: string): string {
  // Remove scripts, styles, nav, header, footer, aside, figure captions
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '')
    .replace(/<figcaption[\s\S]*?<\/figcaption>/gi, '');

  const articleMatch = cleaned.match(/<article\b[\s\S]*?<\/article>/i);
  if (articleMatch?.[0]) return articleMatch[0];

  const mainMatch = cleaned.match(/<main\b[\s\S]*?<\/main>/i);
  if (mainMatch?.[0]) return mainMatch[0];

  return cleaned;
}

function extractBlocks(articleHtml: string): NewsArticleBlock[] {
  const blocks: NewsArticleBlock[] = [];
  const seen = new Set<string>();

  const tagRegex = /<(h2|p)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(articleHtml)) !== null) {
    const tag = match[1].toLowerCase();
    const text = stripHtmlTags(match[2]);
    if (!text) continue;
    if (tag === 'p' && text.length < 32) continue;
    if (tag === 'h2' && (text.length < 6 || text.length > 140)) continue;

    const lower = text.toLowerCase();
    if (SKIP_EXACT_OR_SUBSTRING.some((s) => lower.includes(s))) continue;
    if (lower.startsWith('foto:') || lower.startsWith('imagem:') || lower.startsWith('legenda')) {
      continue;
    }

    const key = lower.slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);

    blocks.push({
      type: tag === 'h2' ? 'h2' : 'p',
      text,
    });
  }

  return blocks;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawUrl = searchParams.get('url');

  if (!rawUrl) {
    return NextResponse.json({ error: 'Parâmetro url obrigatório.' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'URL inválida.' }, { status: 400 });
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_ARTICLE_HOSTS.has(parsed.hostname)) {
    return NextResponse.json({ error: 'Fonte não permitida.' }, { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; IBRead-Editorial/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      next: { revalidate: 1800 },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: 'Não foi possível carregar a matéria.' },
        { status: upstream.status }
      );
    }

    const html = await upstream.text();
    const imageUrl = extractMetaContent(html, 'og:image');
    const subtitle = extractMetaContent(html, 'description');
    const mainHtml = extractMainArticleHtml(html);
    const blocks = extractBlocks(mainHtml);
    const fullText = blocks.map((b) => b.text).join(' ');

    return NextResponse.json(
      {
        imageUrl,
        subtitle,
        blocks,
        readMinutes: estimateReadMinutes(fullText),
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
        },
      }
    );
  } catch {
    return NextResponse.json({ error: 'Erro ao extrair matéria.' }, { status: 500 });
  }
}
