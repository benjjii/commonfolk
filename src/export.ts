import { policies, type Report } from './games.ts'
import observations from './observations.json' with { type: 'json' }
import { jobs, mindVector, names, profiles } from './mind.ts'
import type { Rules, Scene } from './model.ts'

export function audit(scene: Scene, rules: Rules): string {
  const people = scene.town.people.map(({ id, mind, ...state }) => ({
    id,
    name: names[id],
    job: jobs[id],
    ...profiles[id],
    vector: mindVector(id),
    ...state,
    memories: mind.memories,
    relationships: mind.ties.flatMap((tie, peer) => (id === peer ? [] : [{ peer, ...tie }])),
  }))
  const decisions = scene.stories
    .slice()
    .reverse()
    .flatMap((s) =>
      s.decision ? [{ tick: s.tick, donor: s.subject, recipient: s.other, ...s.decision }] : [],
    )
  return JSON.stringify(
    {
      model: 'Commonfolk 0.2',
      source: 'Synthetic simulation. No observed human data.',
      rules,
      tick: scene.town.tick,
      totals: scene.town.totals,
      people,
      decisions,
    },
    null,
    2,
  )
}
export const paper = 'https://doi.org/10.1371/journal.pone.0158878'
export const data =
  'https://journals.plos.org/plosone/article/file?type=supplementary&id=info:doi/10.1371/journal.pone.0158878.s006'
export const bins = ['0%', '>0 to 25%', '>25 to 50%', '>50 to 75%', '>75 to 100%', 'Over 100%']

export function gameReport(report: Report, year: keyof typeof observations): string {
  return JSON.stringify({
    source: 'Vélez et al. (2016), PLOS ONE',
    paper,
    data,
    year,
    human: observations[year],
    bins,
    units: 'Shares as fractions, amounts in COP',
    policy: policies[report.plan.ethic],
    names,
    ...report,
  })
}

export function download(filename: string, content: Blob): void {
  const link = document.createElement('a')
  const url = URL.createObjectURL(content)
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
