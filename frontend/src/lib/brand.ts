/**
 * Per-business branding. A business's theme only sets CSS variables; no booking, auth or
 * tenancy code reads it. Matches the backend `Theme` schema (app/schemas/owner.py).
 */

export type BrandFont = 'inter' | 'manrope' | 'dm-sans' | 'playfair' | 'poppins'
export type BrandStyle = 'clinic' | 'salon' | 'wellness'

export interface Theme {
  primary: string
  accent: string
  font: BrandFont
  logo_url: string | null
  style: BrandStyle
}

export const DEFAULT_THEME: Theme = {
  primary: '#0F766E',
  accent: '#F59E0B',
  font: 'inter',
  logo_url: null,
  style: 'salon',
}

const FONT_FAMILY: Record<BrandFont, { css: string; google: string | null }> = {
  inter: { css: '"Inter", system-ui, sans-serif', google: 'Inter:wght@600;700' },
  manrope: { css: '"Manrope", system-ui, sans-serif', google: 'Manrope:wght@600;700' },
  'dm-sans': { css: '"DM Sans", system-ui, sans-serif', google: null }, // already loaded
  playfair: { css: '"Playfair Display", Georgia, serif', google: 'Playfair+Display:wght@600;700' },
  poppins: { css: '"Poppins", system-ui, sans-serif', google: 'Poppins:wght@600;700' },
}

// --- colour maths: keep the brand hue readable as text and on buttons ------------------------

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Darken a colour step by step until it reaches 4.5:1 on white (WCAG AA for text). */
export function readableOnWhite(hex: string): string {
  let rgb = hexToRgb(hex)
  for (let i = 0; i < 20 && contrast(rgbToHex(rgb), '#FFFFFF') < 4.5; i++) {
    rgb = rgb.map((v) => v * 0.9) as [number, number, number]
  }
  return rgbToHex(rgb)
}

// --- the custom pointer: a small clock face in the brand hue ---------------------------------

function cursorUrl(stroke: string, fill: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">` +
    `<circle cx="12" cy="12" r="8.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` +
    `<path d="M12 7.5V12l3 2" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>` +
    `</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12`
}

// --- apply ----------------------------------------------------------------------------------

const loadedFonts = new Set<string>()

function loadFont(font: BrandFont): void {
  const spec = FONT_FAMILY[font].google
  if (!spec || loadedFonts.has(spec) || typeof document === 'undefined') return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${spec}&display=swap`
  document.head.appendChild(link)
  loadedFonts.add(spec)
}

export function brandVariables(theme: Theme): Record<string, string> {
  const accent = readableOnWhite(theme.primary)
  return {
    '--accent': accent,
    '--brand-font': FONT_FAMILY[theme.font].css,
    '--cursor': `${cursorUrl(accent, 'rgba(255,255,255,0.85)')}, auto`,
    '--cursor-hover': `${cursorUrl(accent, accent + '33')}, pointer`,
  }
}

export function applyBrand(theme: Theme, root: HTMLElement = document.documentElement): void {
  for (const [key, value] of Object.entries(brandVariables(theme))) {
    root.style.setProperty(key, value)
  }
  loadFont(theme.font)
}
