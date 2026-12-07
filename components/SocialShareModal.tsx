"use client";

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import {
  BADGE_CATALOG,
  formatReadingDuration,
  getBookTelemetry,
  markSocialShareSignal,
  type Badge,
  type WrappedSummary,
} from '@/lib/gamification';
import {
  getBookProgressPercent,
  parseBookReview,
  type Book,
  type BookHighlight,
  type BookReviewData,
} from '@/lib/types';
import { motion, AnimatePresence } from 'framer-motion';
import { BadgeEmblem } from '@/components/LiteraryIcons';
import {
  X, Download, Share2, Star, Sparkles, Loader2
} from 'lucide-react';

export type SocialMomentId =
  | 'finish_recap'
  | 'started'
  | 'pages_milestone'
  | 'progress_pct'
  | 'halfway'
  | 'final_stretch'
  | 'finished'
  | 'star_review'
  | 'favorite_quote'
  | 'streak_habit'
  | 'night_session'
  | 'achievement'
  | 'wrapped';

type CardFormat = 'story' | 'feed';
type CardTheme = 'light' | 'sepia' | 'dark';

interface MomentOption {
  id: SocialMomentId;
  label: string;
  tag: string;
}

const MOMENTS: MomentOption[] = [
  { id: 'finish_recap', label: 'Resumo', tag: 'Pós-leitura' },
  { id: 'started', label: 'Comecei', tag: 'Nova jornada' },
  { id: 'pages_milestone', label: 'Já li X págs', tag: 'Marco de leitura' },
  { id: 'progress_pct', label: 'Estou em X%', tag: 'Em andamento' },
  { id: 'halfway', label: 'Metade (50%)', tag: 'Ponto de virada' },
  { id: 'final_stretch', label: 'Reta Final', tag: 'Quase lá' },
  { id: 'finished', label: 'Terminei!', tag: 'Concluído' },
  { id: 'star_review', label: 'Review', tag: 'Minha avaliação' },
  { id: 'favorite_quote', label: 'Trecho', tag: 'Citação favorita' },
  { id: 'streak_habit', label: 'Streak', tag: 'Consistência' },
  { id: 'night_session', label: 'Sessão Noite', tag: 'Leitura noturna' },
  { id: 'achievement', label: 'Conquista', tag: 'Emblema IBRead' },
  { id: 'wrapped', label: 'Wrapped', tag: 'Retrospectiva' },
];

const PALETTES: Record<
  CardTheme,
  {
    bg: string;
    card: string;
    border: string;
    ink: string;
    muted: string;
    accent: string;
    track: string;
  }
> = {
  light: {
    bg: '#F8F9F7',
    card: '#FFFFFF',
    border: '#E7E5E4',
    ink: '#1A1A1A',
    muted: '#78716C',
    accent: '#1A1A1A',
    track: '#EFECE8',
  },
  sepia: {
    bg: '#F4ECD8',
    card: '#FAF5E8',
    border: '#DDD0B4',
    ink: '#3D2B1F',
    muted: '#856D5A',
    accent: '#3D2B1F',
    track: '#E5D8BC',
  },
  dark: {
    bg: '#141414',
    card: '#1D1D1D',
    border: '#2E2E2E',
    ink: '#F5F5F4',
    muted: '#A8A29E',
    accent: '#F5F5F4',
    track: '#2E2E2E',
  },
};

interface SocialShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  book: Book | null;
  books?: Book[];
  streakCount?: number;
  initialMoment?: SocialMomentId;
  unlockedBadgeIds?: string[];
  initialBadge?: Badge | null;
  wrappedSummary?: WrappedSummary | null;
  userId?: string | null;
  reviewOverride?: BookReviewData | null;
  onShared?: () => void;
  inline?: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('...') && text.length > lines.join(' ').length) {
      lines[maxLines - 1] = last.slice(0, Math.max(0, last.length - 3)) + '...';
    }
  }
  return lines;
}

export default function SocialShareModal(props: SocialShareModalProps) {
  if (props.inline) {
    return (
      <SocialShareModalInner
        key={`${props.book?.id || 'none'}-${props.initialMoment || 'pages_milestone'}-${props.initialBadge?.id || 'nobadge'}-${props.wrappedSummary?.period || 'y'}`}
        {...props}
      />
    );
  }
  return (
    <AnimatePresence>
      {props.isOpen && (
        <SocialShareModalInner
          key={`${props.book?.id || 'none'}-${props.initialMoment || 'pages_milestone'}-${props.initialBadge?.id || 'nobadge'}-${props.wrappedSummary?.period || 'y'}`}
          {...props}
        />
      )}
    </AnimatePresence>
  );
}

