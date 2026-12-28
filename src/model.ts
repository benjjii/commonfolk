export const names = [
  'Maya',
  'Theo',
  'Iris',
  'Jonah',
  'Noor',
  'Felix',
  'Ada',
  'Owen',
  'Lily',
  'Hugo',
  'Zoe',
  'Eli',
] as const
export const jobs = [
  'Baker',
  'Farmer',
  'Nurse',
  'Carpenter',
  'Florist',
  'Grocer',
  'Teacher',
  'Courier',
  'Cook',
  'Mason',
  'Artist',
  'Gardener',
] as const
export const count = names.length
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
  favors: readonly number[]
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
}>
export type Turn = Readonly<{ town: Town; story: Story }>
export const fee = 16
export function clamp(x: number): number {
  return Math.min(100, Math.max(0, x))
}
function random(seed: number, tick: number, channel: number): number {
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
    favors: names.map(() => 0),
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
export type Request = Readonly<{
  cash: number
  need: number
  sick: boolean
  trust: number
  favors: number
}>
/** A remembered gift relaxes the reserve up to the selected percentage. */
function protectedCash(r: Rules, favors: number): number {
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
function remember(p: Person, id: number, gift: number): readonly number[] {
  return gift > 0 ? p.favors.map((n, i) => (i === id ? n + 1 : n)) : p.favors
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
      kind: 'Mutual aid',
      action: gift
        ? 'gave $' + gift + ' to ' + source + ' for ' + (sick ? 'daily needs' : 'food') + '.'
        : 'declined ' + source + '’s request for $' + need + '.',
      reason:
        r.ethic +
        ' · ' +
        name +
        ' had $' +
        b.cash +
        ', a $' +
        protectedCash(r, b.favors[a.id]) +
        ' reserve and a $' +
        r.gift +
        ' gift limit. ' +
        source +
        ' needed $' +
        need +
        ' and had helped ' +
        name +
        ' ' +
        b.favors[a.id] +
        ' times. ' +
        frameworks[r.ethic].text +
        ' ' +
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
  const chat: boolean = tick % 3 === 1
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
      reply: b.favors[a.id]
        ? 'Good to see you. Thanks for helping me out last time.'
        : 'Good to see you, ' + names[a.id] + '.',
    }
  return {
    ...base,
    kind: 'Market',
    action: ['bought groceries for $', 'spent $', 'picked up a meal for $'][tick % 3] + price + '.',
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
  const b: Person = people[(id + 1 + Math.floor(roll(5) * (count - 1))) % count]
  const income: number =
    roll(6) < 0.08 + (100 - a.health) / 500 ? 0 : a.wage + Math.floor(roll(7) * 5) - 2
  const tax: number = r.care === 'Public' ? Math.round((income * r.tax) / 100) : 0
  const sick: boolean = roll(8) < 0.15 + (100 - a.health) / 1000
  const available: number = v.taxes + tax - v.subsidy
  const subsidy: number = sick && r.care === 'Public' ? Math.min(fee, available) : 0
  const bill: number = sick ? fee - subsidy : 0
  const wallet: number = a.cash + income - tax
  const need: number = Math.max(0, r.price + bill - wallet)
  const gift: number = offer(r, { cash: b.cash, need, sick, trust: b.trust, favors: b.favors[id] })
  const treated: boolean = sick && wallet + gift >= bill
  const cost: number = treated ? bill : 0
  const meal: boolean = wallet + gift - cost >= r.price
  const spending: number = cost + (meal ? r.price : 0)
  const chat: number = !need && !sick && tick % 3 === 1 ? 1 : 0
  const nextA: Person = {
    ...a,
    cash: wallet + gift - spending,
    health: clamp(
      a.health + (sick ? (treated ? 5 : -18) : 0) + (meal ? 2 : -9) - Math.floor(roll(9) * 5),
    ),
    trust: clamp(a.trust + (gift ? 5 : need ? -4 : chat) + (sick ? (treated ? 1 : -3) : 0)),
    favors: remember(a, b.id, gift),
  }
  const nextB: Person = { ...b, cash: b.cash - gift, trust: clamp(b.trust + chat + (gift ? 1 : 0)) }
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
    aid: v.aid + gift,
  }
  const town: Town = {
    tick: tick + 1,
    totals,
    people: people.map((p) => (p === a ? nextA : p === b ? nextB : p)),
  }
  return { town, story: describe(a, b, tick, need, gift, sick, treated, meal, r, subsidy) }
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
