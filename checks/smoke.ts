import { audit } from '../src/export.ts'
import { capacity, mindVector, profiles } from '../src/mind.ts'
import { verify } from '../src/validation.ts'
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
assert.equal(profiles.length, count)
assert.equal(new Set(profiles.map((_, id) => JSON.stringify(mindVector(id)))).size, count)
const beginning = start(initial.seed)
const final = replay(initial, 30 * count)
assert(verify(initial).every((result) => result.ok))
for (const p of final.town.people) {
  assert(p.mind.memories.length <= capacity)
  assert(p.mind.memories.every((m) => m.peer !== p.id))
  assert(p.mind.ties.some((b) => b.meetings > 0))
  p.mind.ties.forEach((link, j) => {
    assert.equal(link.meetings, final.town.people[j].mind.ties[p.id].meetings)
    if (p.id === j) assert.deepEqual(link, beginning.people[j].mind.ties[j])
    for (const score of [link.trust, link.affection, link.familiarity, link.obligation])
      assert(score >= 0 && score <= 100)
  })
}
assert(
  final.stories.some(
    (s) => s.decision && !s.decision.usedRule && s.decision.actual !== s.decision.prescribed,
  ),
)
const exported = JSON.parse(audit(final, initial)) as {
  decisions: readonly unknown[]
  people: readonly { relationships: readonly unknown[] }[]
}
assert.equal(exported.decisions.length, final.town.totals.requests)
assert.equal(exported.people.flatMap((p) => p.relationships).length, count * (count - 1))
const plan: Plan = { a: { ...initial, adherence: 100 }, b: initial, n: 1000, days: 30 }
const same: Pair = pair({ ...plan, b: plan.a }, 0)
assert.deepEqual(same.a, same.b)
const pairs: Pair[] = Array.from({ length: plan.n }, (_, i) => pair(plan, i))
assert.equal(csv(plan, pairs).split('\r\n').length, 2001)
assert.equal(new Set(pairs.map((p) => p.seed)).size, plan.n)
assert(
  pairs.every((p) => p.a.personal === 0 && p.a.deviations === 0 && p.b.deviations <= p.b.personal),
)
assert(pairs.some((p) => p.b.deviations > 0 && p.a.aid !== p.b.aid))
for (const key of keys) {
  const summary = estimate(pairs, key)
  assert(summary.every(Number.isFinite))
  console.info({ key, summary })
}
