import { describe, expect, it } from 'vitest'
import { content, locales } from '..'

const en = content.en

describe('content', () => {
  it.each(locales.map((l) => l.code))('%s has the same sections as en', (code) => {
    expect(Object.keys(content[code]).sort()).toEqual(Object.keys(en).sort())
  })

  it.each(locales.map((l) => l.code))('%s has the same navigation targets as en', (code) => {
    expect(content[code].nav.links.map((l) => l.href)).toEqual(en.nav.links.map((l) => l.href))
  })

  it.each(locales.map((l) => l.code))('%s has the same schedule shape as en', (code) => {
    expect(content[code].schedule.days.map((d) => d.items.length)).toEqual(
      en.schedule.days.map((d) => d.items.length),
    )
  })
})
