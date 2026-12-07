"use client";

import { useId } from 'react';
import type { BadgeTier } from '@/lib/gamification';

/**
 * Biblioteca autoral de emblemas editoriais do IBRead.
 * Cada conquista (58) e cada patamar de nível possui um traço vetorial exclusivo.
 */

export function getRankGlyphForLevel(level: number): string {
  if (level <= 2) return 'rank_seed';
  if (level <= 4) return 'rank_ribbon';
  if (level <= 6) return 'rank_quill';
  if (level <= 8) return 'rank_lantern';
  if (level <= 11) return 'rank_inkwell';
  if (level <= 14) return 'rank_seal';
  if (level <= 17) return 'rank_compass';
  if (level <= 20) return 'rank_astrolabe';
  if (level <= 23) return 'rank_arch';
  return 'rank_celestial';
}

function renderUniqueBadgePaths(id: string) {
  switch (id) {
    // ── PATAMARES DE NÍVEL (10 emblemas prateados evolutivos) ──────────────
    case 'rank_seed':
      return (
        <>
          <path d="M6.5 4h8l4 4v11.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
          <path d="M14.5 4v4h4" />
          <path d="M12 16.5v-5" />
          <path d="M12 13.8c0-2.1 1.7-3.3 3.3-3.3 0 1.9-1.2 3.3-3.3 3.3Z" />
          <path d="M12 15c0-1.6-1.3-2.5-2.6-2.5 0 1.4.9 2.5 2.6 2.5Z" />
        </>
      );
    case 'rank_ribbon':
      return (
        <>
          <path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1Z" />
          <path d="M9.5 7.5h5" />
          <path d="M12 7.5v5.5" />
          <circle cx="12" cy="13.5" r="1.2" />
        </>
      );
    case 'rank_quill':
      return (
        <>
          <path d="M19.8 4.2c-5.8.3-10.6 3.7-12.5 9.6L5.5 19.5l5.7-1.8c5.9-1.9 9.3-6.7 8.6-13.5Z" />
          <path d="M5.5 19.5 15.8 9.2" />
          <path d="M11 14h4.8M13.6 11.4h3.8" />
          <path d="M4.5 20.2h4" />
        </>
      );
    case 'rank_lantern':
      return (
        <>
          <path d="M9.5 4.8h5M12 3v1.8" />
          <path d="M7.8 7.5h8.4l1 9.2H6.8l1-9.2Z" />
          <path d="M6.8 16.7h10.4l-1.2 2.8H8l-1.2-2.8Z" />
          <path d="M12 9.8c1.2 1.2 1.5 2.2 1.5 3a1.5 1.5 0 1 1-3 0c0-.8.3-1.8 1.5-3Z" />
          <path d="M4.2 12h1.2M18.6 12h1.2" />
        </>
      );
    case 'rank_inkwell':
      return (
        <>
          <rect x="9" y="5.5" width="6" height="2.6" rx="0.8" />
          <path d="M7.5 9.8h9l2 7.5a2 2 0 0 1-2 2.4h-9a2 2 0 0 1-2-2.4l2-7.5Z" />
          <path d="M8.8 14.5h6.4" />
          <path d="M14.8 5.5 18.8 2.8" />
          <circle cx="12" cy="16.8" r="0.8" />
        </>
      );
    case 'rank_seal':
      return (
        <>
          <path d="M12 3l2.2 1.4 2.6.2 1.2 2.3 2 1.7-.6 2.6.6 2.6-2 1.7-1.2 2.3-2.6.2L12 20.5l-2.2-1.4-2.6-.2-1.2-2.3-2-1.7.6-2.6-.6-2.6 2-1.7 1.2-2.3 2.6-.2L12 3Z" />
          <circle cx="12" cy="11.8" r="4.3" />
          <path d="M10.2 11.8h3.6M12 10v3.6" />
        </>
      );
    case 'rank_compass':
      return (
        <>
          <circle cx="12" cy="12" r="8.4" />
          <circle cx="12" cy="12" r="6" strokeDasharray="1.8 2.4" />
          <path d="M12 5.6 13.7 10.3 18.4 12 13.7 13.7 12 18.4 10.3 13.7 5.6 12 10.3 10.3 12 5.6Z" />
          <circle cx="12" cy="12" r="1.1" />
        </>
      );
    case 'rank_astrolabe':
      return (
        <>
          <circle cx="12" cy="12" r="8.2" />
          <ellipse cx="12" cy="12" rx="8.2" ry="3.3" transform="rotate(-30 12 12)" />
          <ellipse cx="12" cy="12" rx="8.2" ry="3.3" transform="rotate(30 12 12)" />
          <circle cx="12" cy="12" r="1.7" />
          <path d="M12 2.5v1.6M12 19.9v1.6" />
        </>
      );
    case 'rank_arch':
      return (
        <>
          <path d="M4.5 19.8h15" />
          <path d="M6 19.8V10a6 6 0 0 1 12 0v9.8" />
          <path d="M9 19.8v-8.5a3 3 0 0 1 6 0v8.5" />
          <path d="M12 4V2.5M6 13h3M15 13h3" />
        </>
      );
    case 'rank_celestial':
      return (
        <>
          <circle cx="12" cy="12" r="5.8" />
          <circle cx="12" cy="12" r="8.8" strokeDasharray="2 2.8" />
          <path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4" />
          <path d="M9.6 12 12 9.2 14.4 12 12 14.8 9.6 12Z" />
        </>
      );

    // ── LEITURA: PÁGINAS (6 ícones exclusivos) ─────────────────────────────
    case 'pages_100': // Centenário — Fólio aberto com vinco central
      return (
        <>
          <path d="M12 6.8c-2.3-1.4-5-1.6-7.5-.9v11.3c2.5-.7 5.2-.5 7.5.9 2.3-1.4 5-1.6 7.5-.9V5.9c-2.5-.7-5.2-.5-7.5.9Z" />
          <path d="M12 6.8v11.3M6.8 9.5h3M6.8 12.2h2.6M14.2 9.5h3M14.6 12.2h2.6" />
        </>
      );
    case 'pages_500': // Meio Milhar — Três volumes empilhados com lombada marcada
      return (
        <>
          <rect x="4.5" y="4.8" width="14" height="4" rx="1.1" />
          <rect x="6" y="10" width="13.5" height="4" rx="1.1" />
          <rect x="4.5" y="15.2" width="14.5" height="4" rx="1.1" />
          <path d="M7.5 4.8v4M9 10v4M7.5 15.2v4" />
        </>
      );
    case 'pages_1000': // Milhar — Colunata clássica com frontão
      return (
        <>
          <path d="M4.5 8.2 12 4l7.5 4.2H4.5Z" />
          <path d="M6.5 8.2v9.3M10.2 8.2v9.3M13.8 8.2v9.3M17.5 8.2v9.3" />
          <path d="M4.5 17.5h15M3.8 20h16.4" />
        </>
      );
    case 'pages_2500': // Biblionauta — Bússola náutica de 8 pontas
      return (
        <>
          <circle cx="12" cy="12" r="8.2" />
          <path d="M12 5.2 13.6 10.4 18.8 12 13.6 13.6 12 18.8 10.4 13.6 5.2 12 10.4 10.4 12 5.2Z" />
          <path d="M7.5 7.5 9.6 9.6M16.5 16.5l-2.1-2.1M16.5 7.5l-2.1 2.1M7.5 16.5l2.1-2.1" />
        </>
      );
    case 'pages_5000': // Lenda de Papel — Pergaminho desenrolado com pena
      return (
        <>
          <path d="M6.5 5.5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 0 4h-1v11a2 2 0 0 1-2 2H6.5a2 2 0 0 1 0-4h1v-11Z" />
          <path d="M10 8.5h4M10 11.5h4M10 14.5h2.5" />
          <path d="M16 7.5H7.5" />
        </>
      );
    case 'pages_10000': // Biblioteca Viva — Galáxia espiral sobre livro aberto
      return (
        <>
          <path d="M4.5 16.5c2.5-.8 5.2-.6 7.5.9 2.3-1.5 5-1.7 7.5-.9" />
          <circle cx="12" cy="9.2" r="4.8" />
          <ellipse cx="12" cy="9.2" rx="7.6" ry="2.4" transform="rotate(-18 12 9.2)" />
          <circle cx="12" cy="9.2" r="1.2" />
        </>
      );

    // ── LEITURA: FINALIZADOS & NÍVEIS (7 ícones exclusivos) ────────────────
    case 'finished_1': // Ponto Final — Bandeira editorial cravada
      return (
        <>
          <path d="M6.5 4v16.2" />
          <path d="M6.5 5.2h11.2l-2.8 3.8 2.8 3.8H6.5" />
          <path d="M4.5 20.2h4" />
        </>
      );
    case 'finished_5': // Estante Consagrada — Livro cercado por ramos de louro
      return (
        <>
          <path d="M7.2 18.8c-2.6-2.2-3.4-5.6-2.3-9.6" />
          <path d="M16.8 18.8c2.6-2.2 3.4-5.6 2.3-9.6" />
          <path d="M5.2 13l1.6-1M18.8 13l-1.6-1M5.8 16.2l1.6-.6M18.2 16.2l-1.6-.6" />
          <rect x="8.8" y="6.8" width="6.4" height="9.2" rx="1" />
          <path d="M12 6.8v9.2M9.2 19.6h5.6" />
        </>
      );
    case 'finished_10': // Devorador de Obras — Coroa minimalista de 3 pontas
      return (
        <>
          <path d="M4.5 16.5 6 8.5l4.2 3.5L12 6.2l1.8 5.8L18 8.5l1.5 8H4.5Z" />
          <path d="M5.5 19.2h13" />
          <circle cx="12" cy="4.6" r="0.9" />
          <circle cx="5.8" cy="7" r="0.8" />
          <circle cx="18.2" cy="7" r="0.8" />
        </>
      );
    case 'finished_20': // Soberano das Páginas — Brasão heráldico com livro
      return (
        <>
          <path d="M12 3.5 18.5 6v5.5c0 4.2-2.7 7.3-6.5 9-3.8-1.7-6.5-4.8-6.5-9V6L12 3.5Z" />
          <path d="M9 10.5c1-.5 2-.5 3 .3 1-.8 2-.8 3-.3v4.4c-1-.4-2-.4-3 .3-1-.7-2-.7-3-.3v-4.4Z" />
          <path d="M12 10.8v4.4" />
        </>
      );
    case 'finished_35': // Imortal Literário — Cálice/Troféu clássico de linhas finas
      return (
        <>
          <path d="M7.5 4.8h9v4.8a4.5 4.5 0 0 1-9 0V4.8Z" />
          <path d="M7.5 6.4H5a2 2 0 0 0 2 3.6h.6M16.5 6.4H19a2 2 0 0 1-2 3.6h-.6" />
          <path d="M12 14.1v4.2M8.5 19.5h7" />
        </>
      );
    case 'level_5': // Estudioso Dedicado — Prisma octogonal radiante
      return (
        <>
          <polygon points="12,3.8 18.2,7.5 18.2,16.5 12,20.2 5.8,16.5 5.8,7.5" />
          <polygon points="12,7.4 15.2,12 12,16.6 8.8,12" />
          <circle cx="12" cy="12" r="1" />
        </>
      );
    case 'level_10': // Patamar Lendário — Estrela dupla de 8 pontas
      return (
        <>
          <path d="M12 3.2 14 9l5.8 2-5.8 2-2 5.8-2-5.8-5.8-2 5.8-2 2-5.8Z" />
          <circle cx="12" cy="11" r="7.4" strokeDasharray="2 3" />
        </>
      );

    // ── ACERVO & COLEÇÕES (11 ícones exclusivos) ───────────────────────────
    case 'first_book': // Primeira Página — Folha dobrada com broto
      return (
        <>
          <path d="M6.5 4h7.8l3.7 3.7v11.8a1 1 0 0 1-1 1h-10.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
          <path d="M14.3 4v3.7H18" />
          <path d="M9.5 12.5h5M9.5 15.5h3.2" />
        </>
      );
    case 'collector_5': // Colecionador — Prateleira com 5 lombadas variadas
      return (
        <>
          <path d="M4 18.5h16" />
          <rect x="5" y="7" width="2.6" height="11.5" rx="0.6" />
          <rect x="8.6" y="5" width="2.8" height="13.5" rx="0.6" />
          <rect x="12.4" y="8" width="2.6" height="10.5" rx="0.6" />
          <path d="M16.2 6.8 19 18.5" />
        </>
      );
    case 'collector_15': // Curador Literário — Estante de 2 andares
      return (
        <>
          <rect x="4.5" y="4.2" width="15" height="15.6" rx="1.6" />
          <path d="M4.5 12h15" />
          <path d="M7.5 6.5v5.5M10.5 7.5v4.5M14 6.2v5.8M16.5 7v5" />
          <path d="M7.5 14.2v5.6M11.5 13.5v6.3M15.5 14.5v5.3" />
        </>
      );
    case 'collector_30': // Acervo Nobre — Ânfora / Relíquia literária
      return (
        <>
          <path d="M9 4.5h6M10 4.5v2.2c-2.5 1.4-3.8 3.6-3.5 6.5.2 2.4 1.6 4.2 3.2 5.3h4.6c1.6-1.1 3-2.9 3.2-5.3.3-2.9-1-5.1-3.5-6.5V4.5" />
          <path d="M8.2 19.8h7.6M7.2 11.8h9.6" />
        </>
      );
    case 'collector_50': // Grande Biblioteca — Cúpula de biblioteca histórica
      return (
        <>
          <path d="M4 19.8h16M5.5 11.5h13" />
          <path d="M6.5 11.5a5.5 5.5 0 0 1 11 0" />
          <path d="M12 6V3.5M11 4.5h2" />
          <path d="M7 11.5v8.3M10.3 11.5v8.3M13.7 11.5v8.3M17 11.5v8.3" />
        </>
      );
    case 'collections_3': // Organizador de Estante — Etiqueta dupla de catalogação
      return (
        <>
          <path d="M4.8 11.2V5.8a1 1 0 0 1 1-1h5.4l7.6 7.6a1.4 1.4 0 0 1 0 2l-4.4 4.4a1.4 1.4 0 0 1-2 0l-7.6-7.6Z" />
          <circle cx="8.5" cy="8.5" r="1.2" />
          <path d="M12 12.2 14.2 14.4" />
        </>
      );
    case 'collection_complete': // Série Completa — 4 blocos interligados em harmonia
      return (
        <>
          <rect x="4.8" y="4.8" width="5.8" height="5.8" rx="1.4" />
          <rect x="13.4" y="4.8" width="5.8" height="5.8" rx="1.4" />
          <rect x="4.8" y="13.4" width="5.8" height="5.8" rx="1.4" />
          <rect x="13.4" y="13.4" width="5.8" height="5.8" rx="1.4" />
          <path d="M10.6 7.7h2.8M10.6 16.3h2.8M7.7 10.6v2.8M16.3 10.6v2.8" />
        </>
      );
    case 'collection_complete_3': // Mestre das Sagas — Mapa dobrado com trilha
      return (
        <>
          <path d="M4.5 6.2 9.5 4.5l5 1.7 5-1.7v13.3l-5 1.7-5-1.7-5 1.7V6.2Z" />
          <path d="M9.5 4.5v13.3M14.5 6.2v13.3" />
          <path d="M7 11.5c1.5-1.2 3.2-1.2 4.8.2s3.2 1.2 5-.4" strokeDasharray="1.6 1.6" />
        </>
      );
    case 'physical_reader': // Papel & Tinta — Capa dura fechada com lombada costurada
      return (
        <>
          <path d="M6.5 4h10.2a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H6.5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
          <path d="M8.2 4v16M4.5 16.5h13.7M11 8.5h4.5M11 11.5h3" />
        </>
      );
    case 'physical_5': // Cheiro de Livro — Caixa de livros físicos com alça
      return (
        <>
          <path d="M4.5 10.5h15v8a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5v-8Z" />
          <path d="M7 10.5V6.5h2.8v4M10.8 10.5V5h3v5.5M14.8 10.5V7h2.5v3.5" />
          <path d="M9.5 14.5h5" />
        </>
      );
    case 'offline_first': // Leitor Preparado — Nuvem com seta para livro local
      return (
        <>
          <path d="M7.2 16.2h9.8a3.4 3.4 0 0 0 .4-6.78 4.7 4.7 0 0 0-9-1.22A3.5 3.5 0 0 0 7.2 16.2Z" />
          <path d="M12 10.5v6.5M9.8 14.8 12 17l2.2-2.2" />
        </>
      );

    // ── CONSTÂNCIA & METAS (9 ícones exclusivos) ───────────────────────────
    case 'streak_3': // Trilogia — Três chamas/faíscas em triângulo
      return (
        <>
          <path d="M12 4.2c2 2.4 3 4.4 3 6.2a3 3 0 0 1-6 0c0-1.8 1-3.8 3-6.2Z" />
          <path d="M6.8 16.8h10.4M9 19.6h6" />
          <circle cx="6.5" cy="11.5" r="1" />
          <circle cx="17.5" cy="11.5" r="1" />
        </>
      );
    case 'streak_7': // Uma Semana — 7 contas em arco semanal
      return (
        <>
          <path d="M5 15a7 7 0 0 1 14 0" />
          <circle cx="5" cy="15" r="1.2" />
          <circle cx="6.8" cy="10.2" r="1.2" />
          <circle cx="12" cy="8" r="1.4" />
          <circle cx="17.2" cy="10.2" r="1.2" />
          <circle cx="19" cy="15" r="1.2" />
          <path d="M8.5 18.8h7" />
        </>
      );
    case 'streak_14': // Quinzena Firme — Lua crescente e quarto crescente em órbita
      return (
        <>
          <circle cx="12" cy="12" r="7.8" />
          <path d="M12 4.2a7.8 7.8 0 0 1 0 15.6c2.2-1.8 3.4-4.6 3.4-7.8S14.2 6 12 4.2Z" />
          <path d="M12 4.2v15.6" />
        </>
      );
    case 'streak_30': // Mês de Leitor — Lua cheia com halo orbital
      return (
        <>
          <circle cx="12" cy="12" r="5.2" />
          <circle cx="12" cy="12" r="8.4" strokeDasharray="3 2.5" />
          <circle cx="10.2" cy="10.4" r="1" />
          <circle cx="14" cy="13.5" r="0.8" />
        </>
      );
    case 'streak_60': // Dois Meses — Sol estilizado de 12 raios
      return (
        <>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" />
        </>
      );
    case 'streak_100': // Centurião — Diamante lapidado facetado
      return (
        <>
          <polygon points="7.2,5.2 16.8,5.2 20,9.8 12,19.5 4,9.8" />
          <path d="M4 9.8h16M7.2 5.2 9.5 9.8 12 19.5l2.5-9.7 2.3-4.6" />
        </>
      );
    case 'streak_365': // Ciclo Solar — Planeta anelado com órbita completa
      return (
        <>
          <circle cx="12" cy="12" r="4.8" />
          <ellipse cx="12" cy="12" rx="9" ry="3.2" transform="rotate(-24 12 12)" />
          <circle cx="18.2" cy="6.2" r="1" />
        </>
      );
    case 'goal_week': // Meta Cumprida — Alvo concêntrico com flecha
      return (
        <>
          <circle cx="11.5" cy="12.5" r="7.2" />
          <circle cx="11.5" cy="12.5" r="3.8" />
          <path d="M11.5 12.5 19 5M15.8 5H19v3.2" />
        </>
      );
    case 'goal_double': // Supermeta Semanal — Divisa dupla ascendente (chevron)
      return (
        <>
          <path d="M5.5 12.2 12 5.8l6.5 6.4" />
          <path d="M5.5 18.2 12 11.8l6.5 6.4" />
          <circle cx="12" cy="4.2" r="0.9" />
        </>
      );

    // ── NOTAS, REVIEWS & SOCIAL (10 ícones exclusivos) ─────────────────────
    case 'highlight_1': // Primeiro Grifo — Ponta de marca-texto chanfrada
      return (
        <>
          <path d="M15.2 4.5 19.5 8.8 10 18.3H5.7V14l9.5-9.5Z" />
          <path d="M12.8 6.9 17.1 11.2M4.5 20.2h15" />
        </>
      );
    case 'highlight_10': // Pensador Crítico — Bico de pena tinteiro simétrico
      return (
        <>
          <path d="M12 3.5 17 11l-2.5 8.5h-5L7 11l5-7.5Z" />
          <path d="M12 3.5v7.5" />
          <circle cx="12" cy="12.5" r="1.4" />
          <path d="M8.5 19.5h7" />
        </>
      );
    case 'highlight_25': // Analista Literário — Lupa editorial sobre linhas
      return (
        <>
          <circle cx="10.5" cy="10.5" r="5.8" />
          <path d="M14.8 14.8 19.5 19.5" />
          <path d="M8 9.5h5M8 12h3.5" />
        </>
      );
    case 'highlight_50': // Arquivista — Gaveteiro de fichas bibliográficas
      return (
        <>
          <rect x="4.8" y="4.5" width="14.4" height="15" rx="2" />
          <path d="M4.8 12h14.4M9.8 8.2h4.4M9.8 15.8h4.4" />
        </>
      );
    case 'note_writer': // Comentarista — Balão editorial com linhas de nota
      return (
        <>
          <path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6.8a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5v-3.5h-.5A1.5 1.5 0 0 1 5 14.3V6.5Z" />
          <path d="M8.5 8.4h7M8.5 11.4h4.5" />
        </>
      );
    case 'bookmark_5': // Fita de Cetim — Fita marcadora com cauda dupla
      return (
        <>
          <path d="M7.5 4h9v16l-4.5-3.4L7.5 20V4Z" />
          <path d="M10.2 8.2h3.6" />
        </>
      );
    case 'bookmark_15': // Guardião de Páginas — Duas fitas sobrepostas
      return (
        <>
          <path d="M6 5.5h7.5v14L9.75 16.8 6 19.5v-14Z" />
          <path d="M10.5 4h7.5v13.5l-3.75-2.6" />
        </>
      );
    case 'review_first': // Crítico IBRead — Folha de resenha com estrela
      return (
        <>
          <rect x="5" y="4" width="14" height="16" rx="2" />
          <path d="M12 7.2l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3 1-2.1Z" />
          <path d="M8.5 16.2h7" />
        </>
      );
    case 'review_5': // Curador de Resenhas — Três estrelas em arco editorial
      return (
        <>
          <path d="M12 5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4L12 5Z" />
          <path d="M5.5 15.5l.8 1.5 1.6.2-1.2 1.1.3 1.6-1.5-.8-1.5.8.3-1.6-1.2-1.1 1.6-.2.8-1.5Z" />
          <path d="M18.5 15.5l.8 1.5 1.6.2-1.2 1.1.3 1.6-1.5-.8-1.5.8.3-1.6-1.2-1.1 1.6-.2.8-1.5Z" />
        </>
      );
    case 'social_sharer': // Vitrine Literária — Moldura de card 9:16 com brilho
      return (
        <>
          <rect x="6.5" y="3.8" width="11" height="16.4" rx="2.2" />
          <rect x="9" y="6.8" width="6" height="6" rx="1" />
          <path d="M9 15.5h6M10.2 17.8h3.6" />
        </>
      );

    // ── NOTÍCIAS EDITORIAIS (6 ícones exclusivos) ──────────────────────────
    case 'news_first': // Primeira Edição — Jornal dobrado clássico
      return (
        <>
          <path d="M5 5.5h11.5v13a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 18.5v-13Z" />
          <path d="M16.5 8.5H19v10a1.5 1.5 0 0 1-1.5 1.5H15" />
          <rect x="7.5" y="8" width="6.5" height="3.8" rx="0.6" />
          <path d="M7.5 14.5h6.5M7.5 17h4.2" />
        </>
      );
    case 'news_10': // Leitor Informado — Óculos de leitura redondos
      return (
        <>
          <circle cx="7.8" cy="13" r="3.2" />
          <circle cx="16.2" cy="13" r="3.2" />
          <path d="M11 13h2M4.6 12.2 6 8.5M19.4 12.2 18 8.5" />
        </>
      );
    case 'news_30': // Assinante Fiel — Pilha de jornais com fita
      return (
        <>
          <path d="M4.5 9.5 12 5.5l7.5 4-7.5 4-7.5-4Z" />
          <path d="M4.5 13.5 12 17.5l7.5-4" />
          <path d="M4.5 16.8 12 20.5l7.5-3.7" />
        </>
      );
    case 'news_100': // Correspondente — Globo meridiano editorial
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <ellipse cx="12" cy="12" rx="3.8" ry="8" />
          <path d="M4.5 9.5h15M4.5 14.5h15" />
        </>
      );
    case 'news_saver_5': // Recorte de Jornal — Tesoura / recorte editorial
      return (
        <>
          <rect x="5.5" y="5" width="13" height="14" rx="1.6" strokeDasharray="2.4 2" />
          <path d="M8.5 9.5h7M8.5 12.5h7M8.5 15.5h4.5" />
        </>
      );
    case 'news_all_categories': // Visão Panorâmica — Pentágono das 5 editorias
      return (
        <>
          <polygon points="12,3.8 19.6,9.4 16.8,18.4 7.2,18.4 4.4,9.4" />
          <circle cx="12" cy="11.8" r="2.6" />
          <path d="M12 3.8v5.4M19.6 9.4l-5.2 1.6M4.4 9.4l5.2 1.6" />
        </>
      );

    // ── SECRETAS & SAZONAIS (9 ícones exclusivos) ──────────────────────────
    case 'secret_night_owl': // Coruja Literária — Lua crescente com olhos/estrelas
      return (
        <>
          <path d="M17.8 14.8A6.8 6.8 0 0 1 9.2 6.2a6.8 6.8 0 1 0 8.6 8.6Z" />
          <path d="M15.8 5.2v2.4M14.6 6.4H17M18.8 9.2v1.6M18 10h1.6" />
        </>
      );
    case 'secret_midnight': // Virada à Meia-Noite — Relógio cravado às 12h00
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 6.2V12M12 12V7.8" />
          <circle cx="12" cy="12" r="1.2" />
          <path d="M12 4v1M12 19v1M4 12h1M19 12h1" />
        </>
      );
    case 'secret_early_bird': // Café & Capítulo — Xícara fumegante ao amanhecer
      return (
        <>
          <path d="M5.2 11h10v4.2a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4V11Z" />
          <path d="M15.2 12h2a1.9 1.9 0 0 1 0 3.8h-2" />
          <path d="M8.5 8.2c0-1.1.9-1.5.9-2.6M12 8.2c0-1.1.9-1.5.9-2.6" />
        </>
      );
    case 'secret_weekend_reader': // Fim de Semana no Sofá — Poltrona de leitura
      return (
        <>
          <path d="M6.5 10.2V7.5A2.5 2.5 0 0 1 9 5h6a2.5 2.5 0 0 1 2.5 2.5v2.7" />
          <path d="M4.5 12.2a2 2 0 0 1 2-2h1v4h9v-4h1a2 2 0 0 1 2 2v4.8h-15v-4.8Z" />
          <path d="M6.5 17v2.5M17.5 17v2.5" />
        </>
      );
    case 'secret_marathon_30': // Maratonista — Ampulheta clássica
      return (
        <>
          <path d="M6.8 4.2h10.4M6.8 19.8h10.4" />
          <path d="M8 4.2v3.3L12 12l-4 4.5v3.3M16 4.2v3.3L12 12l4 4.5v3.3" />
          <path d="M10 17.5h4" />
        </>
      );
    case 'secret_marathon_60': // Fôlego Épico — Raio geométrico em círculo
      return (
        <>
          <circle cx="12" cy="12" r="8.2" />
          <path d="M13 5.8 8.2 12.6h3.8L11 18.2l4.8-6.8H12L13 5.8Z" />
        </>
      );
    case 'seasonal_december': // Dezembro Literário — Cristal de inverno de 6 pontas
      return (
        <>
          <path d="M12 3.5v17M4.6 7.8l14.8 8.4M19.4 7.8 4.6 16.2" />
          <path d="M10.2 5.3 12 6.8l1.8-1.5M10.2 18.7 12 17.2l1.8 1.5" />
          <circle cx="12" cy="12" r="2" />
        </>
      );
    case 'seasonal_new_year': // Ano Novo, Livro Novo — Brilho cardinal de 4 pontas
      return (
        <>
          <path d="M12 3.5 13.8 9.8 20.2 11.6 13.8 13.4 12 19.8 10.2 13.4 3.8 11.6 10.2 9.8 12 3.5Z" />
          <circle cx="17.8" cy="6.2" r="1" />
          <circle cx="6.2" cy="17.2" r="0.9" />
        </>
      );
    case 'seasonal_book_day': // Dia Mundial do Livro — Rosa botânica em haste
      return (
        <>
          <circle cx="12" cy="9" r="3.6" />
          <path d="M10.4 9c0-1 .8-1.6 1.6-1.6s1.6.7 1.6 1.6-.8 1.6-1.6 1.6" />
          <path d="M12 12.6V20" />
          <path d="M12 16c1.9 0 3.3-1 3.7-2.4M12 17.2c-1.9 0-3.3-1-3.7-2.4" />
        </>
      );

    // ── SECRETA BLOQUEADA ──────────────────────────────────────────────────
    case 'secret_keyhole':
    default:
      return (
        <>
          <circle cx="12" cy="9.8" r="2.9" />
          <path d="M10.6 12.5 9.6 18h4.8l-1-5.5" />
          <circle cx="12" cy="12" r="8.4" strokeDasharray="2.8 2.8" />
        </>
      );
  }
}

