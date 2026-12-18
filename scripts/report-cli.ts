import { existsSync, readFileSync } from 'node:fs'
import type { GateResult } from './gate.ts'
import {
  buildIssueComment,
  buildPrBody,
  decide,
  parseAgentResult,
  parseChecks,
  type Outcome,
} from './report.ts'
import type { Ticket } from './ticket.ts'

const dir = process.env.AGENT_DIR ?? '.agent'
const read = (name: string) =>
  existsSync(`${dir}/${name}`) ? readFileSync(`${dir}/${name}`, 'utf8') : null
const readJson = <T>(name: string): T | null => {
  const raw = read(name)
  return raw ? (JSON.parse(raw) as T) : null
}

const ticket = readJson<Ticket>('ticket.json')
const result = parseAgentResult(read('result.json'))
const gate = readJson<GateResult>('gate.json')
const checks = parseChecks(read('checks.txt'))
const leaked = process.env.SECRET_LEAKED === 'true'
const run = {
  model: process.env.AGENT_MODEL ?? 'unknown',
  runUrl: `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`,
}

const { outcome, reason } = decide(result, gate, checks, leaked)

switch (process.argv[2]) {
  case 'outcome':
    process.stdout.write(outcome)
    break
  case 'level':
    process.stdout.write(gate?.level ?? '')
    break
  case 'pr-body':
    if (!ticket || !result || !gate) throw new Error('missing ticket, result or gate')
    process.stdout.write(buildPrBody(ticket, result, gate, checks, outcome, run))
    break
  case 'comment':
    process.stdout.write(
      buildIssueComment(
        (process.env.OUTCOME as Outcome | undefined) ?? outcome,
        reason,
        result,
        gate,
        run,
        process.env.PR_URL ?? '',
      ),
    )
    break
  default:
    console.error('usage: node scripts/report-cli.ts outcome|level|pr-body|comment')
    process.exit(2)
}
