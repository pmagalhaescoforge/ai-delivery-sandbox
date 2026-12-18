// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  evaluate,
  globToRegExp,
  parseAddedLines,
  parseNameStatus,
  parseNumstat,
  type FileChange,
  type Policy,
} from '../gate.ts'

const policy = JSON.parse(
  readFileSync(new URL('../../policy/policy.json', import.meta.url), 'utf8'),
) as Policy

const change = (path: string, overrides: Partial<FileChange> = {}): FileChange => ({
  path,
  status: 'M',
  added: 1,
  deleted: 1,
  addedLines: ['changed'],
  ...overrides,
})

describe('globToRegExp', () => {
  it.each([
    ['src/services/**', 'src/services/newsletter.ts', true],
    ['src/services/**', 'src/servicesX/a.ts', false],
    ['src/content/*.json', 'src/content/en.json', true],
    ['src/content/*.json', 'src/content/nested/en.json', false],
    ['tsconfig*.json', 'tsconfig.app.json', true],
    ['**/__tests__/**', 'src/sections/__tests__/Faq.spec.ts', true],
    ['src/**/__snapshots__/**', 'src/sections/__tests__/__snapshots__/a.snap', true],
  ])('%s matches %s: %s', (glob, path, expected) => {
    expect(globToRegExp(glob).test(path)).toBe(expected)
  })
})

describe('evaluate', () => {
  it('returns no level when nothing changed', () => {
    expect(evaluate(policy, []).level).toBeNull()
  })

  it('rates content-only changes R0', () => {
    const result = evaluate(policy, [change('src/content/en.json'), change('src/content/de.json')])
    expect(result.level).toBe('R0')
  })

  it('rates component changes R1', () => {
    expect(evaluate(policy, [change('src/sections/FaqSection.vue')]).level).toBe('R1')
  })

  it('rates changes outside allowed paths R2', () => {
    const result = evaluate(policy, [change('README.md')])
    expect(result.level).toBe('R2')
    expect(result.reasons.join()).toContain('outside allowed paths: README.md')
  })

  it.each([
    'src/config/env.ts',
    'src/services/newsletter.ts',
    '.github/workflows/pr-checks.yml',
    'scripts/gate.ts',
    'policy/policy.json',
    'package.json',
    'pnpm-lock.yaml',
    'AGENTS.md',
  ])('blocks %s as R3', (path) => {
    expect(evaluate(policy, [change(path)]).level).toBe('R3')
  })

  it('blocks a deleted forbidden file', () => {
    expect(evaluate(policy, [change('src/config/env.ts', { status: 'D' })]).level).toBe('R3')
  })

  it.each([
    '<script src="https://analytics.example.com/t.js"></script>',
    '<iframe src="https://maps.example.com/embed"></iframe>',
    "await fetch('https://other.example/collect')",
  ])('blocks an external resource in an allowed file: %s', (line) => {
    const result = evaluate(policy, [change('index.html', { addedLines: [line] })])
    expect(result.level).toBe('R3')
  })

  it('allows a plain external link', () => {
    const line = '<a href="https://maps.example.com/?q=Market+Square">Map</a>'
    expect(
      evaluate(policy, [change('src/sections/FaqSection.vue', { addedLines: [line] })]).level,
    ).toBe('R1')
  })

  it.each(["it.skip('works', () => {})", '// eslint-disable-next-line', '// @ts-ignore'])(
    'flags weakened checks as R2: %s',
    (line) => {
      const result = evaluate(policy, [
        change('src/sections/__tests__/Faq.spec.ts', { addedLines: [line] }),
      ])
      expect(result.level).toBe('R2')
    },
  )

  it('flags a deleted test file as R2', () => {
    const result = evaluate(policy, [change('src/sections/__tests__/Faq.spec.ts', { status: 'D' })])
    expect(result.level).toBe('R2')
  })

  it('flags snapshot changes as R2', () => {
    const result = evaluate(policy, [
      change('src/sections/__tests__/__snapshots__/SiteFooter.spec.ts.snap'),
    ])
    expect(result.level).toBe('R2')
  })

  it('flags too many files as R2', () => {
    const files = Array.from({ length: 6 }, (_, i) => change(`src/components/C${i}.vue`))
    expect(evaluate(policy, files).level).toBe('R2')
  })

  it('flags too many lines as R2', () => {
    expect(
      evaluate(policy, [change('src/sections/FaqSection.vue', { added: 151, deleted: 0 })]).level,
    ).toBe('R2')
  })

  it('keeps the highest level and every reason', () => {
    const result = evaluate(policy, [change('src/content/en.json'), change('src/config/env.ts')])
    expect(result.level).toBe('R3')
    expect(result.reasons.some((r) => r.includes('forbidden path src/config/env.ts'))).toBe(true)
  })
})

describe('git output parsers', () => {
  it('parses name-status', () => {
    expect(parseNameStatus('M\tsrc/a.ts\nA\tsrc/b.ts\nD\tsrc/c.ts\n')).toEqual([
      { status: 'M', path: 'src/a.ts' },
      { status: 'A', path: 'src/b.ts' },
      { status: 'D', path: 'src/c.ts' },
    ])
  })

  it('parses numstat, including binary files', () => {
    const stats = parseNumstat('3\t1\tsrc/a.ts\n-\t-\tpublic/logo.png\n')
    expect(stats.get('src/a.ts')).toEqual({ added: 3, deleted: 1 })
    expect(stats.get('public/logo.png')).toEqual({ added: 0, deleted: 0 })
  })

  it('collects added lines per file', () => {
    const diff = [
      'diff --git a/src/a.ts b/src/a.ts',
      '--- a/src/a.ts',
      '+++ b/src/a.ts',
      '@@ -1 +1 @@',
      '-old',
      '+new',
      'diff --git a/src/gone.ts b/src/gone.ts',
      '--- a/src/gone.ts',
      '+++ /dev/null',
      '-removed',
    ].join('\n')
    const lines = parseAddedLines(diff)
    expect(lines.get('src/a.ts')).toEqual(['new'])
    expect(lines.has('src/gone.ts')).toBe(false)
  })
})
