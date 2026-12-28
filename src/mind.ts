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
export const dimensions = [
  'Openness',
  'Conscientiousness',
  'Extraversion',
  'Agreeableness',
  'Neuroticism',
] as const
type Profile = Readonly<{
  surname: string
  age: number
  yearsHere: number
  dependents: number
  bio: string
  traits: readonly [
    openness: number,
    conscientiousness: number,
    extraversion: number,
    agreeableness: number,
    neuroticism: number,
  ]
  project: string
  target: number
  friend: number
  origin: string
}>
export const profiles: readonly Profile[] = [
  {
    surname: 'Bennett',
    age: 34,
    yearsHere: 17,
    dependents: 1,
    bio: 'Maya learned to bake on the night shift. She saves a little from every good week for her daughter and her shop.',
    traits: [68, 76, 62, 84, 57],
    project: 'Replace the bakery oven',
    target: 60,
    friend: 1,
    origin: 'Theo brought flour on credit when my oven broke.',
  },
  {
    surname: 'Reed',
    age: 42,
    yearsHere: 42,
    dependents: 2,
    bio: 'A late frost nearly cost Theo the family farm. He plans around bad seasons and trades labor with his neighbors.',
    traits: [41, 90, 37, 59, 67],
    project: 'Build a winter seed reserve',
    target: 72,
    friend: 11,
    origin: 'Eli taught me to rescue the seedlings after a frost.',
  },
  {
    surname: 'Cole',
    age: 29,
    yearsHere: 4,
    dependents: 0,
    bio: 'Iris moved here to staff the clinic. She spends her breaks checking on older neighbors and rarely asks for help.',
    traits: [74, 82, 55, 93, 46],
    project: 'Buy a bicycle for home visits',
    target: 38,
    friend: 6,
    origin: 'Ada lent me a room during my first month at the clinic.',
  },
  {
    surname: 'Silva',
    age: 37,
    yearsHere: 9,
    dependents: 1,
    bio: 'Jonah left a factory job to repair furniture. He would rather lend tools than talk about money.',
    traits: [79, 63, 28, 52, 38],
    project: 'Buy a second workbench',
    target: 54,
    friend: 9,
    origin: 'Hugo and I repaired the market stalls together.',
  },
  {
    surname: 'Rahman',
    age: 26,
    yearsHere: 2,
    dependents: 0,
    bio: 'Noor opened a flower stall after years of traveling. She meets people easily and often trades flowers for sketches.',
    traits: [92, 48, 91, 78, 43],
    project: 'Rent a permanent market stall',
    target: 45,
    friend: 10,
    origin: 'Zoe painted my first sign for a bunch of dahlias.',
  },
  {
    surname: 'Walsh',
    age: 58,
    yearsHere: 27,
    dependents: 1,
    bio: 'Felix keeps the market ledger. He has extended credit through lean winters and remembers who settled up.',
    traits: [32, 95, 58, 43, 61],
    project: 'Repair the market cold room',
    target: 86,
    friend: 0,
    origin: 'Maya paid her flour bill early when the market was struggling.',
  },
  {
    surname: 'Brooks',
    age: 62,
    yearsHere: 38,
    dependents: 0,
    bio: 'Ada has taught two generations in Willowbrook. She keeps her classroom open after hours for quiet reading.',
    traits: [81, 87, 70, 89, 27],
    project: 'Stock a lending library',
    target: 44,
    friend: 2,
    origin: 'Iris stayed late to look after one of my students.',
  },
  {
    surname: 'Grant',
    age: 23,
    yearsHere: 3,
    dependents: 0,
    bio: 'Owen carries parcels between the market and nearby farms. He takes extra routes to meet people.',
    traits: [84, 36, 92, 64, 35],
    project: 'Buy a weatherproof cargo rack',
    target: 32,
    friend: 5,
    origin: 'Felix gave me my first delivery route.',
  },
  {
    surname: 'Park',
    age: 31,
    yearsHere: 11,
    dependents: 2,
    bio: 'Lily shares a kitchen with her sister. A canceled catering order left her wary of making promises too early.',
    traits: [72, 71, 51, 81, 79],
    project: 'Start a community supper fund',
    target: 48,
    friend: 0,
    origin: 'Maya let me use the bakery after closing for a supper.',
  },
  {
    surname: 'Ellis',
    age: 46,
    yearsHere: 14,
    dependents: 3,
    bio: 'Hugo took over a small masonry crew. Work slows in the rain, so he watches his household balance closely.',
    traits: [36, 73, 44, 48, 75],
    project: 'Save for the rainy season',
    target: 94,
    friend: 3,
    origin: 'Jonah built a ramp at my house while I was injured.',
  },
  {
    surname: 'Marin',
    age: 28,
    yearsHere: 6,
    dependents: 0,
    bio: 'Zoe paints shop signs and runs a weekend sketch circle. A good commission often pays for someone else’s supplies.',
    traits: [98, 39, 77, 73, 62],
    project: 'Set up a shared print studio',
    target: 65,
    friend: 4,
    origin: 'Noor introduced me to the other stallholders.',
  },
  {
    surname: 'Stone',
    age: 68,
    yearsHere: 49,
    dependents: 1,
    bio: 'Eli tends the orchard and keeps an old notebook of planting dates. He prefers long friendships to a crowd.',
    traits: [54, 85, 25, 87, 29],
    project: 'Restore the orchard pump',
    target: 52,
    friend: 1,
    origin: 'Theo helped me replant the orchard after a storm.',
  },
]
export type Bond = Readonly<{
  trust: number
  affection: number
  familiarity: number
  obligation: number
  received: number
  meetings: number
}>
export type Episode = Readonly<{
  tick: number
  peer: number | null
  importance: number
  text: string
  impact: number
}>
export type Mind = Readonly<{ ties: readonly Bond[]; memories: readonly Episode[] }>
export const capacity = 24
export function clamp(x: number): number {
  return Math.min(100, Math.max(0, x))
}
export function initialMind(id: number): Mind {
  const p = profiles[id]
  const ties = profiles.map((other, j): Bond => {
    const close = p.friend === j
    const years = Math.min(p.yearsHere, other.yearsHere)
    const familiarity = close ? 82 : Math.min(69, years * 2 + ((id * 11 + j * 7) % 27))
    return {
      trust: Math.round(22 + p.traits[3] * 0.32 + familiarity * 0.37),
      familiarity,
      affection: Math.round(18 + familiarity * 0.58 + p.traits[2] * 0.16),
      obligation: 0,
      received: 0,
      meetings: 0,
    }
  })
  return {
    ties,
    memories: [{ tick: -1, peer: p.friend, importance: 85, text: p.origin, impact: 1 }],
  }
}
/** Roles are one-hot categories. The other identity fields describe background without ranking occupations. */
export function mindVector(id: number): Readonly<Record<string, number>> {
  const p = profiles[id]
  return {
    age: p.age,
    yearsHere: p.yearsHere,
    dependents: p.dependents,
    ...Object.fromEntries(jobs.map((job, i) => ['job_' + job, Number(i === id)])),
    ...Object.fromEntries(dimensions.map((name, i) => [name, p.traits[i] / 100])),
  }
}
export function salience(m: Episode, tick: number, peer: number | null): number {
  const age = Math.max(0, tick - m.tick)
  return (
    m.importance * 0.45 + 35 / (1 + age / (3 * count)) + (peer !== null && peer === m.peer ? 40 : 0)
  )
}
export function recall(mind: Mind, tick: number, peer: number | null): readonly Episode[] {
  return mind.memories
    .slice()
    .sort((a, b) => salience(b, tick, peer) - salience(a, tick, peer))
    .slice(0, 3)
}
export function encounter(id: number, mind: Mind, draw: number): number {
  const openness = profiles[id].traits[0] / 100
  const weights = mind.ties.map((b, j) =>
    j === id ? 0 : 0.09 + openness * 0.25 + (b.trust * b.affection + b.familiarity * 24) / 5000,
  )
  let sample = draw * weights.reduce((s, v) => s + v, 0)
  for (const [j, w] of weights.entries()) {
    sample -= w
    if (sample < 0) return j
  }
  throw new RangeError('Encounter sample outside the population for resident ' + id)
}
type SocialEvent = 'gave' | 'received' | 'declined' | 'refused' | 'talked'
const changes: Record<SocialEvent, readonly [number, number, number, number]> = {
  gave: [1, 3, -16, 0],
  received: [9, 7, 21, 1],
  declined: [0, -1, 0, 0],
  refused: [-7, -4, 0, -1],
  talked: [2, 3, 0, 0],
}
export function meet(
  mind: Mind,
  peer: number,
  tick: number,
  event: SocialEvent,
  text: string,
): Mind {
  const [trust, affection, debt, impact] = changes[event]
  const ties = mind.ties.map((t, j): Bond =>
    j !== peer
      ? t
      : {
          trust: clamp(t.trust + trust),
          affection: clamp(t.affection + affection),
          familiarity: clamp(t.familiarity + 6),
          obligation: clamp(t.obligation + debt),
          received: t.received + Number(event === 'received'),
          meetings: t.meetings + 1,
        },
  )
  return record(
    { ...mind, ties },
    { tick, peer, text, impact, importance: event === 'talked' ? 42 : 90 },
  )
}
export function record(mind: Mind, event: Episode): Mind {
  const list = [event, ...mind.memories]
  if (list.length <= capacity) return { ...mind, memories: list }
  const weakest = list.reduce((a, b) =>
    salience(a, event.tick, null) < salience(b, event.tick, null) ? a : b,
  )
  return { ...mind, memories: list.filter((m) => m !== weakest) }
}
