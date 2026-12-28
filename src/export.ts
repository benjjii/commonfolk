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
export function download(filename: string, content: Blob): void {
  const link = document.createElement('a')
  const url = URL.createObjectURL(content)
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
