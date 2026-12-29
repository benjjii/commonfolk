import {
  advance,
  average,
  count,
  start,
  stats,
  type Rules,
  type Stats,
  type Town,
} from './model.ts'

export type Outcome = Stats & {
  missed: number
  aid: number
  hunger: number
  requests: number
  personal: number
  deviations: number
  bondTrust: number
}
export const measures: Record<keyof Outcome, string> = {
  wellbeing: 'Well-being (%)',
  health: 'Health (%)',
  trust: 'Trust (%)',
  savings: 'Mean savings ($)',
  missed: 'Missed visits',
  aid: 'Aid given ($)',
  hunger: 'Missed meals',
  requests: 'Requests',
  personal: 'Baseline choices',
  deviations: 'Changed gifts',
  bondTrust: 'Neighbor trust (%)',
}
export const keys = Object.keys(measures) as (keyof Outcome)[]
export type Pair = Readonly<{ seed: number; a: Outcome; b: Outcome }>
export type Plan = Readonly<{ a: Rules; b: Rules; n: number; days: number }>
export function run(r: Rules, days: number): Outcome {
  let t: Town = start(r.seed)
  for (let i = 0; i < days * count; i++) t = advance(t, r).town
  const { needs, visits, aid, meals } = t.totals
  return {
    ...stats(t),
    missed: needs - visits,
    aid,
    hunger: t.tick - meals,
    requests: t.totals.requests,
    personal: t.totals.personalChoices,
    deviations: t.totals.deviations,
    bondTrust: average(
      t.people.map((p) => average(p.mind.ties.filter((_, i) => i !== p.id).map((b) => b.trust))),
    ),
  }
}
export function pair(p: Plan, i: number): Pair {
  const seed: number = p.a.seed + i
  return { seed, a: run({ ...p.a, seed }, p.days), b: run({ ...p.b, seed }, p.days) }
}
export function estimate(rows: readonly Pair[], key: keyof Outcome): readonly number[] {
  const x: number[] = rows.map((p) => p.a[key])
  const y: number[] = rows.map((p) => p.b[key])
  const delta: number = average(y) - average(x)
  const se: number = Math.sqrt(average(y.map((v, i) => (v - x[i] - delta) ** 2)) / (x.length - 1))
  return [average(x), average(y), delta, delta - 1.96 * se, delta + 1.96 * se]
}
export function csv(p: Plan, rows: readonly Pair[]): string {
  const header: string[] = [
    'seed',
    'days',
    'arm',
    'ethic',
    'baseline',
    'adherence',
    'reserve',
    'gift',
    'memory',
    'price',
    'tax',
    'care',
    ...keys,
  ]
  return [
    header.join(','),
    ...rows.flatMap((row) =>
      (['a', 'b'] as const).map((k) => {
        const { ethic, reserve, gift, memory, price, tax, care } = p[k]
        return [
          row.seed,
          p.days,
          k,
          ethic,
          p[k].baseline,
          p[k].adherence,
          reserve,
          gift,
          memory,
          price,
          tax,
          care,
          ...keys.map((key) => row[k][key]),
        ].join(',')
      }),
    ),
  ].join('\r\n')
}
