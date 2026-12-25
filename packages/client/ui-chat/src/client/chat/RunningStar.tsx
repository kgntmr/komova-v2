/** Twinkling star from the Komova mark for the running Chat status. */
import css from './ChatView.module.css'

/** The mark's four-pointed star, filling a 16-unit box. */
const STAR_PATH = 'M8 1C9.05 4.15 11.85 6.95 15 8C11.85 9.05 9.05 11.85 8 15C6.95 11.85 4.15 9.05 1 8C4.15 6.95 6.95 4.15 8 1Z'

/**
 * Render the running star; reduced motion keeps it still.
 * @returns the decorative status icon.
 */
export function RunningStar() {
  return (
    <span className={css.runningIcon} aria-hidden="true">
      <svg className={css.runningStar} width="100%" height="100%" viewBox="0 0 16 16" fill="none">
        <path d={STAR_PATH} fill="currentColor" />
      </svg>
    </span>
  )
}
