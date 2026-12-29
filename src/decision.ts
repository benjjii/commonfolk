import { givingShare } from './baseline.ts'
import { profiles, recall, type Bond, type Episode } from './mind.ts'
import type { Person, Rules } from './model.ts'

export type Request = Readonly<{
  cash: number
  need: number
  sick: boolean
  trust: number
  favors: number
}>
/** A remembered gift relaxes the reserve up to the selected percentage. */
export function protectedCash(r: Rules, favors: number): number {
  return Math.ceil(r.reserve * (1 - (r.memory / 100) * Math.min(1, favors)))
}
export function offer(r: Rules, q: Request): number {
  if (q.need === 0) return 0
  const reserve: number = protectedCash(r, q.favors)
  const amount: number = Math.max(0, Math.min(q.cash - reserve, q.need, r.gift))
  switch (r.ethic) {
    case 'Utilitarianism': {
      const relief: number = ((q.sick ? 1.6 : 1) * amount) / q.need
      const burden: number = (amount / Math.max(1, q.cash)) * (1.5 - q.trust / 100)
      return relief > burden ? amount : 0
    }
    case 'Kantian ethics':
      return amount === q.need ? amount : 0
    case 'Biblical stewardship':
      return amount
    case 'Self-interest':
      return q.favors > 0 || (q.cash >= 4 * r.reserve && q.trust >= 70) ? amount : 0
  }
}

export function socialFactors(
  id: number,
  tie: Pick<Bond, 'trust' | 'affection' | 'obligation'>,
): Readonly<Record<string, number>> {
  const agreeable = profiles[id].traits[3]
  return {
    'Starting tendency': 38,
    Agreeableness: Math.round((agreeable - 50) * 0.42),
    'Trust and affection': Math.round((tie.trust + tie.affection - 100) * 0.24),
    'Sense of obligation': Math.round(tie.obligation * 0.31),
  }
}
export function willingness(reasons: Readonly<Record<string, number>>): number {
  return Math.min(
    98,
    Math.max(
      2,
      Object.values(reasons).reduce((s, n) => s + n, 0),
    ),
  )
}

type Response = Readonly<{ ceiling: number; personal: number; recalled: readonly Episode[] }> &
  (
    | Readonly<{ source: 'human'; share: number }>
    | Readonly<{ source: 'resident'; chance: number; reasons: Readonly<Record<string, number>> }>
  )

function response(
  r: Rules,
  donor: Person,
  peer: number,
  tick: number,
  need: number,
  sick: boolean,
  draw: number,
): Response {
  if (r.baseline === 'human') {
    const share = givingShare(draw)
    const ceiling = Math.min(need, donor.cash)
    return {
      source: 'human',
      share,
      ceiling,
      personal: Math.min(ceiling, Math.round(share * donor.cash)),
      recalled: [],
    }
  }
  const profile = profiles[donor.id]
  const tie = donor.mind.ties[peer]
  const recalled = recall(donor.mind, tick, peer)
  const [, , , , anxiety] = profile.traits
  const shortage = Math.max(0, 1 - donor.cash / profile.target)
  const reasons = {
    ...socialFactors(donor.id, tie),
    'Recalled experiences': recalled.reduce((n, m) => n + m.impact * (m.peer === peer ? 9 : 2), 0),
    Illness: sick ? 18 : 0,
    'Savings goal': -Math.round(
      shortage * (profile.traits[1] * 0.18 + anxiety * 0.13 + profile.dependents * 2),
    ),
    'Personal health': -Math.round((100 - donor.health) * 0.12),
  }

  const chance = willingness(reasons)
  const ceiling = Math.min(need, r.gift, donor.cash)
  return {
    source: 'resident',
    chance,
    reasons,
    ceiling,
    personal: draw * 100 < chance ? ceiling : 0,
    recalled,
  }
}

export type Decision = Response &
  Readonly<{
    before: Readonly<{
      cash: number
      health: number
      trust: number
      relationship: Bond
      illness: boolean
    }>
    prescribed: number
    actual: number
    usedRule: boolean
    draw: number
    adherence: number
    pick: number
    need: number
  }>
/** The rule and the personal response see the same pre-transfer balance and request. */
export function decide(
  r: Rules,
  donor: Person,
  peer: number,
  tick: number,
  need: number,
  sick: boolean,
  pick: number,
  draw: number,
): Decision {
  const tie = donor.mind.ties[peer]
  const prescribed = offer(r, {
    cash: donor.cash,
    trust: donor.trust,
    favors: tie.received,
    need,
    sick,
  })
  const baseline = response(r, donor, peer, tick, need, sick, draw)
  const usedRule = pick * 100 < r.adherence
  return {
    before: {
      cash: donor.cash,
      health: donor.health,
      trust: donor.trust,
      relationship: tie,
      illness: sick,
    },
    prescribed,
    ...baseline,
    actual: usedRule ? prescribed : baseline.personal,
    usedRule,
    draw,
    pick,
    need,
    adherence: r.adherence,
  }
}
