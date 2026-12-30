// What the info sheet of an agent says of its session, worked out apart
// from drawing it: tested in Node.

import type { SessionWork } from '@/protocol';

/** A session's work in sum. */
export interface WorkSum {
  /** When it began, in milliseconds since 1970; none before its first prompt. */
  started?: number;
  /** How long the agent worked, in milliseconds: its waits for the user left out. */
  worked: number;
  /** How many times it set to work. */
  turns: number;
  /** What the models read, written to a cache or not. */
  input: number;
  /** What the models read again from a cache. */
  cached: number;
  /** What they wrote, their thinking included. */
  output: number;
  /** What the tokens cost at list prices, in millionths of a dollar, as floon priced them. */
  cost: number;
  /** Whether floon priced any of them, and whether it priced them all. */
  priced: boolean;
  complete: boolean;
}

export function sumOf(work: SessionWork): WorkSum {
  const sum: WorkSum = { worked: 0, turns: 0, input: 0, cached: 0, output: 0, cost: 0, priced: false, complete: true };
  const first = work.stretches[0]?.began ?? work.begun?.at;
  if (first !== undefined) sum.started = first;
  for (const stretch of work.stretches) {
    sum.worked += Math.max(0, stretch.ended - stretch.began);
    if (stretch.prompt) sum.turns += 1;
    for (const tokens of stretch.tokens) {
      sum.input += tokens.input + tokens.cache_write;
      sum.cached += tokens.cache_read;
      sum.output += tokens.output;
      if (tokens.cost == null) {
        sum.complete = false;
      } else {
        sum.cost += tokens.cost;
        sum.priced = true;
      }
    }
  }
  return sum;
}

/** Millionths of a dollar in dollars and cents: $0.04, $1,184.00, and < $0.01 for less. */
export function dollars(millionths: number): string {
  if (millionths > 0 && millionths < 10_000) return '< $0.01';
  const [whole = '0', cents] = (millionths / 1e6).toFixed(2).split('.');
  return `$${whole.replace(/\B(?=(\d{3})+$)/g, ',')}.${cents}`;
}

/** A count as people read it at a glance: 950, 13.5k, 1.2M. */
export function compact(count: number): string {
  if (count < 1000) return String(count);
  if (count < 1_000_000) return `${trim(count / 1000)}k`;
  return `${trim(count / 1_000_000)}M`;
}

/** One decimal below 10, none above: 1.2k, 13k. */
function trim(value: number): string {
  return value < 10 ? String(Math.round(value * 10) / 10) : String(Math.round(value));
}

/** How long `ms` lasted: 27 s, 12 min, 1 h 5 min. */
export function lasted(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${minutes / 60} h`;
}