function SocialShareModalInner({
  onClose,
  book,
  books = [],
  streakCount = 0,
  initialMoment = 'pages_milestone',
  unlockedBadgeIds = [],
  initialBadge = null,
  wrappedSummary = null,
  userId = null,
  reviewOverride = null,
  onShared,
  inline = false,
}: SocialShareModalProps) {
  const unlockedBadgesList = BADGE_CATALOG.filter((b) => unlockedBadgeIds.includes(b.id));
  const selectableBadges =
    unlockedBadgesList.length > 0
      ? unlockedBadgesList
      : BADGE_CATALOG.filter((b) => !b.secret);

  const initialReview = reviewOverride ?? (book ? parseBookReview(book.personal_notes) : {});

  const [selectedBookId, setSelectedBookId] = useState<string>(book?.id || books[0]?.id || '');
  const [selectedBadgeId, setSelectedBadgeId] = useState<string>(
    initialBadge?.id || selectableBadges[0]?.id || BADGE_CATALOG[0].id
  );
  const [moment, setMoment] = useState<SocialMomentId>(initialMoment);
  const [format, setFormat] = useState<CardFormat>('story');
  const [cardTheme, setCardTheme] = useState<CardTheme>('light');
  const [rating, setRating] = useState<number>(
    initialReview.rating && initialReview.rating > 0 ? initialReview.rating : 5
  );
  const [pagesReadInput, setPagesReadInput] = useState<string>(
    String((book?.current_page || 0) > 0 ? book?.current_page : 100)
  );
  const [favoriteCharInput, setFavoriteCharInput] = useState<string>(
    initialReview.favoriteCharacter || ''
  );
  const [customNote, setCustomNote] = useState<string>(initialReview.review || '');
  const [bookHighlights, setBookHighlights] = useState<BookHighlight[]>([]);
  const [loadedCover, setLoadedCover] = useState<{
    url: string;
    img: HTMLImageElement | null;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latestBlobRef = useRef<Blob | null>(null);
  const [downloadSaved, setDownloadSaved] = useState(false);

  const activeBook =
    (book && book.id === selectedBookId ? book : books.find((b) => b.id === selectedBookId)) ||
    book ||
    books[0] ||
    null;

  const activeBadge =
    BADGE_CATALOG.find((b) => b.id === selectedBadgeId) ||
    initialBadge ||
    selectableBadges[0] ||
    BADGE_CATALOG[0];

  const activeCoverUrl = activeBook?.cover_url || null;
  const coverImg =
    activeCoverUrl && loadedCover?.url === activeCoverUrl ? loadedCover.img : null;
  const loadingCover = Boolean(activeCoverUrl && loadedCover?.url !== activeCoverUrl);

  // Carrega destaques reais do livro selecionado para o template de citação
  useEffect(() => {
    if (!activeBook?.id) return;
    let active = true;
    supabase
      .from('book_highlights')
      .select('*')
      .eq('book_id', activeBook.id)
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data }) => {
        if (!active) return;
        const list = (data as BookHighlight[]) || [];
        setBookHighlights(list);
      });
    return () => {
      active = false;
    };
  }, [activeBook?.id]);

  // Carrega imagem da capa via proxy para permitir exportação PNG sem erro CORS
  useEffect(() => {
    if (!activeCoverUrl) return;
    let cancelled = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        setLoadedCover({ url: activeCoverUrl, img });
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setLoadedCover({ url: activeCoverUrl, img: null });
      }
    };

    const normalizedUrl = activeCoverUrl.startsWith('http://')
      ? `https://${activeCoverUrl.slice(7)}`
      : activeCoverUrl;

    img.src = normalizedUrl.startsWith('https://')
      ? `/api/image-proxy?url=${encodeURIComponent(normalizedUrl)}`
      : normalizedUrl;

    return () => {
      cancelled = true;
    };
  }, [activeCoverUrl]);

  // Desenha o card no <canvas> em alta resolução (1080x1920 ou 1080x1350)
  useEffect(() => {
    if (!canvasRef.current) return;
    if (!activeBook && moment !== 'achievement' && moment !== 'wrapped') return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    latestBlobRef.current = null;
    const W = 1080;
    const H = format === 'story' ? 1920 : 1350;
    canvas.width = W;
    canvas.height = H;

    const effectiveTheme: CardTheme = moment === 'night_session' ? 'dark' : cardTheme;
    const pal = PALETTES[effectiveTheme];

    const renderCard = async () => {
      try {
        await document.fonts.ready;
      } catch {
        // segue com fallback
      }

      // Fundo
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      // Textura/círculos sutis editoriais
      ctx.save();
      ctx.globalAlpha = effectiveTheme === 'dark' ? 0.06 : 0.04;
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.arc(W * 0.88, H * 0.14, 240, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(W * 0.12, H * 0.86, 280, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const serifFont = getComputedStyle(document.documentElement)
        .getPropertyValue('--font-serif')
        .trim() || 'Georgia, serif';
      const sansFont = getComputedStyle(document.documentElement)
        .getPropertyValue('--font-geist-sans')
        .trim() || 'system-ui, sans-serif';

      // Cartão central
      const padX = 86;
      const cardX = padX;
      const cardW = W - padX * 2;
      const cardY = format === 'story' ? 190 : 95;
      const cardH = H - cardY * 2;

      ctx.save();
      ctx.shadowColor = effectiveTheme === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.07)';
      ctx.shadowBlur = 60;
      ctx.shadowOffsetY = 24;
      ctx.fillStyle = pal.card;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
      ctx.stroke();

      if (moment === 'wrapped') {
        const wData: WrappedSummary = wrappedSummary ?? {
          period: 'year',
          periodLabel: String(new Date().getFullYear()),
          finishedBooksCount: books.filter((b) => b.status === 'finalizado').length,
          pagesRead: books.reduce((sum, b) => sum + (b.current_page || 0), 0),
          totalMinutes: 0,
          activeDays: Math.max(1, streakCount),
          pagesPerHour: 0,
          bestDayPages: 0,
          highlightBookTitle: activeBook?.title ?? null,
          streakCount,
        };

        const badgeY = cardY + 78;
        const tag = `IBREAD WRAPPED · ${wData.periodLabel.toUpperCase()}`;
        ctx.font = `800 22px ${sansFont}`;
        const badgeW = ctx.measureText(tag).width + 64;
        const badgeX = W / 2 - badgeW / 2;
        ctx.fillStyle = pal.track;
        drawRoundedRect(ctx, badgeX, badgeY, badgeW, 54, 27);
        ctx.fill();
        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, W / 2, badgeY + 28);

        let cy = badgeY + (format === 'story' ? 140 : 108);
        ctx.fillStyle = pal.ink;
        ctx.font = `italic 66px ${serifFont}`;
        ctx.fillText('Minha Retrospectiva', W / 2, cy);
        cy += 58;
        ctx.fillStyle = pal.muted;
        ctx.font = `600 28px ${sansFont}`;
        ctx.fillText(`Leituras em ${wData.periodLabel}`, W / 2, cy);
        cy += format === 'story' ? 92 : 66;

        // Grade 2x2 de métricas principais
        const tileW = (cardW - 140) / 2;
        const tileH = format === 'story' ? 190 : 148;
        const gap = 24;
        const startX = W / 2 - tileW - gap / 2;
        const metrics = [
          { label: 'LIVROS CONCLUÍDOS', value: String(wData.finishedBooksCount) },
          { label: 'PÁGINAS LIDAS', value: String(wData.pagesRead) },
          { label: 'TEMPO LENDO', value: formatReadingDuration(wData.totalMinutes) },
          {
            label: wData.pagesPerHour > 0 ? 'VELOCIDADE' : 'DIAS ATIVOS',
            value:
              wData.pagesPerHour > 0
                ? `${wData.pagesPerHour} págs/h`
                : `${wData.activeDays} ${wData.activeDays === 1 ? 'dia' : 'dias'}`,
          },
        ];

        metrics.forEach((m, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const tx = startX + col * (tileW + gap);
          const ty = cy + row * (tileH + gap);

          ctx.fillStyle = pal.track;
          drawRoundedRect(ctx, tx, ty, tileW, tileH, 28);
          ctx.fill();

          ctx.fillStyle = pal.muted;
          ctx.font = `700 18px ${sansFont}`;
          ctx.fillText(m.label, tx + tileW / 2, ty + tileH * 0.34);

          ctx.fillStyle = pal.ink;
          ctx.font = `800 ${format === 'story' ? 52 : 42}px ${sansFont}`;
          ctx.fillText(m.value, tx + tileW / 2, ty + tileH * 0.67);
        });

        cy += (tileH + gap) * 2 + (format === 'story' ? 46 : 26);

        if (wData.highlightBookTitle) {
          ctx.fillStyle = pal.muted;
          ctx.font = `700 20px ${sansFont}`;
          ctx.fillText('OBRA DESTAQUE DO PERÍODO', W / 2, cy);
          cy += 44;
          ctx.fillStyle = pal.ink;
          ctx.font = `italic 38px ${serifFont}`;
          const hlLines = wrapText(ctx, `“${wData.highlightBookTitle}”`, cardW - 120, 2);
          for (const l of hlLines) {
            ctx.fillText(l, W / 2, cy);
            cy += 44;
          }
        }
      } else if (moment === 'achievement') {
        const badgeTag = activeBadge.seasonal
          ? 'CONQUISTA SAZONAL'
          : activeBadge.secret
          ? 'CONQUISTA SECRETA'
          : `MEDALHA · ${activeBadge.tier.toUpperCase()}`;

        const badgeY = cardY + 86;
        ctx.font = `800 22px ${sansFont}`;
        const badgeW = ctx.measureText(badgeTag).width + 64;
        const badgeX = W / 2 - badgeW / 2;
        ctx.fillStyle = pal.track;
        drawRoundedRect(ctx, badgeX, badgeY, badgeW, 54, 27);
        ctx.fill();
        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeTag, W / 2, badgeY + 28);

        // Selo geométrico editorial prateado/metálico (sem emojis)
        const medalR = format === 'story' ? 148 : 118;
        const medalCY = badgeY + (format === 'story' ? 290 : 222);
        const tierRingColor =
          activeBadge.tier === 'ouro'
            ? '#D97706'
            : activeBadge.tier === 'prata'
            ? '#94A3B8'
            : activeBadge.tier === 'secreta'
            ? '#64748B'
            : '#B45309';

        ctx.save();
        // Anel externo pontilhado sutil
        ctx.beginPath();
        ctx.arc(W / 2, medalCY, medalR + 22, 0, Math.PI * 2);
        ctx.strokeStyle = tierRingColor;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Disco metálico central
        const discGrad = ctx.createLinearGradient(
          W / 2 - medalR,
          medalCY - medalR,
          W / 2 + medalR,
          medalCY + medalR
        );
        if (activeBadge.tier === 'secreta') {
          discGrad.addColorStop(0, '#27272A');
          discGrad.addColorStop(1, '#09090B');
        } else if (activeBadge.tier === 'ouro') {
          discGrad.addColorStop(0, '#FEF9C3');
          discGrad.addColorStop(1, '#FDE68A');
        } else if (activeBadge.tier === 'bronze') {
          discGrad.addColorStop(0, '#FFF7ED');
          discGrad.addColorStop(1, '#FED7AA');
        } else {
          discGrad.addColorStop(0, '#F8FAFC');
          discGrad.addColorStop(1, '#CBD5E1');
        }
        ctx.beginPath();
        ctx.arc(W / 2, medalCY, medalR, 0, Math.PI * 2);
        ctx.fillStyle = discGrad;
        ctx.fill();
        ctx.strokeStyle = tierRingColor;
        ctx.lineWidth = 4;
        ctx.stroke();

        // Estrela-bússola editorial minimalista (ex-libris IBRead)
        const emblemInk = activeBadge.tier === 'secreta' ? '#E4E4E7' : '#1E293B';
        const rOut = medalR * 0.56;
        const rIn = medalR * 0.2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI) / 4 - Math.PI / 2;
          const r = i % 2 === 0 ? rOut : rIn;
          const px = W / 2 + Math.cos(angle) * r;
          const py = medalCY + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = emblemInk;
        ctx.lineWidth = 5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(W / 2, medalCY, medalR * 0.14, 0, Math.PI * 2);
        ctx.fillStyle = emblemInk;
        ctx.fill();
        ctx.restore();

        let cursorY = medalCY + medalR + (format === 'story' ? 110 : 80);
        ctx.fillStyle = pal.muted;
        ctx.font = `800 22px ${sansFont}`;
        ctx.fillText('CONQUISTA DESBLOQUEADA', W / 2, cursorY);
        cursorY += 68;

        ctx.fillStyle = pal.ink;
        ctx.font = `italic 64px ${serifFont}`;
        const titleLines = wrapText(ctx, activeBadge.label, cardW - 110, 2);
        for (const line of titleLines) {
          ctx.fillText(line, W / 2, cursorY);
          cursorY += 72;
        }
        cursorY += 12;

        ctx.fillStyle = pal.muted;
        ctx.font = `500 30px ${sansFont}`;
        const descLines = wrapText(ctx, activeBadge.description, cardW - 130, 2);
        for (const line of descLines) {
          ctx.fillText(line, W / 2, cursorY);
          cursorY += 42;
        }

        // XP Pill
        const xpLabel = `+${activeBadge.xpReward} XP CONQUISTADOS`;
        ctx.font = `800 22px ${sansFont}`;
        const xpW = ctx.measureText(xpLabel).width + 56;
        const xpX = W / 2 - xpW / 2;
        const xpY = cursorY + 28;
        ctx.fillStyle = pal.accent;
        drawRoundedRect(ctx, xpX, xpY, xpW, 52, 26);
        ctx.fill();
        ctx.fillStyle = pal.card;
        ctx.fillText(xpLabel, W / 2, xpY + 27);

        if (activeBook) {
          ctx.fillStyle = pal.muted;
          ctx.font = `600 22px ${sansFont}`;
          const bookHint = wrapText(ctx, `Na estante: ${activeBook.title}`, cardW - 140, 1)[0];
          if (bookHint) {
            ctx.fillText(bookHint, W / 2, xpY + 96);
          }
        }
      } else if (activeBook) {
        // Dados dinâmicos do momento
        const pct = getBookProgressPercent(activeBook);
        const parsedPages = Math.max(1, Number(pagesReadInput) || activeBook.current_page || 100);
        const remainingPages = Math.max(
          1,
          (activeBook.total_pages || parsedPages + 25) - (activeBook.current_page || parsedPages)
        );

        let badgeText = 'LENDO NO IBREAD';
        let headline = '';
        let subline = '';

        switch (moment) {
          case 'started':
            badgeText = 'NOVA LEITURA';
            headline = 'Comecei a ler hoje';
            subline = 'Primeiras páginas de uma nova jornada.';
            break;
          case 'pages_milestone':
            badgeText = 'MARCO DE LEITURA';
            headline = `Já li ${parsedPages} páginas`;
            subline = activeBook.total_pages > 0
              ? `De ${activeBook.total_pages} páginas no total (${pct}%).`
              : 'Seguindo firme na leitura.';
            break;
          case 'progress_pct':
            badgeText = 'EM PROGRESSO';
            headline = `Estou em ${pct || 35}%`;
            subline = `Página ${activeBook.current_page || 1} de ${activeBook.total_pages || '—'}`;
            break;
          case 'halfway':
            badgeText = 'PONTO DE VIRADA';
            headline = 'Metade do caminho';
            subline = '50% da obra concluída.';
            break;
          case 'final_stretch':
            badgeText = 'RETA FINAL';
            headline = `Faltam ${remainingPages} páginas`;
            subline = 'Impossível largar agora.';
            break;
          case 'finished':
            badgeText = 'LIVRO CONCLUÍDO';
            headline = 'Terminei esta leitura!';
            subline = activeBook.total_pages > 1
              ? `${activeBook.total_pages} páginas lidas.`
              : 'Mais uma obra na estante.';
            break;
          case 'star_review':
            badgeText = 'MINHA AVALIAÇÃO';
            headline = `${rating}.0 / 5.0`;
            subline = customNote.trim() || 'Leitura que vale cada página.';
            break;
          case 'favorite_quote':
            badgeText = 'TRECHO FAVORITO';
            headline = '“';
            subline =
              customNote.trim() ||
              bookHighlights[0]?.selected_text ||
              'Alguns livros ficam com a gente muito depois da última página.';
            break;
          case 'streak_habit':
            badgeText = 'HÁBITO DE LEITURA';
            headline = `${Math.max(1, streakCount)} ${Math.max(1, streakCount) === 1 ? 'dia seguido' : 'dias seguidos'}`;
            subline = 'Mantendo a chama acesa todos os dias.';
            break;
          case 'night_session':
            badgeText = 'SESSÃO DA NOITE';
            headline = 'Capítulo antes de dormir';
            subline = customNote.trim() || `${pct}% lido · modo noturno.`;
            break;
        }

        // Badge superior
        const badgeY = cardY + (moment === 'finish_recap' ? 58 : 72);
        const topTagText = moment === 'finish_recap' ? 'RESUMO DE LEITURA' : badgeText;
        ctx.font = `800 22px ${sansFont}`;
        const badgeW = ctx.measureText(topTagText).width + 56;
        const badgeX = W / 2 - badgeW / 2;
        ctx.fillStyle = pal.track;
        drawRoundedRect(ctx, badgeX, badgeY, badgeW, 52, 26);
        ctx.fill();
        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(topTagText, W / 2, badgeY + 27);

        // Capa do Livro
        const coverW =
          moment === 'finish_recap'
            ? format === 'story'
              ? 270
              : 210
            : format === 'story'
            ? 390
            : 300;
        const coverH = Math.round(coverW * 1.48);
        const coverX = W / 2 - coverW / 2;
        const coverY =
          badgeY + (moment === 'finish_recap' ? (format === 'story' ? 76 : 64) : format === 'story' ? 96 : 74);

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.22)';
        ctx.shadowBlur = 45;
        ctx.shadowOffsetY = 22;
        drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 24);
        ctx.fillStyle = pal.track;
        ctx.fill();
        ctx.restore();

        if (coverImg) {
          ctx.save();
          drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 24);
          ctx.clip();
          const scale = Math.max(coverW / coverImg.width, coverH / coverImg.height);
          const dw = coverImg.width * scale;
          const dh = coverImg.height * scale;
          ctx.drawImage(coverImg, coverX + (coverW - dw) / 2, coverY + (coverH - dh) / 2, dw, dh);
          ctx.restore();
        } else {
          ctx.fillStyle = pal.muted;
          ctx.font = `italic 36px ${serifFont}`;
          ctx.fillText('IBRead', W / 2, coverY + coverH / 2);
        }

        // Título & Autor
        let cursorY =
          coverY + coverH + (moment === 'finish_recap' ? (format === 'story' ? 48 : 36) : format === 'story' ? 68 : 48);
        ctx.fillStyle = pal.ink;
        ctx.font = `700 ${moment === 'finish_recap' ? 36 : 40}px ${sansFont}`;
        const titleLines = wrapText(ctx, activeBook.title, cardW - 110, 2);
        for (const line of titleLines) {
          ctx.fillText(line, W / 2, cursorY);
          cursorY += moment === 'finish_recap' ? 42 : 48;
        }

        ctx.fillStyle = pal.muted;
        ctx.font = `600 24px ${sansFont}`;
        ctx.fillText(activeBook.author || 'Autor desconhecido', W / 2, cursorY + 4);
        cursorY += moment === 'finish_recap' ? (format === 'story' ? 54 : 42) : format === 'story' ? 84 : 60;

        // Divisor sutil
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 70, cursorY);
        ctx.lineTo(W / 2 + 70, cursorY);
        ctx.stroke();
        cursorY += moment === 'finish_recap' ? (format === 'story' ? 50 : 38) : format === 'story' ? 76 : 54;

        // Bloco de Destaque do Momento
        if (moment === 'finish_recap') {
          const bookRev = reviewOverride ?? parseBookReview(activeBook.personal_notes);
          const effectiveUid = userId || activeBook.user_id || '';
          const tel = effectiveUid ? getBookTelemetry(effectiveUid, activeBook.id) : null;

          const startYmd =
            bookRev.startedAt ||
            tel?.firstReadDate ||
            (activeBook.created_at ? activeBook.created_at.slice(0, 10) : null);
          const endYmd =
            bookRev.finishedAt ||
            tel?.lastReadDate ||
            (activeBook.updated_at ? activeBook.updated_at.slice(0, 10) : null);

          let daysSpent = 1;
          if (startYmd && endYmd) {
            const s = new Date(`${startYmd}T12:00:00`);
            const e = new Date(`${endYmd}T12:00:00`);
            if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
              daysSpent = Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
            }
          }

          const totalBookPages = activeBook.total_pages > 1 ? activeBook.total_pages : 0;
          const pace = totalBookPages > 0 ? Math.max(1, Math.round(totalBookPages / daysSpent)) : 0;

          // Estrelas
          const starGap = 48;
          const startX = W / 2 - (4 * starGap) / 2;
          ctx.font = `40px ${sansFont}`;
          for (let i = 1; i <= 5; i++) {
            ctx.fillStyle = i <= rating ? '#F59E0B' : pal.track;
            ctx.fillText('★', startX + (i - 1) * starGap, cursorY);
          }
          cursorY += format === 'story' ? 56 : 46;

          // Pílulas de Tempo & Ritmo
          const pillW = (cardW - 140) / 2;
          const pillH = 88;
          const leftPillX = W / 2 - pillW - 12;
          const rightPillX = W / 2 + 12;

          ctx.fillStyle = pal.track;
          drawRoundedRect(ctx, leftPillX, cursorY, pillW, pillH, 22);
          ctx.fill();
          drawRoundedRect(ctx, rightPillX, cursorY, pillW, pillH, 22);
          ctx.fill();

          ctx.textAlign = 'center';
          ctx.fillStyle = pal.muted;
          ctx.font = `700 18px ${sansFont}`;
          ctx.fillText('TEMPO DE LEITURA', leftPillX + pillW / 2, cursorY + 28);
          ctx.fillText(pace > 0 ? 'RITMO DIÁRIO' : 'STATUS', rightPillX + pillW / 2, cursorY + 28);

          ctx.fillStyle = pal.ink;
          ctx.font = `800 30px ${sansFont}`;
          ctx.fillText(
            daysSpent === 1 ? '1 dia' : `${daysSpent} dias`,
            leftPillX + pillW / 2,
            cursorY + 60
          );
          ctx.fillText(
            pace > 0 ? `${pace} págs/dia` : 'Finalizado',
            rightPillX + pillW / 2,
            cursorY + 60
          );
          cursorY += pillH + (format === 'story' ? 48 : 34);

          const favChar = favoriteCharInput.trim() || bookRev.favoriteCharacter?.trim() || '';
          if (favChar) {
            ctx.fillStyle = pal.muted;
            ctx.font = `700 22px ${sansFont}`;
            const charLine = wrapText(ctx, `Personagem favorito: ${favChar}`, cardW - 120, 1)[0];
            if (charLine) {
              ctx.fillText(charLine, W / 2, cursorY);
              cursorY += 44;
            }
          }

          const reviewSnippet =
            customNote.trim() ||
            bookRev.review?.trim() ||
            bookRev.favoriteQuote?.trim() ||
            'Mais uma história inesquecível concluída.';
          ctx.fillStyle = pal.ink;
          ctx.font = `italic 30px ${serifFont}`;
          const recLines = wrapText(ctx, `“${reviewSnippet}”`, cardW - 130, format === 'story' ? 3 : 2);
          for (const l of recLines) {
            ctx.fillText(l, W / 2, cursorY);
            cursorY += 38;
          }
        } else if (moment === 'star_review') {
          const starGap = 54;
          const startX = W / 2 - (4 * starGap) / 2;
          ctx.font = `44px ${sansFont}`;
          for (let i = 1; i <= 5; i++) {
            ctx.fillStyle = i <= rating ? '#F59E0B' : pal.track;
            ctx.fillText('★', startX + (i - 1) * starGap, cursorY);
          }
          cursorY += 56;
          ctx.fillStyle = pal.ink;
          ctx.font = `italic 34px ${serifFont}`;
          const reviewLines = wrapText(ctx, `“${subline}”`, cardW - 130, 3);
          for (const l of reviewLines) {
            ctx.fillText(l, W / 2, cursorY);
            cursorY += 44;
          }
        } else if (moment === 'favorite_quote') {
          ctx.fillStyle = pal.ink;
          ctx.font = `italic 38px ${serifFont}`;
          const quoteLines = wrapText(ctx, `“${subline}”`, cardW - 130, 5);
          for (const l of quoteLines) {
            ctx.fillText(l, W / 2, cursorY);
            cursorY += 48;
          }
        } else {
          ctx.fillStyle = pal.ink;
          ctx.font = `italic 64px ${serifFont}`;
          ctx.fillText(headline, W / 2, cursorY);
          cursorY += 56;

          ctx.fillStyle = pal.muted;
          ctx.font = `500 28px ${sansFont}`;
          const subLines = wrapText(ctx, subline, cardW - 120, 2);
          for (const l of subLines) {
            ctx.fillText(l, W / 2, cursorY);
            cursorY += 36;
          }

          // Barra visual de progresso nos modos de andamento
          if (['progress_pct', 'halfway', 'final_stretch', 'pages_milestone', 'night_session'].includes(moment)) {
            const barW = cardW - 180;
            const barX = W / 2 - barW / 2;
            const barY = cursorY + 24;
            const barPct = moment === 'halfway' ? 50 : Math.max(4, pct);

            ctx.fillStyle = pal.track;
            drawRoundedRect(ctx, barX, barY, barW, 14, 7);
            ctx.fill();

            ctx.fillStyle = pal.accent;
            drawRoundedRect(ctx, barX, barY, Math.max(20, (barW * barPct) / 100), 14, 7);
            ctx.fill();
          }
        }
      }

      // Rodapé com Marca IBRead
      const footerY = cardY + cardH - 68;
      ctx.fillStyle = pal.ink;
      ctx.font = `italic 44px ${serifFont}`;
      const ibWidth = ctx.measureText('IB').width;
      ctx.font = `300 40px ${sansFont}`;
      const readWidth = ctx.measureText('Read').width;
      const logoStart = W / 2 - (ibWidth + readWidth) / 2;

      ctx.textAlign = 'left';
      ctx.font = `italic 44px ${serifFont}`;
      ctx.fillText('IB', logoStart, footerY);
      ctx.fillStyle = pal.muted;
      ctx.font = `300 40px ${sansFont}`;
      ctx.fillText('Read', logoStart + ibWidth, footerY);

      ctx.textAlign = 'center';
      ctx.font = `700 18px ${sansFont}`;
      ctx.fillStyle = pal.muted;
      ctx.fillText('SUA ESTANTE DIGITAL', W / 2, footerY + 34);

      try {
        canvas.toBlob((blob) => {
          latestBlobRef.current = blob;
        }, 'image/png');
      } catch {
        latestBlobRef.current = null;
      }
    };

    renderCard();
  }, [
    activeBook,
    activeBadge,
    moment,
    format,
    cardTheme,
    rating,
    pagesReadInput,
    favoriteCharInput,
    customNote,
    bookHighlights,
    coverImg,
    streakCount,
    userId,
    reviewOverride,
    wrappedSummary,
    books,
  ]);

  const getCanvasPngBlob = async (): Promise<Blob | null> => {
    if (latestBlobRef.current) return latestBlobRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return null;

    return new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });
  };

  const notifySharedSignal = () => {
    const uid = userId || activeBook?.user_id || '';
    if (uid) markSocialShareSignal(uid);
    onShared?.();
  };

  const triggerBlobDownload = (blob: Blob, fileName: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    setDownloadSaved(true);
    setTimeout(() => setDownloadSaved(false), 2000);
    notifySharedSignal();
  };

  const buildShareFileName = () => {
    const slug =
      moment === 'achievement'
        ? activeBadge.id
        : moment === 'wrapped'
        ? `wrapped_${(wrappedSummary?.periodLabel || 'ibread').replace(/[^a-z0-9]/gi, '_').toLowerCase()}`
        : (activeBook?.title || 'livro').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    return `ibread_${slug}_${moment}.png`;
  };

  const handleDownload = async () => {
    if (!canvasRef.current || (!activeBook && moment !== 'achievement' && moment !== 'wrapped')) return;
    const fileName = buildShareFileName();

    const blob = await getCanvasPngBlob();
    if (blob) {
      triggerBlobDownload(blob, fileName);
      return;
    }

    try {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadSaved(true);
      setTimeout(() => setDownloadSaved(false), 2000);
      notifySharedSignal();
    } catch {
      alert('Não foi possível exportar esta imagem.');
    }
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current || (!activeBook && moment !== 'achievement' && moment !== 'wrapped')) return;
    const fileName = buildShareFileName();
    const shareTitle =
      moment === 'achievement'
        ? `Conquista IBRead: ${activeBadge.label}`
        : moment === 'wrapped'
        ? `IBRead Wrapped ${wrappedSummary?.periodLabel || ''}`
        : activeBook?.title || 'IBRead';
    const shareText =
      moment === 'achievement'
        ? `Desbloqueei ${activeBadge.label} no IBRead!`
        : moment === 'wrapped'
        ? `Minha retrospectiva de leitura no IBRead (${wrappedSummary?.periodLabel || ''})!`
        : `Lendo ${activeBook?.title || ''} no IBRead`;

    const cachedBlob = latestBlobRef.current;
    if (cachedBlob) {
      const file = new File([cachedBlob], fileName, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [file],
          });
          notifySharedSignal();
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return;
        }
      }
      triggerBlobDownload(cachedBlob, fileName);
      return;
    }

    await handleDownload();
  };

  const studioCard = (
    <div
      onClick={(e) => e.stopPropagation()}
      className={
        inline
          ? 'bg-white rounded-3xl shadow-[0_14px_35px_rgba(0,0,0,0.04)] border border-stone-100 w-full p-5 text-[#1A1A1A]'
          : 'bg-white rounded-3xl shadow-2xl border border-stone-100 w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 text-[#1A1A1A]'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-amber-500" />
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-stone-400">
              Estúdio Social
            </p>
            <h2 className="text-base font-bold leading-tight">Criar Post do IBRead</h2>
          </div>
        </div>
        {!inline && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-stone-50 text-stone-400 hover:text-[#1A1A1A]"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        )}
      </div>

            {!activeBook && moment !== 'achievement' && moment !== 'wrapped' ? (
              <p className="text-xs text-stone-400 py-10 text-center">
                Adicione um livro na biblioteca para gerar seu card social.
              </p>
            ) : (
              <div className="space-y-4">
                {/* Seletor de livro quando vem lista e não é card exclusivo */}
                {books.length > 1 && moment !== 'achievement' && moment !== 'wrapped' && activeBook && (
                  <select
                    value={activeBook.id}
                    onChange={(e) => setSelectedBookId(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                  >
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} — {b.author}
                      </option>
                    ))}
                  </select>
                )}

                {/* Variações / Momentos */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">
                    Momento ({MOMENTS.length} variações)
                  </p>
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {MOMENTS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMoment(m.id)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          moment === m.id
                            ? 'bg-[#1A1A1A] text-white'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {moment === 'achievement' && (
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {selectableBadges.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBadgeId(b.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap flex items-center gap-1.5 border transition-colors ${
                          activeBadge.id === b.id
                            ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                            : 'bg-stone-50 text-stone-600 border-stone-200/70 hover:bg-stone-100'
                        }`}
                      >
                        <BadgeEmblem badgeId={b.id} tier={b.tier} unlocked size={20} />
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Controles específicos por variação */}
                {moment === 'pages_milestone' && (
                  <div className="flex items-center gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                    <span className="text-xs font-bold text-stone-500">Já li</span>
                    <input
                      type="number"
                      min={1}
                      value={pagesReadInput}
                      onChange={(e) => setPagesReadInput(e.target.value)}
                      className="w-20 bg-white border border-stone-200 rounded-lg px-2 py-1 text-xs font-bold text-center outline-none"
                    />
                    <span className="text-xs font-bold text-stone-500">páginas</span>
                  </div>
                )}

                {(moment === 'star_review' || moment === 'finish_recap') && (
                  <div className="space-y-2 bg-stone-50 p-3 rounded-xl border border-stone-100">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setRating(s)}
                          className="p-0.5"
                          aria-label={`${s} estrelas`}
                        >
                          <Star
                            size={20}
                            className={s <= rating ? 'text-amber-500' : 'text-stone-300'}
                            fill={s <= rating ? 'currentColor' : 'none'}
                          />
                        </button>
                      ))}
                      <span className="text-xs font-bold text-stone-500 ml-2">{rating}.0 / 5.0</span>
                    </div>
                    {moment === 'finish_recap' && (
                      <input
                        type="text"
                        value={favoriteCharInput}
                        onChange={(e) => setFavoriteCharInput(e.target.value)}
                        placeholder="Personagem favorito (opcional)..."
                        className="w-full bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-medium outline-none"
                      />
                    )}
                    <input
                      type="text"
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="Escreva uma frase da sua review..."
                      className="w-full bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-medium outline-none"
                    />
                  </div>
                )}

                {moment === 'favorite_quote' && (
                  <div className="space-y-2 bg-stone-50 p-3 rounded-xl border border-stone-100">
                    {bookHighlights.length > 0 && (
                      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                        {bookHighlights.map((hl, idx) => (
                          <button
                            key={hl.id}
                            type="button"
                            onClick={() => setCustomNote(hl.selected_text)}
                            className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white border border-stone-200 whitespace-nowrap hover:border-[#1A1A1A]"
                          >
                            Destaque #{idx + 1}
                          </button>
                        ))}
                      </div>
                    )}
                    <textarea
                      rows={2}
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="Cole ou escreva um trecho marcante..."
                      className="w-full bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-medium outline-none resize-none"
                    />
                  </div>
                )}

                {/* Formato & Paleta */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex bg-stone-100 p-1 rounded-xl gap-1">
                    {([
                      { id: 'story', label: 'Story 9:16' },
                      { id: 'feed', label: 'Post 4:5' },
                    ] as const).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setFormat(f.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          format === f.id ? 'bg-white text-[#1A1A1A] shadow-xs' : 'text-stone-500'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {([
                      { id: 'light', bg: 'bg-[#F8F9F7]' },
                      { id: 'sepia', bg: 'bg-[#F4ECD8]' },
                      { id: 'dark', bg: 'bg-[#141414]' },
                    ] as const).map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setCardTheme(p.id)}
                        className={`w-7 h-7 rounded-full ${p.bg} border-2 ${
                          cardTheme === p.id ? 'border-[#1A1A1A] scale-110' : 'border-stone-200'
                        } transition-transform`}
                        aria-label={`Tema ${p.id}`}
                      />
                    ))}
                  </div>
                </div>

                {/* Preview do Canvas */}
                <div className="relative bg-stone-100 rounded-2xl p-3 flex justify-center items-center">
                  {loadingCover && (
                    <div className="absolute top-5 right-5 text-stone-400">
                      <Loader2 size={15} className="animate-spin" />
                    </div>
                  )}
                  <canvas
                    ref={canvasRef}
                    className="max-h-[380px] w-auto rounded-xl shadow-md"
                  />
                </div>

                {/* Botões de ação */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-[#1A1A1A] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download size={15} />
                    {downloadSaved ? 'Imagem salva!' : 'Baixar PNG'}
                  </button>
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="py-3 rounded-xl bg-[#1A1A1A] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-black/10"
                  >
                    <Share2 size={15} />
                    Compartilhar
                  </button>
                </div>
              </div>
            )}
    </div>
  );

  if (inline) {
    return studioCard;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[130] flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        className="w-full max-w-lg"
      >
        {studioCard}
      </motion.div>
    </motion.div>
  );
}
