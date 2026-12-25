/** FileTypeIcon's default per-category palette as CSS text. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { CodeFileType, FileType } from '@komova/kmv-client-ui-primitives/client'

const css = readFileSync(fileURLToPath(new URL('../src/client/FileTypeIcon.module.css', import.meta.url)), 'utf8')

type TraditionalFileType = Exclude<FileType, CodeFileType>

const TYPE_COLORS: Readonly<Record<TraditionalFileType, string>> = {
  code: 'var(--kmw-static-komova-500)',
  excel: 'var(--kmw-static-green-500)',
  folder: 'var(--kmw-static-amber-400)',
  html: 'var(--kmw-static-komova-500)',
  image: 'var(--kmv-file-type-violet)',
  markdown: 'var(--kmw-static-komova-500)',
  other: 'var(--kmw-static-neutral-bluish-300)',
  pdf: 'var(--kmw-static-red-600)',
  ppt: 'var(--kmw-static-amber-500)',
  video: 'var(--kmv-file-type-violet)',
  word: 'var(--kmw-static-komova-450)',
}

describe('FileTypeIcon.module.css', () => {
  it.each(Object.entries(TYPE_COLORS) as [TraditionalFileType, string][])(
    '%s has its own default color',
    (type, color) => {
      const rule = css.match(new RegExp(`\\.${type}\\s*\\{([^}]*)\\}`))?.[1]
      expect(rule).toContain(`--kmv-file-type-default-color: ${color}`)
    },
  )

  it('keeps one caller override and the supplied violet in named variables', () => {
    expect(css).toContain('color: var(--kmv-file-type-icon-color, var(--kmv-file-type-default-color))')
    expect(css).toContain('--kmv-file-type-violet: rgb(139, 118, 246)')
  })
})