/**
 * Emblema metálico prateado exclusivo de Nível Literário.
 */
export function RankEmblem({ level, size = 48 }: { level: number; size?: number }) {
  const uid = useId().replace(/:/g, '');
  const glyph = getRankGlyphForLevel(level);
  const bgId = `ib-rank-bg-${uid}`;
  const sheenId = `ib-rank-sheen-${uid}`;
  const strokeId = `ib-rank-ink-${uid}`;

  return (
    <div
      style={{ width: size, height: size }}
      className="relative rounded-2xl flex items-center justify-center flex-shrink-0 shadow-[0_8px_20px_rgba(15,23,42,0.09)] border border-slate-300/80 overflow-hidden"
    >
      <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          <linearGradient id={sheenId} x1="0" y1="0" x2="44" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <linearGradient id={strokeId} x1="8" y1="6" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="44" height="44" rx="14" fill={`url(#${bgId})`} />
        <rect x="0" y="0" width="44" height="22" rx="14" fill={`url(#${sheenId})`} />
        <rect
          x="3"
          y="3"
          width="38"
          height="38"
          rx="11"
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="1"
        />
        <g
          transform="translate(10 10)"
          stroke={`url(#${strokeId})`}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {renderUniqueBadgePaths(glyph)}
        </g>
      </svg>
    </div>
  );
}

