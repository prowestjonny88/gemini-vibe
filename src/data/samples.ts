import type { CompiledTemplate } from '../types/template';

const COFFEE_POSTER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
  <defs>
    <linearGradient id="coffee-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F6EFE6"/>
      <stop offset="100%" stop-color="#EBDCC8"/>
    </linearGradient>
    <linearGradient id="cup-coffee" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#D7B18A"/>
      <stop offset="45%" stop-color="#8C5332"/>
      <stop offset="100%" stop-color="#4A2511"/>
    </linearGradient>
  </defs>

  <g id="layer-background">
    <rect width="900" height="1200" fill="url(#coffee-bg)"/>
    <rect x="36" y="36" width="828" height="1128" fill="none" stroke="#2D1E17" stroke-width="2" opacity="0.22"/>
    <circle cx="450" cy="600" r="245" fill="#E2CCB2" opacity="0.55"/>
    <path d="M 120 980 Q 450 930 780 980" fill="none" stroke="#8C5332" stroke-width="1.5" opacity="0.35"/>
  </g>

  <g id="layer-illustration-iced-latte">
    <!-- Straw -->
    <rect x="490" y="310" width="16" height="210" rx="6" transform="rotate(11 498 415)" fill="#B45309"/>
    <!-- Cup body -->
    <path d="M 355 460 L 545 460 L 516 775 Q 512 800 486 800 L 414 800 Q 388 800 384 775 Z" fill="url(#cup-coffee)" stroke="#2D1E17" stroke-width="4"/>
    <!-- Milk swirl highlight -->
    <path d="M 368 515 Q 420 545 455 510 T 535 520 L 528 600 Q 465 620 420 595 T 373 595 Z" fill="#FBF5EE" opacity="0.72"/>
    <!-- Ice cubes -->
    <rect x="392" y="485" width="46" height="46" rx="8" transform="rotate(-12 415 508)" fill="#FFFDF9" opacity="0.65" stroke="#D7B18A" stroke-width="2"/>
    <rect x="454" y="492" width="48" height="48" rx="8" transform="rotate(14 478 516)" fill="#FFFDF9" opacity="0.6" stroke="#D7B18A" stroke-width="2"/>
    <!-- Lid -->
    <path d="M 342 460 Q 450 385 558 460 Z" fill="#FFFDF9" stroke="#2D1E17" stroke-width="4"/>
    <rect x="336" y="452" width="228" height="18" rx="9" fill="#2D1E17"/>
    <!-- Coffee bean accents -->
    <ellipse cx="260" cy="690" rx="22" ry="14" transform="rotate(-28 260 690)" fill="#4A2511"/>
    <ellipse cx="645" cy="540" rx="20" ry="13" transform="rotate(24 645 540)" fill="#4A2511"/>
  </g>

  <g id="layer-typography">
    <rect x="295" y="96" width="310" height="44" rx="4" fill="#2D1E17"/>
    <text id="lp-text-01" x="450" y="125" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700" letter-spacing="3" fill="#F6EFE6">WEEKEND SPECIAL</text>

    <text id="lp-text-02" x="450" y="232" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="64" font-weight="800" fill="#231712">Iced Gula Melaka</text>

    <text id="lp-text-03" x="450" y="286" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="26" font-weight="500" fill="#6E4E3B">Single-Origin Roast · Palm Sugar · Oat Milk</text>

    <rect x="320" y="852" width="260" height="86" rx="8" fill="#B45309"/>
    <text id="lp-text-04" x="450" y="910" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="52" font-weight="800" fill="#FFFDF9">RM 9.90</text>

    <text id="lp-text-05" x="450" y="1028" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="24" font-weight="700" fill="#2D1E17">Sat &amp; Sun · 10 AM – 6 PM</text>
    <text id="lp-text-06" x="450" y="1072" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="22" font-weight="500" fill="#5C4438">Kopi &amp; Roast · 42 Lebuh Armenian, George Town</text>
  </g>
