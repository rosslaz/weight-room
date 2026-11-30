// Small stroke icons, drawn to match the marker-on-whiteboard look.
const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const IconBoard = () => (
  <svg {...base}>
    <rect x="3" y="4" width="18" height="13" rx="1.5" />
    <path d="M7 9h6M7 12.5h9M9 21l3-4 3 4" />
  </svg>
)

export const IconHistory = () => (
  <svg {...base}>
    <path d="M4 19V5M4 19h16" />
    <path d="M7.5 15l3.5-4 3 2.5 5-6" />
  </svg>
)

export const IconWrench = () => (
  <svg {...base}>
    <path d="M14.5 5.5a4 4 0 0 0-5.3 5.1L4 15.8 6.2 18l5.2-5.2a4 4 0 0 0 5.1-5.3l-2.3 2.3-2-.5-.5-2z" />
  </svg>
)

export const IconAccount = () => (
  <svg {...base}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 20c1.2-3.5 4-5 7-5s5.8 1.5 7 5" />
  </svg>
)

export const IconCheck = () => (
  <svg {...base} strokeWidth={2.6}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export const IconChevronLeft = () => (
  <svg {...base}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
)

export const IconChevronRight = () => (
  <svg {...base}>
    <path d="M9 5l7 7-7 7" />
  </svg>
)

export const IconX = () => (
  <svg {...base}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

export const IconUp = () => (
  <svg {...base}>
    <path d="M6 15l6-6 6 6" />
  </svg>
)

export const IconDown = () => (
  <svg {...base}>
    <path d="M6 9l6 6 6-6" />
  </svg>
)

// Browser buttons named in the home-screen directions, drawn small and inline with the text.
export const IconShare = () => (
  <svg {...base} className="inline-icon">
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" />
  </svg>
)

export const IconDots = () => (
  <svg {...base} className="inline-icon" fill="currentColor" stroke="none">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
)

export const IconKebab = () => (
  <svg {...base} className="inline-icon" fill="currentColor" stroke="none">
    <circle cx="12" cy="5" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="12" cy="19" r="2" />
  </svg>
)

export const IconMenu = () => (
  <svg {...base} className="inline-icon">
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)

export const IconAddSquare = () => (
  <svg {...base} className="inline-icon">
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M12 8v8M8 12h8" />
  </svg>
)

export const IconLink = () => (
  <svg {...base}>
    <path d="M10 14a4 4 0 0 0 5.7.3l3-3a4 4 0 0 0-5.7-5.6l-1.2 1.1" />
    <path d="M14 10a4 4 0 0 0-5.7-.3l-3 3a4 4 0 0 0 5.7 5.6l1.1-1.1" />
  </svg>
)
