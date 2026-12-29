import { useState, type ReactElement } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Target,
  ArrowRight,
  ArrowLeftRight,
  History,
  Compass,
} from 'lucide-react'
import {
  profiles,
  dimensions,
  recall,
  mindVector,
  capacity,
  names,
  jobs,
  count,
  type Episode,
} from './mind'
import { day, time, type Scene, type Rules, type Story, type Person } from './model'
import { Avatar } from './Town'
import type { Decision } from './decision'

const tabs = ['Mind', 'Memory', 'Connections', 'Choices'] as const
const fields = ['Trust', 'Affection', 'Familiarity', 'Obligation'] as const
function Meter({ value }: { value: number }): ReactElement {
  return (
    <span className="meter">
      <i style={{ width: Math.min(100, value) + '%' }} />
    </span>
  )
}
function Overview({ p, rules }: { p: Person; rules: Rules }): ReactElement {
  const profile = profiles[p.id]
  const vector = mindVector(p.id)
  return (
    <>
      <p className="bio">{profile.bio}</p>
      <div className="micro">
        {profile.yearsHere} years in town · {profile.dependents}{' '}
        {profile.dependents === 1 ? 'dependent' : 'dependents'}
      </div>
      <h3>
        Personality <small>0 – 100</small>
      </h3>
      <div className="traits">
        {dimensions.map((k, i) => (
          <div key={k}>
            {k}
            <Meter value={profile.traits[i]} />
            <b>{profile.traits[i]}</b>
          </div>
        ))}
      </div>
      <div className="ruleNote">
        <Compass size={18} />
        <div>
          <strong>
            {rules.ethic} · {rules.adherence}% adherence
          </strong>
          <p>
            {rules.adherence === 100
              ? 'Every assistance request follows the town rule.'
              : rules.baseline === 'human'
                ? 'Other requests draw a share from the human giving data. All twelve residents share this distribution.'
                : 'On other requests, a resident weighs personal needs, the relationship and up to three memories.'}
          </p>
        </div>
      </div>
      <details>
        <summary>Mind vector · {Object.keys(vector).length} features</summary>
        <p>
          Age, years in town and dependents use their original units. Each occupation is a separate
          0 or 1 variable. Traits range from 0 to 1. The town’s values are separate.
        </p>
        <pre>{JSON.stringify(vector, null, 2)}</pre>
      </details>
    </>
  )
}
function Timeline({ events }: { events: readonly Episode[] }): ReactElement {
  return (
    <div className="episodes">
      {events.map((e, i) => (
        <div key={i}>
          <i />
          <div>
            <small>
              {e.tick < 0 ? 'Before Day 1' : 'Day ' + day(e.tick) + ' · ' + time(e.tick)}
            </small>
            <div>{e.text}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
function Memory({ p, tick }: { p: Person; tick: number }): ReactElement {
  const [peer, select] = useState(-1)
  const selected = recall(p.mind, tick, peer === -1 ? null : peer)
  return (
    <>
      <div className="row memoryTitle">
        <h3>What comes to mind</h3>
        <select
          className="end"
          aria-label="Recall memories about"
          value={peer}
          onChange={(e) => select(+e.target.value)}
        >
          <option value="-1">Anyone</option>
          {names.map((name, i) =>
            i === p.id ? null : (
              <option key={i} value={i}>
                {name}
              </option>
            ),
          )}
        </select>
      </div>
      <p>
        Importance and recency determine recall. Selecting a neighbor gives shared experiences extra
        weight.
      </p>
      <Timeline events={selected} />
      <details>
        <summary>
          Retained memories · {p.mind.memories.length} / {capacity}
        </summary>
        <Timeline events={p.mind.memories} />
      </details>
    </>
  )
}
function Network({
  p,
  scene,
  visit,
}: {
  p: Person
  scene: Scene
  visit: (id: number) => void
}): ReactElement {
  const [peer, select] = useState(profiles[p.id].friend)
  const ids = names.map((_, i) => i).filter((i) => i !== p.id)
  const target = scene.town.people[peer]
  const a = p.mind.ties[peer],
    b = target.mind.ties[p.id]
  const links = ids.map((id, i) => ({
    id,
    x: 50 + 40 * Math.sin((i * 2 * Math.PI) / ids.length),
    y: 50 - 39 * Math.cos((i * 2 * Math.PI) / ids.length),
  }))
  const shared = p.mind.memories.find((m) => m.peer === peer)
  return (
    <>
      <div className="social">
        <div className="wheel">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {links.map(({ x, y, id }) => (
              <line
                key={id}
                x1="50"
                y1="50"
                x2={x}
                y2={y}
                stroke={id === peer ? '#f9cd95' : '#c2dae5'}
                strokeWidth={id === peer ? 1.3 : p.mind.ties[id].trust / 90}
                opacity={id === peer ? 1 : 0.42}
              />
            ))}
          </svg>
          <span className="hub">
            <Avatar id={p.id} />
          </span>
          {links.map(({ id, x, y }) => (
            <button
              key={id}
              aria-pressed={peer === id}
              title={names[id]}
              aria-label={'Connection with ' + names[id]}
              style={{ left: x + '%', top: y + '%' }}
              onClick={() => select(id)}
            >
              <Avatar id={id} />
            </button>
          ))}
        </div>
        <div className="peer">
          <select
            value={peer}
            aria-label="Compare relationship"
            onChange={(e) => select(+e.target.value)}
          >
            {ids.map((i) => (
              <option key={i} value={i}>
                {names[i]}
              </option>
            ))}
          </select>
          <p>
            {a.meetings} shared {a.meetings === 1 ? 'event' : 'events'} since Day 1
          </p>
          <button onClick={() => visit(peer)}>
            Inspect {names[peer]} <ArrowRight />
          </button>
        </div>
      </div>
      <div className="matrix">
        <span>
          <ArrowLeftRight size={16} /> Direction
        </span>
        <b>
          {names[p.id]} → {names[peer]}
        </b>
        <b>
          {names[peer]} → {names[p.id]}
        </b>
        {fields.map((field, i) => {
          const key = (['trust', 'affection', 'familiarity', 'obligation'] as const)[i]
          return (
            <div key={field}>
              <span>{field}</span>
              <span>
                <Meter value={a[key]} />
                {a[key]}
              </span>
              <span>
                <Meter value={b[key]} />
                {b[key]}
              </span>
            </div>
          )
        })}
      </div>
      <p>
        {shared ? shared.text : 'No shared memories retained.'} Obligation rises after receiving aid
        and falls after giving it back.
      </p>
    </>
  )
}
export function DecisionTrace({ d }: { d: Decision }): ReactElement {
  return (
    <div className="decision">
      <div className="traceRow">
        <span>
          Requested<b>${d.need}</b>
        </span>
        <span>
          Rule<b>${d.prescribed}</b>
        </span>
        <span>
          Actual<b>${d.actual}</b>
        </span>
      </div>
      <p>
        {d.usedRule
          ? 'Followed the town rule.'
          : (d.source === 'human'
              ? 'Used the human giving baseline. '
              : 'Used personal judgment. ') +
            (d.actual === d.prescribed
              ? 'The amount matched the rule.'
              : 'The amount differed from the rule.')}{' '}
        The adherence draw was {(d.pick * 100).toFixed(1)} against a threshold of {d.adherence}.
      </p>
      {!d.usedRule && d.source === 'human' && (
        <p>
          The draw of {(100 * d.draw).toFixed(1)}% selected a giving share of{' '}
          {(100 * d.share).toFixed(1)}% of ${d.before.cash}. The gift is rounded to whole dollars
          and capped at the request. The rule’s reserve and gift cap apply only when the rule is
          chosen.
        </p>
      )}
      {!d.usedRule && d.source === 'resident' && (
        <>
          <p>
            With ${d.ceiling} available to give, the modeled willingness to help was {d.chance}%.
            The draw was {(d.draw * 100).toFixed(1)}.
          </p>
          <details>
            <summary>Contributions to willingness</summary>
            {Object.entries(d.reasons).map(([key, n]) => (
              <div className="factor" key={key}>
                {key}
                <b>
                  {n > 0 ? '+' : ''}
                  {n}
                </b>
              </div>
            ))}
            <small>The simulation limits willingness to 2–98%.</small>
          </details>
          <details>
            <summary>Memories recalled at the time</summary>
            <Timeline events={d.recalled} />
          </details>
        </>
      )}
    </div>
  )
}
function Choices({
  id,
  scene,
  open,
}: {
  id: number
  scene: Scene
  open: (s: Story) => void
}): ReactElement {
  const history = scene.stories.filter((s) => s.subject === id && s.decision)
  return (
    <>
      <h3>
        Requests for help <small>{history.length}</small>
      </h3>
      {!history.length && (
        <p>
          {names[id]} hasn’t been asked for help yet. When a request arrives, compare the rule with
          the actual gift here.
        </p>
      )}
      {history.map((s, i) => (
        <details className="choice" key={s.tick} open={i === 0}>
          <summary>
            Day {day(s.tick)} · {names[id]} {s.action}
          </summary>
          {s.decision && <DecisionTrace d={s.decision} />}
          <button onClick={() => open(s)}>
            Conversation <ChevronRight size={15} />
          </button>
        </details>
      ))}
      <h3>Recent activity</h3>
      {scene.stories
        .filter((s) => s.subject === id || (s.reply && s.other === id))
        .slice(0, 5)
        .map((s) => (
          <button className="encounter" key={s.tick} onClick={() => open(s)}>
            {names[s.subject]} {s.action}
            <ChevronRight />
          </button>
        ))}
    </>
  )
}
type Props = { id: number; scene: Scene; rules: Rules; open: (item: number | Story) => void }
export function Inspector({ id, scene, rules, open }: Props): ReactElement {
  const [tab, show] = useState<(typeof tabs)[number]>('Mind')
  const p = scene.town.people[id]
  const profile = profiles[id]
  const t = scene.town.tick
  return (
    <div className="inspector">
      <section className="dossier">
        <div className="row arrows">
          <button title="Previous resident" onClick={() => open((id + count - 1) % count)}>
            <ChevronLeft />
          </button>
          <small>
            {id + 1} / {count}
          </small>
          <button title="Next resident" onClick={() => open((id + 1) % count)}>
            <ChevronRight />
          </button>
        </div>
        <Avatar id={id} />
        <h2>
          {names[id]} {profile.surname}
        </h2>
        <span>
          {jobs[id]} · Age {profile.age}
        </span>
        <div className="attributes">
          <div>
            Health<b>{p.health}%</b>
          </div>
          <div>
            Town trust<b>{p.trust}%</b>
          </div>
          <div>
            Cash<b>${p.cash}</b>
          </div>
          <div>
            Base wage<b>${p.wage}</b>
          </div>
        </div>
        <div className="goal">
          <small>
            <Target size={14} />
            Savings goal
          </small>
          {profile.project}
          <Meter value={(100 * p.cash) / profile.target} />
          <small>
            ${p.cash} of ${profile.target} {p.cash >= profile.target ? ' · Reached' : ''}
          </small>
        </div>
      </section>
      <section className="thinking">
        <div className="tabs row">
          {tabs.map((k) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => show(k)}>
              {k}
            </button>
          ))}
        </div>
        <div className="pane" key={tab + id}>
          {tab === 'Mind' ? (
            <Overview p={p} rules={rules} />
          ) : tab === 'Memory' ? (
            <Memory p={p} tick={t} />
          ) : tab === 'Connections' ? (
            <Network p={p} scene={scene} visit={open} />
          ) : (
            <Choices id={id} scene={scene} open={open} />
          )}
        </div>
        <div className="asOf">
          <History size={13} />
          {t === count * 30 ? 'End of Day 30' : 'Day ' + day(t) + ' · ' + time(t)} · Simulation
          paused
        </div>
      </section>
    </div>
  )
}
