// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { RunningStar } from '../src/client/chat/RunningStar.tsx'

afterEach(cleanup)

it('renders one decorative star in the status color without inline styles', () => {
  const { container } = render(<RunningStar />)
  const icon = container.firstElementChild!
  expect(icon.getAttribute('aria-hidden')).toBe('true')
  const paths = icon.querySelectorAll('svg path')
  expect(paths).toHaveLength(1)
  expect(paths[0]!.getAttribute('fill')).toBe('currentColor')
  expect(container.querySelector('[style]')).toBeNull()
})
