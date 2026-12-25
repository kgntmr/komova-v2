/**
 * Draw every Komova logo file from one mark.
 *
 * Run `node scripts/rebrand/render-brand-assets.mjs` after changing the mark, or after merging a
 * DeepSeek release that replaced one of these files, then rerun `render:app-icons` in `apps/web`
 * and `render:tray-icon` in `apps/desktop`, which rasterize the tiles written here.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = new URL('../../', import.meta.url)
const sharp = createRequire(new URL('apps/web/package.json', ROOT))('sharp')

const VIOLET = '#8B5CF6'
const CYAN = '#00D4FF'
const TILE = ['#0B071A', '#1A1235']
const STAR = '#F5F0FF'
const INK = { light: '#0F1115', dark: '#F9FAFB' }

/** Paths shared with the React components, so both always draw the same shape. */
const component = name => readFileSync(new URL(`packages/client/ui-primitives/src/client/${name}`, ROOT), 'utf8')
const constant = (source, name) => {
  const value = new RegExp(`${name} = '([^']+)'`).exec(source)?.[1]
  if (value === undefined) throw new Error(`brand assets: ${name} not found`)
  return value
}
const PEAK = constant(component('KomovaMark.tsx'), 'KOMOVA_MARK_PEAK_PATH')
const STAR_PATH = constant(component('KomovaMark.tsx'), 'KOMOVA_MARK_STAR_PATH')
const VIEWBOX = constant(component('KomovaMark.tsx'), 'KOMOVA_MARK_VIEWBOX')
const WORD = constant(component('BrandWordmark.tsx'), 'WORDMARK_PATH')
/** Name artwork box in {@link WORD} units. */
const WORD_WIDTH = 78
const LINE_HEIGHT = 24

const XMLNS = 'xmlns="http://www.w3.org/2000/svg"'
const markGradient = `<linearGradient id="komova-mark" x1="162" y1="388" x2="350" y2="142" gradientUnits="userSpaceOnUse">
<stop stop-color="${VIOLET}"/>
<stop offset="1" stop-color="${CYAN}"/>
</linearGradient>`
const tileGradient = `<linearGradient id="komova-tile" x1="0" y1="0" x2="1" y2="1">
<stop stop-color="${TILE[0]}"/>
<stop offset="1" stop-color="${TILE[1]}"/>
</linearGradient>`
const mark = star => `<path d="${PEAK}" stroke="url(#komova-mark)" stroke-width="62" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${STAR_PATH}" fill="${star}"/>`

/** Bare mark on a transparent background. */
const markSvg = (star, size = 50) =>
  `<svg width="${size}" height="${size}" viewBox="${VIEWBOX}" fill="none" ${XMLNS}>
${mark(star)}
<defs>
${markGradient}
</defs>
</svg>
`

/** Desktop tile; `render-app-icons.ts` and `render-tray-icon.ts` locate its groups by name. */
const tileSvg = ({ size, rx, shadow, transform, glyphId }) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" ${XMLNS}>
${transform === undefined ? '' : `<g transform="${transform}">`}<g id="tile">
${tileRect(rx, `fill="#000" fill-opacity="${shadow}" filter="url(#tile-shadow)"`)}
${tileRect(rx, 'fill="url(#komova-tile)"')}
<g id="${glyphId}"><g transform="translate(40 32) scale(2)">
${mark(STAR)}
</g></g>
</g>${transform === undefined ? '' : '</g>'}
<defs>
<filter id="tile-shadow" x="-8" y="-16" width="1120" height="1136" filterUnits="userSpaceOnUse">
<feOffset dy="8"/>
<feGaussianBlur stdDeviation="20"/>
</filter>
${tileGradient}
${markGradient}
</defs>
</svg>
`
/** The shadow is its own shape: rasterizers quantize the dark gradient when it passes through a filter. */
const tileRect = (rx, paint) =>
  `<rect${rx === undefined ? '' : ` rx="${rx}"`} width="1024" height="1024" transform="translate(40 32)" ${paint}/>`

/** Mark and name side by side at `x`, `y`, `scale` pixels per name unit. */
const lockup = ({ x, y, scale, ink, star = ink }) => `<g transform="translate(${x} ${y}) scale(${scale})">
<g transform="scale(${LINE_HEIGHT / 360}) translate(${VIEWBOX.split(' ').slice(0, 2).map(n => -n).join(' ')})">
${mark(star)}
</g>
<path transform="translate(26 0)" d="${WORD}" fill="${ink}"/>
</g>`
const LOCKUP_WIDTH = 26 + WORD_WIDTH

const lockupSvg = ({ width, height, scale, ink, style = '' }) =>
  `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" ${XMLNS}>
${style}${lockup({ x: (width - LOCKUP_WIDTH * scale) / 2, y: (height - LINE_HEIGHT * scale) / 2, scale, ink })}
<defs>
${markGradient}
</defs>
</svg>
`

/** Rounded tile above the name, for the installer's first page. */
const installerSvg = (ink, density) =>
  `<svg width="${600 * density}" height="${196 * density}" viewBox="0 0 600 196" fill="none" ${XMLNS}>
