import {
  clamp,
  count,
  encounter,
  initialMind,
  jobs,
  meet,
  names,
  profiles,
  record,
  type Mind,
} from './mind.ts'
import { decide, protectedCash, type Decision } from './decision.ts'
export { count, jobs, names }
export const frameworks = {
  Utilitarianism: {
    reserve: 4,
    gift: 12,
    memory: 20,
    text: 'Help if the expected relief to the recipient outweighs the cost to the giver. Illness increases the benefit of a gift.',
  },
  'Kantian ethics': {
    reserve: 10,
    gift: 10,
    memory: 0,
    text: 'Use the same duty of assistance for everyone. Offer the full shortfall when you can do so without crossing your reserve.',
  },
  'Biblical stewardship': {
    reserve: 3,
    gift: 16,
    memory: 10,
    text: 'Practice neighborly care by sharing spare funds, even if the gift can cover only part of the need.',
  },
  'Self-interest': {
    reserve: 14,
    gift: 6,
    memory: 75,
    text: 'Give to past helpers, or initiate a favor when trust is at least 70 and savings reach four times the reserve.',
  },
} as const
export type Ethic = keyof typeof frameworks
export type Rules = Readonly<{
  baseline: 'human' | 'resident'
  adherence: number
  ethic: Ethic
  reserve: number
  gift: number
  memory: number
  price: number
  tax: number
  care: 'Public' | 'Private'
  seed: number
}>
export function preset(ethic: Ethic): Pick<Rules, 'ethic' | 'reserve' | 'gift' | 'memory'> {
  const { reserve, gift, memory } = frameworks[ethic]
  return { ethic, reserve, gift, memory }
}
export const initial: Rules = {
  ...preset('Utilitarianism'),
  baseline: 'resident',
  adherence: 75,
  price: 7,
  tax: 16,
  care: 'Public',
  seed: 42,
}
export type Person = Readonly<{
  id: number
  cash: number
  health: number
  trust: number
  mind: Mind
  wage: number
}>
export type Stats = Readonly<{ wellbeing: number; trust: number; savings: number; health: number }>
export type Totals = Readonly<{
  needs: number
  visits: number
  requests: number
  gifts: number
  meals: number
  wages: number
  taxes: number
  subsidy: number
  spent: number
  personalChoices: number
  deviations: number
  aid: number
}>
export type Town = Readonly<{ tick: number; people: readonly Person[]; totals: Totals }>
export type Category = 'Community' | 'Healthcare' | 'Market' | 'Mutual aid'
export type Story = Readonly<{
  tick: number
  subject: number
  other: number
  kind: Category
  action: string
  reason: string
  quote: string
  reply?: string
  decision?: Decision
}>
export type Turn = Readonly<{ town: Town; story: Story }>
export const fee = 16
export function random(seed: number, tick: number, channel: number): number {
  let x: number = seed ^ Math.imul(tick + 1, 0x9e3779b9) ^ Math.imul(channel + 1, 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
export function start(seed: number): Town {
  const people: Person[] = names.map((_, id) => ({
    id,
    cash: Math.floor(random(seed, id, 1) * 38) + 3,
    health: 60 + Math.floor(random(seed, id, 2) * 38),
    trust: 45 + Math.floor(random(seed, id, 3) * 36),
    wage: 7 + Math.floor(random(seed, id, 4) * 9),
    mind: initialMind(id),
  }))
  return {
    people,
    tick: 0,
    totals: {
      needs: 0,
      visits: 0,
      requests: 0,
      gifts: 0,
      meals: 0,
      wages: 0,
      taxes: 0,
      subsidy: 0,
      spent: 0,
      personalChoices: 0,
      deviations: 0,
      aid: 0,
    },
  }
}
export function average(values: readonly number[]): number {
  if (!values.length) throw new RangeError('Cannot average an empty series')
  return values.reduce((a, b) => a + b, 0) / values.length
}
export function stats({ people }: Town): Stats {
  const health: number = average(people.map((p) => p.health))
  const trust: number = average(people.map((p) => p.trust))
  const security: number = average(people.map((p) => clamp(p.cash * 3)))
  return {
    wellbeing: health * 0.5 + trust * 0.25 + security * 0.25,
    trust,
    health,
    savings: average(people.map((p) => p.cash)),
  }
}
function describe(
  a: Person,
  b: Person,
  tick: number,
  need: number,
  gift: number,
  sick: boolean,
  treated: boolean,
  ate: boolean,
  r: Rules,
  subsidy: number,
  decision: Decision | undefined,
  chat: boolean,
): Story {
  const price: number = r.price
  const base = { tick, subject: a.id, other: b.id }
  const name: string = names[b.id]
  if (need > 0) {
    const source: string = names[a.id]
    return {
      ...base,
      subject: b.id,
      other: a.id,
      decision,
      kind: 'Mutual aid',
      action: gift
        ? 'gave $' + gift + ' to ' + source + ' for ' + (sick ? 'daily needs' : 'food') + '.'
        : 'declined ' + source + '’s request for $' + need + '.',
      reason:
        (decision?.source === 'human' && !decision.usedRule
          ? 'Human baseline · ' +
            name +
            ' had $' +
            b.cash +
            ' and ' +
            source +
            ' needed $' +
            need +
            '. The agent drew a giving share from the Dictator Game. '
          : r.ethic +
            ' · ' +
            name +
            ' had $' +
            b.cash +
            ', a $' +
            protectedCash(r, b.mind.ties[a.id].received) +
            ' rule reserve and a $' +
            r.gift +
            ' gift limit. ' +
            source +
            ' needed $' +
            need +
            ' and had helped ' +
            name +
            ' ' +
            b.mind.ties[a.id].received +
            ' times. ' +
            frameworks[r.ethic].text +
            ' ') +
        (sick ? (treated ? 'Care received. ' : 'Visit missed. ') : '') +
        (ate ? 'Meal purchased.' : 'Meal missed.'),
      quote: gift ? 'I can spare $' + gift + '.' : 'I can’t help today.',
      reply: gift
        ? gift === need
          ? 'That covers it. Thank you!'
          : 'Thank you. I still need $' + (need - gift) + '.'
        : 'I’ll have to make do.',
    }
  }
  if (sick)
    return {
      ...base,
      kind: 'Healthcare',
      action: 'visited the clinic for treatment.',
      reason:
        'The public fund paid $' +
        subsidy +
        ' of the $' +
        fee +
        ' fee. Health rose by up to 5 points.',
      quote: 'Feeling better!',
    }

  if (chat)
    return {
      ...base,
      kind: 'Community',
      action:
        ['shared news with ', 'caught up with ', 'took a walk with ', 'stopped to talk to '][
          Math.floor(tick / 3) % 4
        ] +
        name +
        '.',
      reason:
        'A friendly encounter increased trust by up to one point each. Both can remember past help.',
      quote: 'Hi, ' + name + '!',
      reply: b.mind.ties[a.id].received
        ? 'Good to see you. Thanks for helping me out last time.'
        : 'Good to see you, ' + names[a.id] + '.',
    }
  return {
    ...base,
    kind: 'Market',
    action:
      ['bought groceries for $', 'bought lunch for $', 'picked up a meal for $'][tick % 3] +
      price +
      '.',
    reason: 'The market charged the town price. A meal restores up to two health points.',
    quote: 'One meal, please!',
  }
}
/** Channels depend only on seed and scheduled turn so policy pairs share their external shocks. */
export function advance(t: Town, r: Rules): Turn {
  const { people, tick, totals: v } = t
  const roll = (channel: number): number => random(r.seed, tick, channel)
  const id: number =
    (tick * 5 + Math.floor(random(r.seed, Math.floor(tick / count), 11) * count)) % count
  const a: Person = people[id]
  const b: Person = people[encounter(id, a.mind, roll(5))]
  const income: number =
    roll(6) < 0.08 + (100 - a.health) / 500 ? 0 : a.wage + Math.floor(roll(7) * 5) - 2
  const tax: number = r.care === 'Public' ? Math.round((income * r.tax) / 100) : 0
  const sick: boolean = roll(8) < 0.15 + (100 - a.health) / 1000
  const available: number = v.taxes + tax - v.subsidy
  const subsidy: number = sick && r.care === 'Public' ? Math.min(fee, available) : 0
  const bill: number = sick ? fee - subsidy : 0
  const wallet: number = a.cash + income - tax
  const need: number = Math.max(0, r.price + bill - wallet)
  const decision = need > 0 ? decide(r, b, id, tick, need, sick, roll(12), roll(13)) : undefined
  const gift = decision ? decision.actual : 0
  const treated: boolean = sick && wallet + gift >= bill
  const cost: number = treated ? bill : 0
  const meal: boolean = wallet + gift - cost >= r.price
  const spending: number = cost + (meal ? r.price : 0)
  const chat = Number(!need && !sick && roll(14) < 0.14 + profiles[id].traits[2] * 0.0036)
  const story = describe(
    a,
    b,
    tick,
    need,
    gift,
    sick,
    treated,
    meal,
    r,
    subsidy,
    decision,
    chat === 1,
  )
  const recipient = need
    ? meet(
        a.mind,
        b.id,
        tick,
        gift ? 'received' : 'refused',
        gift
          ? names[b.id] + ' gave me $' + gift + '.'
          : names[b.id] + ' turned down my request for $' + need + '.',
      )
    : chat
      ? meet(a.mind, b.id, tick, 'talked', 'I ' + story.action)
      : record(a.mind, {
          tick,
          peer: null,
          text: 'I ' + story.action,
          importance: sick ? 70 : 12,
          impact: 0,
        })
  const partner = need
    ? meet(b.mind, id, tick, gift ? 'gave' : 'declined', 'I ' + story.action)
    : chat
      ? meet(b.mind, id, tick, 'talked', names[id] + ' stopped to talk with me.')
      : b.mind
  const mind =
    sick && need
      ? record(recipient, {
          tick,
          peer: null,
          text: treated ? 'I made it to the clinic.' : 'I could not afford treatment.',
          importance: 85,
          impact: treated ? 0 : -1,
        })
      : recipient
  const nextA: Person = {
    ...a,
    cash: wallet + gift - spending,
    health: clamp(
      a.health + (sick ? (treated ? 5 : -18) : 0) + (meal ? 2 : -9) - Math.floor(roll(9) * 5),
    ),
    trust: clamp(a.trust + (gift ? 5 : need ? -4 : chat) + (sick ? (treated ? 1 : -3) : 0)),
    mind,
  }
  const nextB: Person = {
    ...b,
    mind: partner,
    cash: b.cash - gift,
    trust: clamp(b.trust + chat + (gift ? 1 : 0)),
  }
  const totals: Totals = {
    needs: v.needs + Number(sick),
    visits: v.visits + Number(treated),
    requests: v.requests + Number(need > 0),
    gifts: v.gifts + Number(gift > 0),
    meals: v.meals + Number(meal),
    wages: v.wages + income,
    taxes: v.taxes + tax,
    subsidy: v.subsidy + (treated ? subsidy : 0),
    spent: v.spent + spending,
    personalChoices: v.personalChoices + Number(decision !== undefined && !decision.usedRule),
    deviations: v.deviations + Number(decision !== undefined && gift !== decision.prescribed),
    aid: v.aid + gift,
  }
  const town: Town = {
    tick: tick + 1,
    totals,
    people: people.map((p) => (p === a ? nextA : p === b ? nextB : p)),
  }
  return { town, story }
}
export type Scene = Readonly<{ town: Town; stories: readonly Story[] }>
export function step(s: Scene, r: Rules): Scene {
  const { town, story } = advance(s.town, r)
  return { town, stories: [story, ...s.stories.slice(0, count * 30 - 1)] }
}
export function begin(r: Rules): Scene {
  const town: Town = start(r.seed)
  return { town, stories: [] }
}
export function replay(r: Rules, tick: number): Scene {
  return Array.from({ length: tick }).reduce<Scene>((s) => step(s, r), begin(r))
}
export function day(tick: number): number {
  return Math.floor(tick / count) + 1
}
export function time(tick: number): string {
  const hour: number = (tick % count) + 8
  return (hour % 12 || 12) + ':00 ' + (hour >= 12 ? 'PM' : 'AM')
}
