import { strict as assert } from 'node:assert'
import {
  advance,
  count,
  frameworks,
  initial,
  preset,
  replay,
  start,
  type Ethic,
  type Rules,
  type Town,
} from '../src/model.ts'
import { csv, estimate, keys, pair, run, type Pair, type Plan } from '../src/trials.ts'

function balance(t: Town): number {
  return t.people.reduce((sum, p) => sum + p.cash, 0) + t.totals.taxes - t.totals.subsidy
}
for (const ethic of Object.keys(frameworks) as Ethic[]) {
  for (const care of ['Public', 'Private'] as const) {
    const rules: Rules = { ...initial, ...preset(ethic), care }
    let town: Town = start(rules.seed)
    const endowment: number = balance(town)
    for (let turn = 0; turn < count * 30; turn++) {
      town = advance(town, rules).town
      const v = town.totals
      assert.equal(balance(town), endowment + v.wages - v.spent - v.subsidy)
      assert(
        town.people.every(
          (p) => p.cash >= 0 && p.health >= 0 && p.health <= 100 && p.trust >= 0 && p.trust <= 100,
        ),
      )
      assert(v.taxes >= v.subsidy && v.gifts <= v.requests && v.visits <= v.needs)
      if (care === 'Private') assert.equal(v.taxes, 0)
    }
    assert.deepEqual(replay(rules, count * 30).town, town)
    assert.equal(run(rules, 30).aid, town.totals.aid)
  }
}
const plan: Plan = { a: initial, b: { ...initial, care: 'Private' }, days: 30, n: 1000 }
const same: Pair = pair({ ...plan, b: initial }, 0)
assert.deepEqual(same.a, same.b)
const pairs: Pair[] = Array.from({ length: plan.n }, (_, i) => pair(plan, i))
assert.equal(csv(plan, pairs).split('\r\n').length, 2001)
assert.equal(new Set(pairs.map((p) => p.seed)).size, plan.n)
assert(pairs.some((p) => p.a.missed !== p.b.missed))
for (const key of keys) {
  const summary = estimate(pairs, key)
  assert(summary.every(Number.isFinite))
  console.info({ key, summary })
}
