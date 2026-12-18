const svgToDataUri = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;

const createAvatarDataUri = (initials: string, from: string, to: string): string =>
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${from}" />
          <stop offset="100%" stop-color="${to}" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="60" fill="url(#g)" />
      <text
        x="60"
        y="68"
        text-anchor="middle"
        font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif"
        font-size="40"
        font-weight="700"
        fill="#ffffff"
      >${initials}</text>
    </svg>
  `);

export const OFFLINE_AVATARS = [
  { id: 1, name: "Lin Chen", designation: "Design Engineer", image: createAvatarDataUri("LC", "#6366f1", "#4338ca") },
  { id: 2, name: "Mei Yu", designation: "Product Designer", image: createAvatarDataUri("MY", "#10b981", "#047857") },
  { id: 3, name: "Zhe Wang", designation: "Frontend Lead", image: createAvatarDataUri("ZW", "#f59e0b", "#d97706") },
  { id: 4, name: "Su Li", designation: "Motion Specialist", image: createAvatarDataUri("SL", "#f43f5e", "#be123c") },
  {
    id: 5,
    name: "Hao Zhou",
    designation: "Extension Architect",
    image: createAvatarDataUri("HZ", "#0ea5e9", "#0369a1")
  }
];

const createPreviewCardDataUri = (title: string, subtitle: string, from: string, to: string): string =>
  svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="520" height="320" viewBox="0 0 520 320">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${from}" />
          <stop offset="100%" stop-color="${to}" />
        </linearGradient>
      </defs>
      <rect width="520" height="320" rx="24" fill="#0f172a" />
      <rect x="20" y="20" width="480" height="170" rx="16" fill="url(#bg)" />
      <circle cx="48" cy="48" r="7" fill="rgba(255,255,255,0.65)" />
      <circle cx="70" cy="48" r="7" fill="rgba(255,255,255,0.45)" />
      <circle cx="92" cy="48" r="7" fill="rgba(255,255,255,0.3)" />
      <rect x="48" y="88" width="220" height="18" rx="9" fill="rgba(255,255,255,0.9)" />
      <rect x="48" y="120" width="150" height="12" rx="6" fill="rgba(255,255,255,0.55)" />
      <text
        x="28"
        y="236"
        font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif"
        font-size="24"
        font-weight="700"
        fill="#f8fafc"
      >${title}</text>
      <text
        x="28"
        y="270"
        font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif"
        font-size="16"
        fill="#94a3b8"
      >${subtitle}</text>
    </svg>
  `);

export const OFFLINE_PREVIEW_CARDS = {
  museum: createPreviewCardDataUri("Breeze Museum", "Curated UI motion &amp; interactive craft", "#6366f1", "#06b6d4"),
  settings: createPreviewCardDataUri(
    "Extension Settings",
    "Offline preview without external requests",
    "#10b981",
    "#0ea5e9"
  )
};