<g transform="translate(244 14)">${roundedTile(112)}</g>
<path transform="translate(${300 - (WORD_WIDTH * 1.5) / 2} 144) scale(1.5)" d="${WORD}" fill="${ink}"/>
<defs>
${tileGradient}
${markGradient}
</defs>
</svg>`
const roundedTile = edge => `<g transform="scale(${edge / 512})"><rect width="512" height="512" rx="90" fill="url(#komova-tile)"/>
${mark(STAR)}</g>`

const sidebarSvg = `<svg width="164" height="314" viewBox="0 0 164 314" fill="none" ${XMLNS}>
<rect width="164" height="314" fill="#F3F4F6"/>
<g transform="translate(26 88)">${roundedTile(112)}</g>
<defs>
${tileGradient}
${markGradient}
</defs>
</svg>`

/** The 121 by 20 attribution badge at six times its display size. */
const badgeSvg = `<svg width="726" height="120" viewBox="0 0 121 20" fill="none" ${XMLNS}>
<rect width="121" height="20" fill="#555"/>
<rect x="72" width="49" height="20" fill="${VIOLET}"/>
<svg x="4" y="3" width="14" height="14" viewBox="${VIEWBOX}">${mark('#fff')}</svg>
<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="8.6" text-anchor="middle">
<text x="45" y="13.2" textLength="48" lengthAdjust="spacingAndGlyphs">powered by</text>
<text x="96.5" y="13.2" textLength="38" lengthAdjust="spacingAndGlyphs">Komova</text>
</g>
<defs>
${markGradient}
</defs>
</svg>`

const THEMED_INK = `<style>
  :root {
    --kmw-alias-label-primary: ${INK.light};
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --kmw-alias-label-primary: ${INK.dark};
    }
  }
</style>
`

const icon = tileSvg({ size: 1104, shadow: 0.05, glyphId: 'tile-mark' })
const macos = tileSvg({ size: 1024, rx: 230, shadow: 0.05, transform: 'translate(100 100) scale(0.8046875) translate(-40 -32)', glyphId: 'tile-mark' })
const windows = tileSvg({ size: 1024, rx: 192, shadow: 0.05, transform: 'translate(32 32) scale(0.9375) translate(-40 -32)', glyphId: 'tray-glyph' })
const DESKTOP = 'apps/desktop'

const files = {
  [`${DESKTOP}/resources/icon.svg`]: icon,
  [`${DESKTOP}/resources/icon.png`]: { svg: icon },
  [`${DESKTOP}/resources/icon-macos.svg`]: macos,
  [`${DESKTOP}/resources/icon-macos.png`]: { svg: macos },
  [`${DESKTOP}/resources/icon-windows.svg`]: windows,
  [`${DESKTOP}/resources/icon-windows.png`]: { svg: windows },
  [`${DESKTOP}/renderer/assets/welcome-brand.svg`]: lockupSvg({ width: 472, height: 40, scale: 1.4, ink: 'var(--kmw-alias-label-primary)', style: THEMED_INK }),
  [`${DESKTOP}/installer/assets/brand.png`]: { svg: installerSvg(INK.light, 1) },
  [`${DESKTOP}/installer/assets/brand-2x.png`]: { svg: installerSvg(INK.light, 2) },
  [`${DESKTOP}/installer/assets/brand-dark.png`]: { svg: installerSvg(INK.dark, 1) },
  [`${DESKTOP}/installer/assets/brand-dark-2x.png`]: { svg: installerSvg(INK.dark, 2) },
  [`${DESKTOP}/installer/assets/uninstaller-sidebar.png`]: { svg: sidebarSvg, opaque: true },
  'apps/web/public/favicon.svg': markSvg(TILE[1]),
  'apps/web/public/favicon-dark.svg': markSvg(STAR),
  'website/public/favicon.svg': markSvg(VIOLET),
  'website/public/wordmark.svg': lockupSvg({ width: LOCKUP_WIDTH, height: LINE_HEIGHT, scale: 1, ink: 'currentColor' }),
  'packages/experimental/skill-badge/assets/kmv-badge.png': { svg: badgeSvg, opaque: true },
}

for (const [path, content] of Object.entries(files)) {
  const target = fileURLToPath(new URL(path, ROOT))
  if (typeof content === 'string') { writeFileSync(target, content); continue }
  const image = sharp(Buffer.from(content.svg))
  await (content.opaque ? image.flatten({ background: '#fff' }) : image).png().toFile(target)
}
// Preview pictures draw their words as outlines, so the text rules cannot reach them.
const badge = readFileSync(new URL('packages/experimental/skill-badge/assets/kmv-badge.png', ROOT)).toString('base64')
const pictures = {
  'packages/experimental/badge-skill-bundle/docs/preview.svg': svg => svg
    .replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, `data:image/png;base64,${badge}`)
    .replace(/<path transform="translate\(348 155\) scale\(0\.94\)"[^>]*fill="([^"]+)"[^>]*\/>/, '<text x="348" y="155" fill="$1" font-family="Arial,sans-serif" font-size="11">with Komova.</text>'),
  'packages/experimental/cot-translation-bundle/docs/preview.svg': svg => svg
    .replace(/<path d="M52\.7 200\.2[^>]*fill="([^"]+)"[^>]*\/>/, '<text x="50" y="205" fill="$1" font-family="Arial,sans-serif" font-size="11">La prueba falla porque la cookie de</text>')
    .replace(/<path d="M51\.5 215\.4[^>]*fill="([^"]+)"[^>]*\/>/, '<text x="50" y="224" fill="$1" font-family="Arial,sans-serif" font-size="11">sesión caduca antes. Revisa auth.ts.</text>'),
}
for (const [path, edit] of Object.entries(pictures)) {
  const target = fileURLToPath(new URL(path, ROOT))
  writeFileSync(target, edit(readFileSync(target, 'utf8')))
}
console.info(`brand assets: wrote ${String(Object.keys(files).length)} files`)
