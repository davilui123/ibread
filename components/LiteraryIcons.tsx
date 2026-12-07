"use client";

import { useId } from 'react';
import type { BadgeTier } from '@/lib/gamification';

export type LiteraryGlyphId =
  | 'seed_page'
  | 'ribbon'
  | 'quill'
  | 'lantern'
  | 'inkwell'
  | 'wax_seal'
  | 'compass'
  | 'astrolabe'
  | 'arch'
  | 'celestial_orb'
  | 'open_folio'
  | 'book_stack'
  | 'chapter_flag'
  | 'laurel_book'
  | 'hardcover'
  | 'shelf_grid'
  | 'saga_knot'
  | 'cloud_folio'
  | 'torch_flame'
  | 'solar_ring'
  | 'target_prism'
  | 'highlighter_nib'
  | 'comment_scroll'
  | 'critique_star'
  | 'broadcast_card'
  | 'crescent_owl'
  | 'midnight_clock'
  | 'dawn_cup'
  | 'weekend_armchair'
  | 'hourglass_sprint'
  | 'winter_crystal'
  | 'newyear_spark'
  | 'rose_folio'
  | 'secret_keyhole';

export function getRankGlyphForLevel(level: number): LiteraryGlyphId {
  if (level <= 2) return 'seed_page';
  if (level <= 4) return 'ribbon';
  if (level <= 6) return 'quill';
  if (level <= 8) return 'lantern';
  if (level <= 11) return 'inkwell';
  if (level <= 14) return 'wax_seal';
  if (level <= 17) return 'compass';
  if (level <= 20) return 'astrolabe';
  if (level <= 23) return 'arch';
  return 'celestial_orb';
}

export function getBadgeGlyphId(badgeId: string): LiteraryGlyphId {
  if (badgeId.startsWith('pages_')) {
    if (badgeId === 'pages_100') return 'open_folio';
    if (badgeId === 'pages_500') return 'book_stack';
    if (badgeId === 'pages_1000') return 'arch';
    if (badgeId === 'pages_2500') return 'compass';
    if (badgeId === 'pages_5000') return 'quill';
    return 'celestial_orb';
  }
  if (badgeId.startsWith('finished_')) {
    if (badgeId === 'finished_1') return 'chapter_flag';
    if (badgeId === 'finished_5') return 'laurel_book';
    if (badgeId === 'finished_10') return 'wax_seal';
    if (badgeId === 'finished_20') return 'astrolabe';
    return 'celestial_orb';
  }
  if (badgeId.startsWith('level_')) {
    return badgeId === 'level_5' ? 'lantern' : 'astrolabe';
  }
  if (badgeId === 'first_book') return 'seed_page';
  if (badgeId.startsWith('collector_')) {
    return badgeId === 'collector_5' ? 'shelf_grid' : badgeId === 'collector_15' ? 'book_stack' : 'arch';
  }
  if (badgeId === 'collections_3') return 'shelf_grid';
  if (badgeId.startsWith('collection_complete')) return 'saga_knot';
  if (badgeId.startsWith('physical_')) return 'hardcover';
  if (badgeId === 'offline_first') return 'cloud_folio';
  if (badgeId.startsWith('streak_')) {
    if (badgeId === 'streak_3' || badgeId === 'streak_7') return 'torch_flame';
    if (badgeId === 'streak_14' || badgeId === 'streak_30') return 'lantern';
    return 'solar_ring';
  }
  if (badgeId.startsWith('goal_')) return 'target_prism';
  if (badgeId.startsWith('highlight_')) return 'highlighter_nib';
  if (badgeId === 'note_writer') return 'comment_scroll';
  if (badgeId.startsWith('bookmark_')) return 'ribbon';
  if (badgeId.startsWith('review_')) return 'critique_star';
  if (badgeId === 'social_sharer') return 'broadcast_card';
  if (badgeId === 'secret_night_owl') return 'crescent_owl';
  if (badgeId === 'secret_midnight') return 'midnight_clock';
  if (badgeId === 'secret_early_bird') return 'dawn_cup';
  if (badgeId === 'secret_weekend_reader') return 'weekend_armchair';
  if (badgeId.startsWith('secret_marathon')) return 'hourglass_sprint';
  if (badgeId === 'seasonal_december') return 'winter_crystal';
  if (badgeId === 'seasonal_new_year') return 'newyear_spark';
  if (badgeId === 'seasonal_book_day') return 'rose_folio';
  return 'open_folio';
}

