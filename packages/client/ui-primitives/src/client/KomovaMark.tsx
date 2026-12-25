import { useId } from 'react'
import type { IconProps } from './icons/props.ts'

/** Square viewBox around the mark, in the 512-unit space of the Komova logo. */
export const KOMOVA_MARK_VIEWBOX = '76 85 360 360'

/** The mark's peaked stroke, 62 units wide with round caps and joins. */
export const KOMOVA_MARK_PEAK_PATH = 'M162 388L256 142L350 388'

/** The four-pointed star below the peak. */
export const KOMOVA_MARK_STAR_PATH = 'M256 280C259.9 291.7 270.3 302.1 282 306C270.3 309.9 259.9 320.3 256 332C252.1 320.3 241.7 309.9 230 306C241.7 302.1 252.1 291.7 256 280Z'

/**
 * Render the Komova mark: the violet-to-cyan peak, with its star in the current text color.
 * @param props.size - edge in px (default 24).
 * @param props.className - extra class for layout placement.
 * @returns the logo svg (aria-hidden; pair with the wordmark for accessibility).
 */
export function KomovaMark({ size = 24, className }: IconProps) {
  const gradient = useId()
  return (
    <svg width={size} height={size} className={className} viewBox={KOMOVA_MARK_VIEWBOX} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="162" y1="388" x2="350" y2="142" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#00D4FF" />
        </linearGradient>
      </defs>
      <path d={KOMOVA_MARK_PEAK_PATH} stroke={`url(#${gradient})`} strokeWidth="62" strokeLinecap="round" strokeLinejoin="round" />
      <path d={KOMOVA_MARK_STAR_PATH} fill="currentColor" />
    </svg>
  )
}