/**
 * Emblema autoral exclusivo para cada uma das 58 conquistas (zero emojis, zero repetições).
 */
export function BadgeEmblem({
  badgeId,
  tier,
  unlocked,
  hiddenSecret = false,
  size = 44,
}: {
  badgeId: string;
  tier: BadgeTier;
  unlocked: boolean;
  hiddenSecret?: boolean;
  size?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `ib-b-${uid}`;
  const sheenId = `ib-s-${uid}`;
  const key = hiddenSecret ? 'secret_keyhole' : badgeId;

  const palette = !unlocked
    ? {
        c1: '#F5F5F4',
        c2: '#E7E5E4',
        ring: 'rgba(168,162,158,0.28)',
        stroke: '#A8A29E',
        border: 'border-stone-200/70',
      }
    : tier === 'ouro'
    ? {
        c1: '#FEFCE8',
        c2: '#FDE047',
        ring: 'rgba(180,83,9,0.22)',
        stroke: '#78350F',
        border: 'border-amber-300/90',
      }
    : tier === 'prata'
    ? {
        c1: '#F8FAFC',
        c2: '#CBD5E1',
        ring: 'rgba(51,65,85,0.2)',
        stroke: '#1E293B',
        border: 'border-slate-300/90',
      }
    : tier === 'secreta'
    ? {
        c1: '#27272A',
        c2: '#09090B',
        ring: 'rgba(228,228,231,0.2)',
        stroke: '#F4F4F5',
        border: 'border-stone-700',
      }
    : {
        c1: '#FFF7ED',
        c2: '#FDBA74',
        ring: 'rgba(154,52,18,0.2)',
        stroke: '#7C2D12',
        border: 'border-orange-200/90',
      };

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-2xl flex items-center justify-center flex-shrink-0 border ${palette.border} ${
        unlocked ? 'shadow-[0_4px_12px_rgba(0,0,0,0.06)]' : 'opacity-70'
      }`}
    >
      <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.c1} />
            <stop offset="100%" stopColor={palette.c2} />
          </linearGradient>
          <linearGradient id={sheenId} x1="0" y1="0" x2="44" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="44" height="44" rx="14" fill={`url(#${gradId})`} />
        {unlocked && tier !== 'secreta' && (
          <rect x="0" y="0" width="44" height="20" rx="14" fill={`url(#${sheenId})`} />
        )}
        <rect x="3" y="3" width="38" height="38" rx="11" stroke={palette.ring} strokeWidth="0.9" />
        <g
          transform="translate(10 10)"
          stroke={palette.stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {renderUniqueBadgePaths(key)}
        </g>
      </svg>
    </div>
  );
}
