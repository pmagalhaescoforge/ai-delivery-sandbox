import { readFileSync, writeFileSync } from 'node:fs'
import { ticketFromIssueEvent } from './ticket.ts'

const [eventPath, outPath] = process.argv.slice(2)
if (!eventPath || !outPath) {
  console.error('usage: node scripts/ticket-cli.ts <github-event.json> <out.json>')
  process.exit(2)
}

const ticket = ticketFromIssueEvent(JSON.parse(readFileSync(eventPath, 'utf8')))
writeFileSync(outPath, JSON.stringify(ticket, null, 2))
console.log(`Ticket ${ticket.id}: ${ticket.title}`)
