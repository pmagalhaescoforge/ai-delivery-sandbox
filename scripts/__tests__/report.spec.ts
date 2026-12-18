// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GateResult } from '../gate.ts'
import {
  buildIssueComment,
  buildPrBody,
  decide,
  parseAgentResult,
  parseChecks,
  type AgentResult,
} from '../report.ts'
import type { Ticket } from '../ticket.ts'

const result: AgentResult = {
  decision: 'implement',
  summary: 'The FAQ link now scrolls to the questions.',
  acceptance_criteria: ['Clicking FAQ scrolls to the FAQ section'],
  changes: ['src/sections/FaqSection.vue: section id is now "faq"'],
  questions: [],
  notes: [],
  not_verified: ['Real phone'],
}

const gate = (level: GateResult['level'], reasons: string[] = []): GateResult => ({
  level,
  reasons,
  files: ['src/sections/FaqSection.vue'],
  linesChanged: 2,
})

const passing = [{ name: 'test', passed: true }]
const run = { model: 'test-model', runUrl: 'https://example.com/run/1' }

const ticket: Ticket = {
  source: 'github-issue',
  id: '#7',
  number: 7,
  url: 'https://github.com/owner/repo/issues/7',
  title: 'FAQ link in the menu does nothing',
  requester: 'requester',
  team: 'Operations',
  type: 'Something is broken',
  description: 'Clicking FAQ does nothing.',
  currentBehaviour: '',
  expectedResult: '',
  location: '',
  attachments: '',
}

describe('parseAgentResult', () => {
  it('rejects missing, invalid or unknown decisions', () => {
    expect(parseAgentResult(null)).toBeNull()
    expect(parseAgentResult('not json')).toBeNull()
    expect(parseAgentResult('{"decision":"merge"}')).toBeNull()
  })

  it('fills missing lists', () => {
    expect(parseAgentResult('{"decision":"needs_info","questions":["Which form?"]}')).toMatchObject(
      {
        decision: 'needs_info',
        questions: ['Which form?'],
        notes: [],
      },
    )
  })
})

describe('parseChecks', () => {
  it('reads exit codes', () => {
    expect(parseChecks('lint 0\ntest 1\n')).toEqual([
      { name: 'lint', passed: true },
      { name: 'test', passed: false },
    ])
  })
})

describe('decide', () => {
  it('blocks when a secret leaked, whatever else happened', () => {
    expect(decide(result, gate('R0'), passing, true).outcome).toBe('blocked')
  })

  it('fails without a valid agent result', () => {
    expect(decide(null, gate('R1'), passing, false).outcome).toBe('failed')
  })

  it('passes through needs_info and out_of_scope', () => {
    expect(decide({ ...result, decision: 'needs_info' }, gate(null), [], false).outcome).toBe(
      'needs_info',
    )
    expect(decide({ ...result, decision: 'out_of_scope' }, gate(null), [], false).outcome).toBe(
      'out_of_scope',
    )
  })

  it('fails when the agent claims to implement but changed nothing', () => {
    expect(decide(result, gate(null), [], false).outcome).toBe('failed')
  })

  it('blocks R3', () => {
    expect(decide(result, gate('R3'), passing, false).outcome).toBe('blocked')
  })

  it('opens a draft for R2 or failing checks', () => {
    expect(decide(result, gate('R2'), passing, false).outcome).toBe('pr_draft')
    expect(decide(result, gate('R1'), [{ name: 'test', passed: false }], false).outcome).toBe(
      'pr_draft',
    )
  })

  it('opens a PR for R0/R1 with passing checks', () => {
    expect(decide(result, gate('R1'), passing, false).outcome).toBe('pr')
  })
})

describe('buildPrBody', () => {
  it('links the issue and includes risk, checks and run', () => {
    const body = buildPrBody(
      ticket,
      result,
      gate('R1', ['R1: code change in allowed paths']),
      passing,
      'pr',
      run,
    )
    expect(body).toContain('Closes #7')
    expect(body).toContain('## Risk: R1')
    expect(body).toContain('✅ `pnpm test`')
    expect(body).toContain('test-model')
    expect(body).not.toContain('Draft:')
  })

  it('warns on drafts', () => {
    expect(buildPrBody(ticket, result, gate('R2'), passing, 'pr_draft', run)).toContain('Draft:')
  })
})

describe('buildIssueComment', () => {
  it('lists the questions for needs_info', () => {
    const comment = buildIssueComment(
      'needs_info',
      '',
      { ...result, decision: 'needs_info', questions: ['Which form?'] },
      null,
      run,
      '',
    )
    expect(comment).toContain('- Which form?')
  })

  it('links the PR', () => {
    expect(
      buildIssueComment('pr', '', result, gate('R1'), run, 'https://github.com/o/r/pull/8'),
    ).toContain('https://github.com/o/r/pull/8')
  })
})