</svg>`;

const EVENT_POSTER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
  <defs>
    <linearGradient id="devfest-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
    <linearGradient id="bridge-accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#3B82F6"/>
      <stop offset="100%" stop-color="#38BDF8"/>
    </linearGradient>
  </defs>

  <g id="layer-background">
    <rect width="900" height="1200" fill="url(#devfest-bg)"/>
    <!-- Subtle architectural grid -->
    <g stroke="#334155" stroke-width="1" opacity="0.45">
      <line x1="80" y1="0" x2="80" y2="1200"/>
      <line x1="820" y1="0" x2="820" y2="1200"/>
      <line x1="0" y1="160" x2="900" y2="160"/>
      <line x1="0" y1="960" x2="900" y2="960"/>
    </g>
    <!-- Stylized Penang bridge cables graphic -->
    <g id="layer-artwork-bridge" opacity="0.9">
      <polygon points="450,470 434,760 466,760" fill="#334155"/>
      <polygon points="450,470 442,760 458,760" fill="url(#bridge-accent)"/>
      <line x1="450" y1="490" x2="150" y2="760" stroke="#38BDF8" stroke-width="2.5" opacity="0.65"/>
      <line x1="450" y1="530" x2="220" y2="760" stroke="#38BDF8" stroke-width="2" opacity="0.5"/>
      <line x1="450" y1="570" x2="295" y2="760" stroke="#38BDF8" stroke-width="1.5" opacity="0.4"/>
      <line x1="450" y1="490" x2="750" y2="760" stroke="#38BDF8" stroke-width="2.5" opacity="0.65"/>
      <line x1="450" y1="530" x2="680" y2="760" stroke="#38BDF8" stroke-width="2" opacity="0.5"/>
      <line x1="450" y1="570" x2="605" y2="760" stroke="#38BDF8" stroke-width="1.5" opacity="0.4"/>
      <rect x="80" y="758" width="740" height="8" rx="4" fill="url(#bridge-accent)"/>
    </g>
  </g>

  <g id="layer-typography">
    <text id="lp-text-01" x="80" y="122" font-family="JetBrains Mono, monospace" font-size="22" font-weight="600" letter-spacing="2" fill="#38BDF8">GDG GEORGE TOWN PRESENTS</text>

    <text id="lp-text-02" x="80" y="280" font-family="Plus Jakarta Sans, sans-serif" font-size="76" font-weight="800" fill="#F8FAFC">DevFest</text>
    <text id="lp-text-03" x="80" y="366" font-family="Plus Jakarta Sans, sans-serif" font-size="72" font-weight="800" fill="#93C5FD">George Town 2026</text>

    <text id="lp-text-04" x="80" y="432" font-family="DM Sans, sans-serif" font-size="28" font-weight="500" fill="#CBD5E1">Vibe Coding Lounge · Build &amp; Ship with AI</text>

    <text id="lp-text-05" x="80" y="868" font-family="JetBrains Mono, monospace" font-size="28" font-weight="600" fill="#F8FAFC">12 DEC 2026 · 09:00 AM – 05:30 PM</text>
    <text id="lp-text-06" x="80" y="920" font-family="DM Sans, sans-serif" font-size="28" font-weight="500" fill="#94A3B8">Setia SPICE Convention Centre, Penang</text>

    <rect x="80" y="1015" width="370" height="72" rx="6" fill="#2563EB"/>
    <text id="lp-text-07" x="265" y="1060" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF">Reserve Community Pass</text>
  </g>
</svg>`;

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_TEMPLATES: CompiledTemplate[] = [
  {
    id: 'sample-coffee-promo',
    mode: 'sample',
    source: 'sample',
    templateName: 'Kopi & Roast — Weekend Coffee Promo',
    dimensions: { width: 900, height: 1200, aspectRatio: '3:4' },
    originalImageDataUrl: svgToDataUrl(COFFEE_POSTER_SVG),
    sanitizedSvg: COFFEE_POSTER_SVG,
    cleanPlateDataUrl: null,
    fields: [
      {
        id: 'promotion_badge',
        label: 'Promotion Header',
        semanticRole: 'promotion',
        originalValue: 'WEEKEND SPECIAL',
        currentValue: 'WEEKEND SPECIAL',
        nodeIds: ['lp-text-01'],
        confidence: 'high',
        bbox: [80, 328, 117, 672],
        style: {
          color: '#F6EFE6',
          bgColor: '#2D1E17',
          align: 'center',
          fontWeight: 'bold',
          fontStyleHint: 'sans',
        },
      },
      {
        id: 'product_name',
        label: 'Featured Drink',
        semanticRole: 'product_name',
        originalValue: 'Iced Gula Melaka',
        currentValue: 'Iced Gula Melaka',
        nodeIds: ['lp-text-02'],
        confidence: 'high',
        bbox: [148, 120, 212, 880],
        style: {
          color: '#231712',
          bgColor: '#F6EFE6',
          align: 'center',
          fontWeight: 'bold',
          fontStyleHint: 'display',
        },
      },
      {
        id: 'tasting_notes',
        label: 'Subtitle / Ingredients',
        semanticRole: 'description',
        originalValue: 'Single-Origin Roast · Palm Sugar · Oat Milk',
        currentValue: 'Single-Origin Roast · Palm Sugar · Oat Milk',
        nodeIds: ['lp-text-03'],
        confidence: 'high',
        bbox: [215, 130, 250, 870],
        style: {
          color: '#6E4E3B',
          bgColor: '#F6EFE6',
          align: 'center',
          fontWeight: 'normal',
          fontStyleHint: 'sans',
        },
      },
      {
        id: 'price',
        label: 'Price',
        semanticRole: 'price',
        originalValue: 'RM 9.90',
        currentValue: 'RM 9.90',
        nodeIds: ['lp-text-04'],
        confidence: 'high',
        bbox: [710, 355, 782, 644],
        style: {
          color: '#FFFDF9',
          bgColor: '#B45309',
          align: 'center',
          fontWeight: 'bold',
          fontStyleHint: 'display',
        },
      },
      {
        id: 'schedule',
        label: 'Promo Hours',
        semanticRole: 'date_time',
        originalValue: 'Sat & Sun · 10 AM – 6 PM',
        currentValue: 'Sat & Sun · 10 AM – 6 PM',
        nodeIds: ['lp-text-05'],
        confidence: 'high',
        bbox: [835, 220, 868, 780],
        style: {
          color: '#2D1E17',
          bgColor: '#EBDCC8',
          align: 'center',
          fontWeight: 'bold',
          fontStyleHint: 'sans',
        },
      },
      {
        id: 'venue',
        label: 'Cafe & Address',
        semanticRole: 'venue',
        originalValue: 'Kopi & Roast · 42 Lebuh Armenian, George Town',
        currentValue: 'Kopi & Roast · 42 Lebuh Armenian, George Town',
        nodeIds: ['lp-text-06'],
        confidence: 'high',
        bbox: [872, 140, 905, 860],
        style: {
          color: '#5C4438',
          bgColor: '#EBDCC8',
          align: 'center',
          fontWeight: 'normal',
          fontStyleHint: 'sans',
        },
      },
    ],
    unmappedTextNodes: [],
    fixedIdentityElements: [
      'Iced latte cup vector illustration with ice cubes and milk swirl',
      'Warm cream paper backdrop and double hairline border',
      'Roasted coffee bean decorative accents',
    ],
    warnings: [],
    reconstructedAt: '2026-12-11T00:00:00.000Z',
  },
  {
    id: 'sample-devfest-event',
    mode: 'sample',
    source: 'sample',
    templateName: 'DevFest George Town 2026 — Event Poster',
    dimensions: { width: 900, height: 1200, aspectRatio: '3:4' },
    originalImageDataUrl: svgToDataUrl(EVENT_POSTER_SVG),
    sanitizedSvg: EVENT_POSTER_SVG,
    cleanPlateDataUrl: null,
    fields: [
      {
        id: 'organizer',
        label: 'Organizer Kicker',
        semanticRole: 'organization',
        originalValue: 'GDG GEORGE TOWN PRESENTS',
        currentValue: 'GDG GEORGE TOWN PRESENTS',
        nodeIds: ['lp-text-01'],
        confidence: 'high',
        bbox: [82, 88, 110, 560],
        style: {
          color: '#38BDF8',
          bgColor: '#0F172A',
          align: 'left',
          fontWeight: 'bold',
          fontStyleHint: 'mono',
        },
      },
      {
        id: 'headline_primary',
        label: 'Event Title',
        semanticRole: 'headline',
        originalValue: 'DevFest',
        currentValue: 'DevFest',
        nodeIds: ['lp-text-02'],
        confidence: 'high',
        bbox: [175, 88, 245, 520],
        style: {
          color: '#F8FAFC',
          bgColor: '#0F172A',
          align: 'left',
          fontWeight: 'bold',
          fontStyleHint: 'display',
        },
      },
      {
        id: 'headline_city',
        label: 'City & Edition',
        semanticRole: 'subheadline',
        originalValue: 'George Town 2026',
        currentValue: 'George Town 2026',
        nodeIds: ['lp-text-03'],
        confidence: 'high',
        bbox: [250, 88, 320, 840],
        style: {
          color: '#93C5FD',
          bgColor: '#0F172A',
          align: 'left',
          fontWeight: 'bold',
          fontStyleHint: 'display',
        },
      },
      {
        id: 'track_subtitle',
        label: 'Track / Theme',
        semanticRole: 'theme',
        originalValue: 'Vibe Coding Lounge · Build & Ship with AI',
        currentValue: 'Vibe Coding Lounge · Build & Ship with AI',
        nodeIds: ['lp-text-04'],
        confidence: 'high',
        bbox: [338, 88, 375, 760],
        style: {
          color: '#CBD5E1',
          bgColor: '#0F172A',
          align: 'left',
          fontWeight: 'normal',
          fontStyleHint: 'sans',
        },
      },
      {
        id: 'event_datetime',
        label: 'Date & Time',
        semanticRole: 'date_time',
        originalValue: '12 DEC 2026 · 09:00 AM – 05:30 PM',
        currentValue: '12 DEC 2026 · 09:00 AM – 05:30 PM',
        nodeIds: ['lp-text-05'],
        confidence: 'high',
        bbox: [702, 88, 735, 780],
        style: {
          color: '#F8FAFC',
          bgColor: '#1E293B',
          align: 'left',
          fontWeight: 'bold',
          fontStyleHint: 'mono',
        },
      },
      {
        id: 'venue',
        label: 'Venue',
        semanticRole: 'venue',
        originalValue: 'Setia SPICE Convention Centre, Penang',
        currentValue: 'Setia SPICE Convention Centre, Penang',
        nodeIds: ['lp-text-06'],
        confidence: 'high',
        bbox: [745, 88, 780, 740],
        style: {
          color: '#94A3B8',
          bgColor: '#1E293B',
          align: 'left',
          fontWeight: 'normal',
          fontStyleHint: 'sans',
        },
      },
      {
        id: 'cta_label',
        label: 'Call to Action',
        semanticRole: 'cta',
        originalValue: 'Reserve Community Pass',
        currentValue: 'Reserve Community Pass',
        nodeIds: ['lp-text-07'],
        confidence: 'high',
        bbox: [845, 88, 906, 500],
        style: {
          color: '#FFFFFF',
          bgColor: '#2563EB',
          align: 'center',
          fontWeight: 'bold',
          fontStyleHint: 'sans',
        },
      },
    ],
    unmappedTextNodes: [],
    fixedIdentityElements: [
      'Deep slate architectural grid background',
      'Stylized Penang Bridge cable pylon vector motif',
      'Cobalt & sky-blue visual hierarchy',
    ],
    warnings: [],
    reconstructedAt: '2026-12-11T00:00:00.000Z',
  },
];
