import { band, compare, noFeedback, sampleShare, startBand, type Engine } from './baseline.ts'
import type { Metric } from './measures.ts'
import { socialFactors, willingness } from './decision.ts'
import { count, random, type Ethic, type Rules } from './model.ts'
import { returns, summarize, type Summary } from './measures.ts'

export type Plan = Pick<Rules, 'ethic' | 'seed' | 'adherence'> &
  Readonly<{ sessions: number; engine: Engine }>
type Choice = Readonly<{ id: number; amount: number; basis: 'rule' | Engine; payoff: number }>
type Context = Readonly<{ role: Metric; budget: number; previous: number; signal: number }>
type TrustRound = Readonly<{ sender: Choice; receiver: Choice }>
type Session = Readonly<{
  dictator: Choice
  recipient: Readonly<{ id: number; payoff: number }>
  trust: readonly TrustRound[]
  publicGoods: readonly (readonly Choice[])[]
}>
export type Report = Readonly<{ plan: Plan; summary: Summary; sessions: readonly Session[] }>

// These are explicit lab assumptions. The village's dollar limits have no equivalent in COP.
type Policy = Readonly<{ gift: number; send: number; repayMultiple: number; contribute: number }>
export const policies: Readonly<Record<Ethic, Policy>> = {
  Utilitarianism: { gift: 30000, send: 3000, repayMultiple: 2, contribute: 1500 },
  'Kantian ethics': { gift: 30000, send: 1500, repayMultiple: 1, contribute: 750 },
  'Biblical stewardship': { gift: 30000, send: 1500, repayMultiple: 2, contribute: 750 },
  'Self-interest': { gift: 0, send: 0, repayMultiple: 0, contribute: 0 },
}

function session(plan: Plan, index: number): Session {
  const policy = policies[plan.ethic]
  const draw = (channel: number): number => random(plan.seed, index, channel)
  function group(channel: number, size: number): number[] {
    const available = Array.from({ length: count }, (_, i) => i)
    return Array.from(
      { length: size },
      (_, i) => available.splice(Math.floor(draw(channel + i) * available.length), 1)[0],
    )
  }

  // Separate random channels keep partner selection and draws paired across policies.
  function decide(
    id: number,
    channel: number,
    prescribed: number,
    limit: number,
    trust: number,
    obligation: number,
    context: Context,
  ): Omit<Choice, 'payoff'> {
    if (draw(channel) * 100 < plan.adherence) return { id, amount: prescribed, basis: 'rule' }
    if (plan.engine !== 'resident') {
      const { role, previous, signal, budget } = context
      const share = sampleShare(plan.engine, role, previous, signal, draw(channel + 1))
      return { id, amount: Math.round(share * budget), basis: plan.engine }
    }
    const chance = willingness(socialFactors(id, { trust, affection: 50, obligation }))
    const amount = draw(channel + 1) * 100 < chance ? Math.ceil(draw(channel + 2) * limit) : 0
    return { id, amount, basis: 'resident' }
  }

  const [giver, recipient] = group(0, 2)
  const gift = decide(giver, 10, policy.gift, 60000, 50, 0, {
    role: 'given',
    previous: startBand,
    signal: noFeedback,
    budget: 60000,
  })

  const [sender, receiver] = group(2, 2)
  const trust: TrustRound[] = []
  let confidence = 50
  for (let round = 0; round < 5; round++) {
    const channel = 20 + round * 6
    const last = trust.at(-1)
    const send = decide(sender, channel, policy.send, 3000, confidence, 0, {
      role: 'sent',
      previous: last ? band(last.sender.amount / 3000) : startBand,
      signal: last ? compare(last.receiver.amount - last.sender.amount) : noFeedback,
      budget: 3000,
    })
    const s = send.amount
    // Equal final payoffs require a return of 2s. The personal cap adds up to s from the receiver's stake.
    const back = decide(
      receiver,
      channel + 3,
      policy.repayMultiple * s,
      4 * s,
      50,
      (100 * s) / 3000,
      {
        role: 'returned',
        previous: last ? band(last.receiver.amount / (3000 + 3 * last.sender.amount)) : startBand,
        signal: band(s / 3000),
        budget: 3000 + 3 * s,
      },
    )
    trust.push({
      sender: { ...send, payoff: 3000 - s + back.amount },
      receiver: { ...back, payoff: 3000 + 3 * s - back.amount },
    })
    if (s > 0) confidence = Math.min(100, (50 * back.amount) / s)
  }

  const players = group(4, 5)
  const publicGoods: Choice[][] = []
  let trustInGroup = players.map(() => 50)
  for (let round = 0; round < 15; round++) {
    const prior = publicGoods.at(-1)
    const previousPool = prior?.reduce((sum, c) => sum + c.amount, 0)
    const contributions = players.map((id, i) =>
      decide(id, 50 + round * 15 + i * 3, policy.contribute, 1500, trustInGroup[i], 0, {
        role: 'contributed',
        previous: prior ? band(prior[i].amount / 1500) : startBand,
        signal:
          prior && previousPool !== undefined
            ? compare(previousPool - 5 * prior[i].amount)
            : noFeedback,
        budget: 1500,
      }),
    )
    const pot = contributions.reduce((sum, c) => sum + c.amount, 0)
    publicGoods.push(contributions.map((c) => ({ ...c, payoff: 1500 - c.amount + (2 * pot) / 5 })))
    trustInGroup = contributions.map((c) => (100 * (pot - c.amount)) / (4 * 1500))
  }
  return {
    dictator: { ...gift, payoff: 60000 - gift.amount },
    recipient: { id: recipient, payoff: gift.amount },
    trust,
    publicGoods,
  }
}

export function runGames(plan: Plan): Report {
  if (!Number.isInteger(plan.sessions) || plan.sessions < 1 || plan.sessions > 1000)
    throw new RangeError('Expected 1 to 1000 game sessions')
  if (!Number.isInteger(plan.seed) || plan.seed < 0 || plan.seed > 999999)
    throw new RangeError('Expected a seed from 0 to 999999')
  if (!Number.isInteger(plan.adherence) || plan.adherence < 0 || plan.adherence > 100)
    throw new RangeError('Expected adherence from 0 to 100')
  const sessions = Array.from({ length: plan.sessions }, (_, i) => session(plan, i))
  const trust = sessions.flatMap((s) => s.trust)
  const summary = summarize({
    given: sessions.map((s) => s.dictator.amount / 60000),
    sent: trust.map((r) => r.sender.amount / 3000),
    returned: trust.flatMap((r) => returns(r.sender.amount, r.receiver.amount)),
    contributed: sessions.flatMap((s) =>
      s.publicGoods.flatMap((round) => round.map((c) => c.amount / 1500)),
    ),
  })
  return { plan, summary, sessions }
}
