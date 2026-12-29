import { learners } from '../src/baseline.ts'
import fitted from '../src/fitted.json' with { type: 'json' }
import { distance } from '../src/measures.ts'
import { runGames } from '../src/games.ts'
import observations from '../src/observations.json' with { type: 'json' }
import { audit, gameReport } from '../src/export.ts'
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

const lab = {
  engine: 'resident' as const,
  ethic: initial.ethic,
  seed: 42,
  adherence: 75,
  sessions: 1000,
}
const games = runGames(lab)
assert.deepEqual(runGames({ ...lab, sessions: 2 }).sessions, games.sessions.slice(0, 2))
assert.notDeepEqual(runGames({ ...lab, sessions: 1, seed: 43 }).sessions[0], games.sessions[0])
const saved = JSON.parse(gameReport(games, '2014')) as {
  human: (typeof observations)[2014]
  sessions: typeof games.sessions
}
assert.deepEqual(saved.human, observations[2014])
assert.deepEqual(saved.sessions, games.sessions)
assert.equal(games.summary.given.n, 1000)
assert.equal(games.summary.sent.n, 5000)
assert.equal(games.summary.contributed.n, 75000)
let positive = 0
for (const game of games.sessions) {
  assert.notEqual(game.dictator.id, game.recipient.id)
  assert.equal(game.dictator.payoff + game.recipient.payoff, 60000)
  assert.equal(game.recipient.payoff, game.dictator.amount)
  assert.equal(game.trust.length, 5)
  for (const { sender, receiver } of game.trust) {
    assert.notEqual(sender.id, receiver.id)
    assert.equal(sender.id, game.trust[0].sender.id)
    assert.equal(receiver.id, game.trust[0].receiver.id)
    if (sender.amount > 0) positive++
    assert(sender.amount >= 0 && sender.amount <= 3000)
    assert(receiver.amount >= 0 && receiver.amount <= 3000 + 3 * sender.amount)
    assert.equal(sender.payoff, 3000 - sender.amount + receiver.amount)
    assert.equal(sender.payoff + receiver.payoff, 6000 + 2 * sender.amount)
  }
  assert.equal(game.publicGoods.length, 15)
  for (const players of game.publicGoods) {
    assert.equal(new Set(players.map((p) => p.id)).size, 5)
    const pool = players.reduce((sum, p) => sum + p.amount, 0)
    for (const player of players) {
      assert(player.amount >= 0 && player.amount <= 1500)
      assert.equal(player.payoff, 1500 - player.amount + (2 * pool) / 5)
    }
  }
}
assert.equal(games.summary.returned.n, positive)
assert(games.summary.returned.bins[5] > 0)
const none = runGames({ ...lab, sessions: 1, ethic: 'Self-interest', adherence: 100 })
assert.equal(none.summary.returned.mean, null)
assert.equal(none.summary.returned.n, 0)
assert.equal(none.summary.contributed.mean, 0)
const full = runGames({ ...lab, sessions: 1, adherence: 100 })
assert.equal(full.summary.contributed.mean, 1)
assert.equal(full.summary.given.mean, 0.5)
assert.equal(distance(full.summary.given, none.summary.given), 1)
assert.equal(distance(full.summary.returned, none.summary.returned), null)
assert.equal(distance(full.summary.given, observations[2011].given), 1 - 45 / 160)
assert.equal(full.sessions[0].trust[0].receiver.payoff, 6000)
for (const sample of [observations[2011], observations[2014], games.summary]) {
  for (const metric of Object.values(sample))
    assert.equal(
      metric.bins.reduce((a, b) => a + b, 0),
      metric.n,
    )
}
assert.equal(observations[2011].returned.n, 767)
assert.equal(observations[2014].returned.n, 770)
assert.equal((1500 * observations[2011].contributed.mean).toFixed(1), '689.4')
assert.equal((1500 * observations[2014].contributed.mean).toFixed(1), '537.9')
console.info({ lab, summary: games.summary })

const human: Rules = { ...initial, baseline: 'human', adherence: 0 }
assert(verify(human).every((check) => check.ok))
const control = replay(human, 30 * count)
const otherPolicy = replay({ ...human, ...preset('Self-interest') }, 30 * count)
assert.deepEqual(control.town.people, otherPolicy.town.people)
assert(control.town.totals.aid > 0)
assert.deepEqual(run({ ...human, adherence: 100 }, 30), run({ ...initial, adherence: 100 }, 30))
assert.equal(fitted.dictator.n, 93)
const outcomes = new Set<number>()
for (const engine of learners) {
  for (const policy of Object.values(fitted.policies)) {
    for (const probabilities of policy[engine]) {
      assert.equal(probabilities.length, 5)
      assert(probabilities.every((p) => p >= 0 && p <= 1))
      assert(Math.abs(probabilities.reduce((a, b) => a + b, 0) - 1) < 1e-10)
    }
  }
  const test = { ...lab, engine, adherence: 0, sessions: 100 }
  const report = runGames(test)
  assert.deepEqual(report.sessions, runGames({ ...test, ethic: 'Self-interest' }).sessions)
  assert.deepEqual(runGames({ ...test, sessions: 1, adherence: 100 }).sessions, full.sessions)
  assert(
    report.sessions.some((game) =>
      game.trust.some((t) => t.sender.amount === 0 && t.receiver.amount > 0),
    ),
  )
  for (const game of report.sessions) {
    for (const { sender, receiver } of game.trust) {
      assert(sender.payoff >= 0 && receiver.payoff >= 0)
      assert.equal(sender.payoff + receiver.payoff, 6000 + 2 * sender.amount)
    }
  }
  assert(report.summary.sent.mean !== null)
  outcomes.add(report.summary.sent.mean)
}
assert.equal(outcomes.size, learners.length)
console.info({ models: learners, tests: fitted.scores.length, controlAid: control.town.totals.aid })
