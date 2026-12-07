export type NewsCategoryId =
  | 'politica'
  | 'economia'
  | 'ciencia'
  | 'viagens'
  | 'arte';

export interface NewsArticleBlock {
  type: 'p' | 'h2';
  text: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: 'BBC News Brasil' | 'Agência Brasil';
  category: NewsCategoryId;
  imageUrl: string | null;
  publishedAt: string;
  readMinutes: number;
  /** Agência Brasil já traz o corpo completo no RSS; BBC busca sob demanda em /api/news/article */
  inlineBlocks?: NewsArticleBlock[];
}

export const NEWS_CATEGORIES: { id: 'all' | NewsCategoryId; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'politica', label: 'Política' },
  { id: 'economia', label: 'Economia' },
  { id: 'ciencia', label: 'Ciência' },
  { id: 'viagens', label: 'Viagens' },
  { id: 'arte', label: 'Arte' },
];

export const NEWS_CATEGORY_LABELS: Record<NewsCategoryId, string> = {
  politica: 'Política',
  economia: 'Economia',
  ciencia: 'Ciência & Descobertas',
  viagens: 'Viagens & Mundo',
  arte: 'Arte & Cultura',
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  aacute: 'á',
  agrave: 'à',
  atilde: 'ã',
  acirc: 'â',
  eacute: 'é',
  ecirc: 'ê',
  iacute: 'í',
  oacute: 'ó',
  otilde: 'õ',
  ocirc: 'ô',
  uacute: 'ú',
  ccedil: 'ç',
  Aacute: 'Á',
  Agrave: 'À',
  Atilde: 'Ã',
  Acirc: 'Â',
  Eacute: 'É',
  Ecirc: 'Ê',
  Iacute: 'Í',
  Oacute: 'Ó',
  Otilde: 'Õ',
  Ocirc: 'Ô',
  Uacute: 'Ú',
  Ccedil: 'Ç',
  ordm: 'º',
  ordf: 'ª',
};

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_ENTITIES[name] ?? full);
}

export function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyNewsCategory(
  title: string,
  summary: string,
  fallback: NewsCategoryId = 'politica'
): NewsCategoryId {
  const text = `${title} ${summary}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const scores: Record<NewsCategoryId, number> = {
    politica: 0,
    economia: 0,
    ciencia: 0,
    viagens: 0,
    arte: 0,
  };

  const rules: Record<NewsCategoryId, string[]> = {
    ciencia: [
      'ciencia',
      'cientista',
      'descobert',
      'estudo',
      'pesquisa',
      'espaco',
      'nasa',
      'planeta',
      'estrela',
      'universo',
      'arqueolog',
      'fossil',
      'dinossauro',
      'cerebro',
      'dna',
      'genetica',
      'medicina',
      'vacina',
      'clima',
      'amazonia',
      'especie',
      'oceano',
      'vulcao',
      'inteligencia artificial',
      'astronomia',
      'biologia',
      'fisica',
      'el nino',
      'floresta',
      'animal',
    ],
    viagens: [
      'viagem',
      'viajar',
      'turismo',
      'turista',
      'destino',
      'aeroporto',
      'passaporte',
      'visto',
      'voo',
      'hotel',
      'praia',
      'ilha',
      'montanha',
      'expedicao',
      'patrimonio',
      'cidade mais',
      'roteiro',
      'trem',
      'cruzeiro',
      'europa',
      'japao',
      'italia',
      'portugal',
      'ferias',
    ],
    arte: [
      'arte',
      'cultura',
      'livro',
      'literatura',
      'escritor',
      'autor',
      'romance',
      'poesia',
      'cinema',
      'filme',
      'oscar',
      'musica',
      'album',
      'show',
      'teatro',
      'museu',
      'exposicao',
      'pintura',
      'escultura',
      'arquitetura',
      'fotografia',
      'serie',
      'festival',
      'orquestra',
      'bienal',
      'artista',
    ],
    economia: [
      'economia',
      'inflacao',
      'juros',
      'selic',
      'banco central',
      'dolar',
      'bolsa',
      'pib',
      'imposto',
      'salario',
      'emprego',
      'desemprego',
      'mercado',
      'empresa',
      'credito',
      'tarifa',
      'petroleo',
      'comercio',
      'exportacao',
      'orcamento',
      'fiscal',
      'inss',
      'aposentadoria',
      'preco',
      'pix',
    ],
    politica: [
      'politica',
      'governo',
      'presidente',
      'lula',
      'congresso',
      'senado',
      'camara',
      'stf',
      'supremo',
      'ministro',
      'eleicao',
      'eleicoes',
      'partido',
      'prefeito',
      'governador',
      'deputado',
      'senador',
      'parlamento',
      'premie',
      'diplomacia',
      'onu',
      'guerra',
      'trump',
      'lei',
      'projeto de lei',
    ],
  };

  for (const [cat, keywords] of Object.entries(rules) as [NewsCategoryId, string[]][]) {
    for (const kw of keywords) {
      if (text.includes(kw)) scores[cat] += 1;
    }
  }

  let best: NewsCategoryId = fallback;
  let maxScore = 0;
  for (const cat of ['ciencia', 'viagens', 'arte', 'economia', 'politica'] as NewsCategoryId[]) {
    if (scores[cat] > maxScore) {
      maxScore = scores[cat];
      best = cat;
    }
  }

  return best;
}

export function estimateReadMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.min(18, Math.round(words / 200)));
}

export function formatRelativeTimePt(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Agora';
  const diffMins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (diffMins < 1) return 'Agora';
  if (diffMins < 60) return `há ${diffMins} min`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'ontem';
  if (diffDays < 7) return `há ${diffDays} dias`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}