function renderGlyphPaths(glyph: LiteraryGlyphId) {
  switch (glyph) {
    case 'seed_page':
      return (
        <>
          <path d="M6 4.5h9l3.5 3.5V19.5a1 1 0 0 1-1 1h-11.5a1 1 0 0 1-1-1v-14a1 1 0 0 1 1-1Z" />
          <path d="M15 4.5v3.5h3.5" />
          <path d="M12 16v-4.5" />
          <path d="M12 13.5c0-2 1.8-3 3.2-3 0 1.8-1.2 3-3.2 3Z" />
        </>
      );
    case 'ribbon':
      return (
        <>
          <path d="M7.5 3.5h9a1 1 0 0 1 1 1v16l-5.5-3.8-5.5 3.8v-16a1 1 0 0 1 1-1Z" />
          <path d="M10.5 8h3" />
          <path d="M12 6.5v3" />
        </>
      );
    case 'quill':
      return (
        <>
          <path d="M19.5 4.5c-5.5.4-10.2 3.8-12 9.5l-1.5 5 5-1.5c5.7-1.8 9.1-6.5 8.5-13Z" />
          <path d="M6 19l9.5-9.5" />
          <path d="M11 14h4.5" />
          <path d="M13.5 11.5h3.5" />
        </>
      );
    case 'lantern':
      return (
        <>
          <path d="M9.5 4.5h5" />
          <path d="M12 3v1.5" />
          <path d="M8 7.5h8l1 9.5H7l1-9.5Z" />
          <path d="M7 17h10l-1 2.5H8L7 17Z" />
          <path d="M12 10.2c1.1 1.1 1.4 2.1 1.4 2.8a1.4 1.4 0 1 1-2.8 0c0-.7.3-1.7 1.4-2.8Z" />
        </>
      );
    case 'inkwell':
      return (
        <>
          <path d="M9.5 5h5v2.5h-5Z" />
          <path d="M8 9.5h8l1.8 7.5a2 2 0 0 1-2 2.5H8.2a2 2 0 0 1-2-2.5L8 9.5Z" />
          <path d="M9 14.5h6" />
          <path d="M15.5 5l3-2" />
        </>
      );
    case 'wax_seal':
      return (
        <>
          <path d="M12 3.2l2.3 1.3 2.7.1 1.2 2.4 2 1.8-.7 2.6.7 2.6-2 1.8-1.2 2.4-2.7.1L12 20.8l-2.3-1.3-2.7-.1-1.2-2.4-2-1.8.7-2.6-.7-2.6 2-1.8L7 5.8l2.7-.1L12 3.2Z" />
          <circle cx="12" cy="12" r="4.2" />
          <path d="M10.5 12h3" />
        </>
      );
    case 'compass':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 6.5l1.8 4.2 3.7 1.3-3.7 1.3L12 17.5l-1.8-4.2-3.7-1.3 3.7-1.3L12 6.5Z" />
          <circle cx="12" cy="12" r="1" />
        </>
      );
    case 'astrolabe':
      return (
        <>
          <circle cx="12" cy="12" r="8.2" />
          <ellipse cx="12" cy="12" rx="8.2" ry="3.4" transform="rotate(-28 12 12)" />
          <ellipse cx="12" cy="12" rx="8.2" ry="3.4" transform="rotate(28 12 12)" />
          <circle cx="12" cy="12" r="1.6" />
        </>
      );
    case 'arch':
      return (
        <>
          <path d="M5 19.5h14" />
          <path d="M6.5 19.5V10a5.5 5.5 0 0 1 11 0v9.5" />
          <path d="M9.5 19.5V11a2.5 2.5 0 0 1 5 0v8.5" />
          <path d="M12 4.5V3" />
        </>
      );
    case 'celestial_orb':
      return (
        <>
          <circle cx="12" cy="12" r="6" />
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2" />
          <path d="M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5" />
          <path d="M9.8 12l2.2-2.6 2.2 2.6-2.2 2.6L9.8 12Z" />
        </>
      );
    case 'open_folio':
      return (
        <>
          <path d="M12 6.5c-2.2-1.4-5-1.7-7.5-1v11.5c2.5-.7 5.3-.4 7.5 1 2.2-1.4 5-1.7 7.5-1V5.5c-2.5-.7-5.3-.4-7.5 1Z" />
          <path d="M12 6.5V18" />
        </>
      );
    case 'book_stack':
      return (
        <>
          <rect x="4.5" y="5" width="15" height="4" rx="1" />
          <rect x="6" y="10" width="13.5" height="4" rx="1" />
          <rect x="4.5" y="15" width="14" height="4" rx="1" />
        </>
      );
    case 'chapter_flag':
      return (
        <>
          <path d="M6.5 4v16" />
          <path d="M6.5 5.5h11l-2.5 3.5 2.5 3.5h-11" />
        </>
      );
    case 'laurel_book':
      return (
        <>
          <path d="M7.5 18.5c-2.5-2.2-3.5-5.5-2.5-9.5" />
          <path d="M16.5 18.5c2.5-2.2 3.5-5.5 2.5-9.5" />
          <path d="M9 8.5h6v8H9Z" />
          <path d="M12 8.5v8" />
          <path d="M9 19.5h6" />
        </>
      );
    case 'hardcover':
      return (
        <>
          <path d="M6.5 4h10a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 16.5 20h-10a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
          <path d="M8 4v16" />
          <path d="M11 8.5h4.5M11 11.5h3" />
        </>
      );
    case 'shelf_grid':
      return (
        <>
          <path d="M4.5 10.5h15M4.5 18.5h15" />
          <path d="M6.5 5.5v5M9.5 6.5v4M13 5v5.5M16.5 6v4.5" />
          <path d="M7 13.5v5M11 12.5v6M15.5 13v5.5" />
        </>
      );
    case 'saga_knot':
      return (
        <>
          <rect x="5" y="5" width="6" height="6" rx="1.5" />
          <rect x="13" y="5" width="6" height="6" rx="1.5" />
          <rect x="5" y="13" width="6" height="6" rx="1.5" />
          <rect x="13" y="13" width="6" height="6" rx="1.5" />
          <path d="M11 8h2M11 16h2M8 11v2M16 11v2" />
        </>
      );
    case 'cloud_folio':
      return (
        <>
          <path d="M7.5 16.5h9.5a3.5 3.5 0 0 0 .4-6.98 4.8 4.8 0 0 0-9.2-1.22A3.6 3.6 0 0 0 7.5 16.5Z" />
          <path d="M12 11v4.5M10.2 13.8L12 15.6l1.8-1.8" />
        </>
      );
    case 'torch_flame':
      return (
        <>
          <path d="M12 3.8c2.6 2.8 4 5.2 4 7.4a4 4 0 0 1-8 0c0-1.4.6-2.9 1.7-4.4.1 1.4.8 2.2 1.6 2.2.8 0 1.2-.8.7-2.2-.3-.9-.2-2 0-3Z" />
          <path d="M9.5 18.5h5" />
          <path d="M10.5 15.5h3" />
        </>
      );
    case 'solar_ring':
      return (
        <>
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="8.2" strokeDasharray="2.5 2.5" />
        </>
      );
    case 'target_prism':
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1.4" />
        </>
      );
    case 'highlighter_nib':
      return (
        <>
          <path d="M15.5 4.5l4 4-9.5 9.5H6v-4l9.5-9.5Z" />
          <path d="M13 7l4 4" />
          <path d="M5 20h14" />
        </>
      );
    case 'comment_scroll':
      return (
        <>
          <path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V16h-.5A1.5 1.5 0 0 1 5 14.5v-8Z" />
          <path d="M8.5 8.5h7M8.5 11.5h4.5" />
        </>
      );
    case 'critique_star':
      return (
        <>
          <path d="M12 4.2l2.1 4.4 4.8.7-3.5 3.4.8 4.8-4.2-2.2-4.2 2.2.8-4.8-3.5-3.4 4.8-.7L12 4.2Z" />
        </>
      );
    case 'broadcast_card':
      return (
        <>
          <rect x="6" y="4" width="12" height="16" rx="2.5" />
          <path d="M9.5 9h5M9.5 12.5h5M10.5 16h3" />
        </>
      );
    case 'crescent_owl':
      return (
        <>
          <path d="M17.5 14.8A6.8 6.8 0 0 1 9.2 6.5a6.8 6.8 0 1 0 8.3 8.3Z" />
          <path d="M15.5 5.5v2M14.5 6.5h2" />
        </>
      );
    case 'midnight_clock':
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7v5l3 2" />
          <circle cx="12" cy="4" r="0.6" />
        </>
      );
    case 'dawn_cup':
      return (
        <>
          <path d="M5.5 10.5h10v4.5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4v-4.5Z" />
          <path d="M15.5 11.5h2a2 2 0 0 1 0 4h-2" />
          <path d="M8.5 7.5c0-1 .8-1.5.8-2.5M12 7.5c0-1 .8-1.5.8-2.5" />
        </>
      );
    case 'weekend_armchair':
      return (
        <>
          <path d="M6.5 10V7.5A2.5 2.5 0 0 1 9 5h6a2.5 2.5 0 0 1 2.5 2.5V10" />
          <path d="M4.5 12a2 2 0 0 1 2-2h1v4h9v-4h1a2 2 0 0 1 2 2v5h-15v-5Z" />
          <path d="M6.5 17v2.5M17.5 17v2.5" />
        </>
      );
    case 'hourglass_sprint':
      return (
        <>
          <path d="M7 4h10M7 20h10" />
          <path d="M8 4v3.5L12 12l-4 4.5V20" />
          <path d="M16 4v3.5L12 12l4 4.5V20" />
        </>
      );
    case 'winter_crystal':
      return (
        <>
          <path d="M12 3.5v17M4.6 7.8l14.8 8.4M19.4 7.8L4.6 16.2" />
          <circle cx="12" cy="12" r="2.2" />
        </>
      );
    case 'newyear_spark':
      return (
        <>
          <path d="M12 3.5l1.6 5.9 5.9 1.6-5.9 1.6L12 18.5l-1.6-5.9-5.9-1.6 5.9-1.6L12 3.5Z" />
          <path d="M17.5 4.5v2.2M16.4 5.6h2.2" />
        </>
      );
    case 'rose_folio':
      return (
        <>
          <circle cx="12" cy="9.5" r="3.8" />
          <path d="M12 13.3V20" />
          <path d="M12 16.5c1.8 0 3.2-1 3.6-2.4M12 17.5c-1.8 0-3.2-1-3.6-2.4" />
        </>
      );
    case 'secret_keyhole':
      return (
        <>
          <circle cx="12" cy="10" r="3" />
          <path d="M10.5 12.6L9.5 18h5l-1-5.4" />
          <circle cx="12" cy="12" r="8.5" strokeDasharray="3 3" />
        </>
      );
  }
}

