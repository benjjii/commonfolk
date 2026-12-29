import fitted from './fitted.json' with { type: 'json' }
import type { Metric } from './measures.ts'

export const learners = ['conditional', 'boosted', 'network'] as const
export type Learner = (typeof learners)[number]
export type Engine = Learner | 'resident'
export const titles: Readonly<Record<Engine, string>> = {
  conditional: 'Conditional probabilities',
  boosted: 'Boosted trees',
  network: 'Neural network',
  resident: 'Resident judgment',
}
export const startBand = 5
export const noFeedback = 3
export const band = (share: number): number => Math.ceil(4 * share)
export const compare = (delta: number): number => Math.sign(delta) + 1

/** Columns follow training/fit.py. The games use the standard protocol, never the varied-rules flag. */
function probabilities(
  model: Learner,
  role: Metric,
  previous: number,
  signal: number,
): readonly number[] {
  return fitted.policies[role][model][5 * previous + signal]
}

export function expectedTransfer(model: Learner, previousShare: number, outcome: number): number {
  return probabilities(model, 'sent', band(previousShare), outcome).reduce(
    (sum, p, i) => sum + p * fitted.policies.sent.amounts[i],
    0,
  )
}

export function sampleShare(
  model: Learner,
  role: Metric,
  previous: number,
  signal: number,
  draw: number,
): number {
  const policy = fitted.policies[role]
  const distribution = probabilities(model, role, previous, signal)
  let cumulative = 0
  for (const [i, p] of distribution.entries()) {
    cumulative += p
    if (draw < cumulative) return policy.amounts[i]
  }
  throw new RangeError('No ' + role + ' action for probability draw ' + draw)
}

export function givingShare(draw: number): number {
  return sampleShare('conditional', 'given', startBand, noFeedback, draw)
}
