import { advance, count, start, type Rules, type Town } from './model.ts'
import { capacity } from './mind.ts'
import { run } from './trials.ts'
type Result = Readonly<{ name: string; ok: boolean; detail: string }>
function cash(t: Town): number {
  return t.people.reduce((total, p) => total + p.cash, 0)
}
/** These are internal consistency checks. They cannot estimate behavioral accuracy. */
export function verify(r: Rules): Result[] {
  const a: Rules = { ...r, adherence: 100 }
  const b: Rules = { ...r, adherence: 0 }
  const baseline = start(r.seed)
  let world = baseline,
    personal = baseline
  let valid = true,
    exact = true,
    budget = true,
    memory = true,
    events = 0
  for (let n = 0; n < 30 * count; n++) {
    const turn = advance(world, a)
    const other = advance(personal, b)
    world = turn.town
    personal = other.town
    for (const { story, town } of [turn, other]) {
      const d = story.decision
      if (d) {
        events++
        valid &&=
          d.actual >= 0 &&
          d.actual <= d.need &&
          d.actual <= d.before.cash &&
          ((!d.usedRule && d.source === 'human') || d.actual <= r.gift)
        exact &&=
          d.usedRule === (town === world) && d.actual === (d.usedRule ? d.prescribed : d.personal)
        memory &&= d.recalled.length <= 3 && d.recalled.every((m) => m.tick < story.tick)
      }
      const v = town.totals
      budget &&=
        cash(town) === cash(baseline) + v.wages - v.taxes - v.spent &&
        v.taxes >= v.subsidy &&
        town.people.every((p) => p.cash >= 0)
      memory &&= town.people.every((p) => p.mind.memories.length <= capacity)
    }
  }
  const first = run(r, 30)
  return [
    {
      name: 'Repeatability',
      ok: JSON.stringify(first) === JSON.stringify(run(r, 30)),
      detail: 'Same seed and settings produce the same outcomes.',
    },
    {
      name: 'Adherence boundaries',
      ok:
        exact &&
        world.totals.personalChoices === 0 &&
        personal.totals.personalChoices === personal.totals.requests &&
        world.totals.requests > 0 &&
        personal.totals.requests > 0,
      detail: '100% always uses the rule. 0% always uses the selected baseline.',
    },
    {
      name: 'Gift limits',
      ok: valid && events > 0,
      detail: events + ' requests checked against cash, shortfall and applicable gift limits.',
    },
    {
      name: 'Money balance',
      ok: budget,
      detail: 'No negative balances or unexplained changes in total cash.',
    },
    {
      name: 'Memory limits',
      ok: memory,
      detail: 'At most 24 memories per person and three past events per request.',
    },
  ]
}