/**
 * Emblema prateado exclusivo de Nível Literário (evolui conforme o leitor sobe de nível).
 */
export function RankEmblem({ level, size = 44 }: { level: number; size?: number }) {
  const uid = useId().replace(/:/g, '');
  const glyph = getRankGlyphForLevel(level);
  const bgId = `ib-silver-bg-${uid}`;
  const strokeId = `ib-silver-stroke-${uid}`;

  return (
    <div
      style={{ width: size, height: size }}
      className="relative rounded-2xl flex items-center justify-center flex-shrink-0 shadow-[0_6px_18px_rgba(15,23,42,0.08)] border border-slate-200/90 overflow-hidden"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="52%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id={strokeId} x1="8" y1="6" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="55%" stopColor="#475569" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="44" height="44" rx="14" fill={`url(#${bgId})`} />
        <rect
          x="3"
          y="3"
          width="38"
          height="38"
          rx="11"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="1"
        />
        <g
          transform="translate(10 10)"
          stroke={`url(#${strokeId})`}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {renderGlyphPaths(glyph)}
        </g>
      </svg>
    </div>
  );
}

/**
 * Ícone autoral IBRead para cada conquista (sem emojis!).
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
  const glyph: LiteraryGlyphId = hiddenSecret ? 'secret_keyhole' : getBadgeGlyphId(badgeId);
  const gradId = `ib-badge-${uid}`;

  const palette = !unlocked
    ? { c1: '#F5F5F4', c2: '#E7E5E4', stroke: '#A8A29E', border: 'border-stone-200/70' }
    : tier === 'ouro'
    ? { c1: '#FEF9C3', c2: '#FDE68A', stroke: '#92400E', border: 'border-amber-300/80' }
    : tier === 'prata'
    ? { c1: '#F8FAFC', c2: '#CBD5E1', stroke: '#334155', border: 'border-slate-300/80' }
    : tier === 'secreta'
    ? { c1: '#27272A', c2: '#09090B', stroke: '#E4E4E7', border: 'border-stone-700' }
    : { c1: '#FFF7ED', c2: '#FED7AA', stroke: '#9A3412', border: 'border-orange-200/80' };

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-2xl flex items-center justify-center flex-shrink-0 border ${palette.border} ${
        unlocked ? 'shadow-xs' : 'opacity-70'
      }`}
    >
      <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.c1} />
            <stop offset="100%" stopColor={palette.c2} />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="44" height="44" rx="14" fill={`url(#${gradId})`} />
        <g
          transform="translate(10 10)"
          stroke={palette.stroke}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {renderGlyphPaths(glyph)}
        </g>
      </svg>
    </div>
  );
}
