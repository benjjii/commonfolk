import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Heart,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  Users,
  X,
  ListFilter,
  Info,
  History,
} from 'lucide-react'
import {
  count,
  day,
  frameworks,
  initial,
  jobs,
  names,
  preset,
  replay,
  stats,
  step,
  time,
  type Ethic,
  type Rules,
  type Scene,
  type Stats,
  type Story,
} from './model'
import { Avatar, Village } from './Town'
import { Experiments, Guide, RulesEditor, Validation } from './Research'
import './style.css'

const nav = ['Simulation', 'Experiments', 'Validation'] as const
type Page = (typeof nav)[number]
type WindowState =
  'people' | 'rules' | 'guide' | 'reset' | 'metrics' | 'activity' | number | Story | null
const horizon: number = count * 30
type Open = (modal: WindowState) => void
function Feed({
  scene,
  open,
  tab,
}: {
  scene: Scene
  open: Open
  tab: 'people' | 'activity'
}): ReactElement {
  const [residents, list] = useState(tab === 'people')
  const [filter, setFilter] = useState('All events')
  const stories: readonly Story[] = scene.stories.filter(
    (s) => filter === 'All events' || s.kind === filter,
  )
  return (
    <section className="feed">
      <div className="tabs row">
        <button className={!residents ? 'on' : ''} onClick={() => list(false)}>
          Activity
        </button>
        <button className={residents ? 'on' : ''} onClick={() => list(true)}>
          Residents <small>{count}</small>
        </button>
        {!residents && (
          <label
            className={'pick icon end ' + (filter === 'All events' ? '' : 'filtered')}
            title={'Filter activity · ' + filter}
          >
            <ListFilter />
            <select
              aria-label="Filter activity"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {['All events', 'Community', 'Market', 'Healthcare', 'Mutual aid'].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="scroll">
        {residents ? (
          scene.town.people.map((p) => (
            <button className="event row" key={p.id} onClick={() => open(p.id)}>
              <Avatar id={p.id} />
              <div>
                <b>{names[p.id]}</b>
                <small>
                  {jobs[p.id]} · ${p.cash}
                </small>
              </div>
              <ChevronRight className="end" />
            </button>
          ))
        ) : (
          <>
            {filter !== 'All events' && (
              <button className="chip" onClick={() => setFilter('All events')}>
                {filter} <X size={12} />
              </button>
            )}
            {!stories.length && (
              <p className="empty">No events yet. Step forward or let the town run.</p>
            )}
            {stories.map((s) => (
              <button className="event row" key={s.tick} onClick={() => open(s)}>
                <Avatar id={s.subject} />
                <div>
                  <b>{names[s.subject]}</b> {s.action}
                  <small>
                    <span className={'kind k' + s.kind.split(' ')[0]}>{s.kind}</span> ·{' '}
                    {day(s.tick) !== day(scene.town.tick) ? 'Day ' + day(s.tick) + ' · ' : ''}
                    {time(s.tick)}
                  </small>
                </div>
              </button>
            ))}
          </>
        )}
      </div>
    </section>
  )
}
function Detail({
  item,
  scene,
  open,
}: {
  item: Story | number
  scene: Scene
  open: Open
}): ReactElement {
  const id: number = typeof item === 'number' ? item : item.subject
  const p = scene.town.people[id]
  return (
    <>
      <div className="identity row">
        <Avatar id={id} />
        <div>
          <h2>{names[id]}</h2>
          {jobs[id]}
        </div>
      </div>
      {typeof item === 'number' ? (
        <>
          <div className="facts">
            <span>
              Health <b>{p.health}%</b>
            </span>
            <span>
              Trust <b>{p.trust}%</b>
            </span>
            <span>
              Savings <b>${p.cash}</b>
            </span>
            <span>
              Base wage <b>${p.wage}</b>
            </span>
          </div>
          <h3>Remembered help</h3>
          <p>
            {p.favors.some(Boolean)
              ? p.favors
                  .map((n, i) =>
                    n ? names[i] + ' gave help ' + n + (n === 1 ? ' time' : ' times') : '',
                  )
                  .filter(Boolean)
                  .join(' · ')
              : 'No gifts received yet.'}
          </p>
          <h3>Recent encounters</h3>
          {scene.stories
            .filter(
              (s) =>
                s.subject === id ||
                (s.other === id && ['Community', 'Mutual aid'].includes(s.kind)),
            )
            .slice(0, 5)
            .map((s) => (
              <button className="encounter" key={s.tick} onClick={() => open(s)}>
                {names[s.subject]} {s.action} <ChevronRight size={15} />
              </button>
            ))}
        </>
      ) : (
        <>
          <h3>
            Day {day(item.tick)} · {time(item.tick)} · {item.kind}
          </h3>
          <div className="talk">
            <div>
              {names[id]}　“{item.quote}”
            </div>
            {item.reply && (
              <div>
                {names[item.other]}　“{item.reply}”
              </div>
            )}
          </div>
          <p>
            {names[id]} {item.action} {item.reason}
          </p>
          <button className="secondary" onClick={() => open(id)}>
            View {names[id]}’s profile <ChevronRight />
          </button>
        </>
      )}
    </>
  )
}
function Modal({
  children,
  close,
  title,
}: {
  children: ReactNode
  close: () => void
  title: string
}): ReactElement {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogbody">
        <div className="row heading">
          <h2>{title}</h2>
          <button className="icon end" title="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function App(): ReactElement {
  const [page, setPage] = useState<Page>('Simulation')
  const [r, setRules] = useState<Rules>(initial)
  const [s, setScene] = useState<Scene>(() => replay(initial, 75))
  const [play, toggle] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [modal, open] = useState<WindowState>(null)
  const [batch, setBatch] = useState(false)
  const tick: number = s.town.tick
  const live: boolean = play && modal === null && page === 'Simulation' && tick < horizon
  useEffect(() => {
    if (!live) return
    const handle = window.setInterval(
      () => setScene((prev) => (prev.town.tick < horizon ? step(prev, r) : prev)),
      5100 / speed,
    )
    return () => clearInterval(handle)
  }, [live, speed, r])
  function seek(t: number): void {
    toggle(false)
    setScene(replay(r, t))
  }
  function reset(next: Rules): void {
    setRules(next)
    setScene(replay(next, 0))
    open(null)
    toggle(false)
    setPage('Simulation')
  }
  const close = (): void => open(null)
  const v = s.town.totals
  const pulse: Stats = stats(s.town)
  const clock: string =
    tick === horizon ? 'Day 30 · Complete' : 'Day ' + day(tick) + '　/　' + time(tick)
  return (
    <>
      <header>
        <button className="brand" onClick={() => setPage('Simulation')} disabled={batch}>
          <svg viewBox="0 0 42 31" width="39" aria-hidden="true">
            <path
              fill="#aabcc9"
              fillRule="evenodd"
              d="M1 18l6-6 6 6v11H1zM6 29v-6h2v6zM15 10l6-8 6 8v19H15zM20 29v-7h2v7zM20 11v4h2v-4zM29 17l6-6 6 6v12H29zM34 20v4h2v-4z"
            />
          </svg>
          Commonfolk
        </button>
        <nav>
          {nav.map((k) => (
            <button
              disabled={batch}
              className={page === k ? 'active' : ''}
              key={k}
              onClick={() => setPage(k)}
            >
              {k}
            </button>
          ))}
        </nav>
        <div className="row tools">
          <button className="icon" title="Model guide" onClick={() => open('guide')}>
            <BookOpen />
          </button>
          <button className="secondary" disabled={batch} onClick={() => open('rules')}>
            <SlidersHorizontal />
            Edit rules
          </button>
        </div>
      </header>
      <main>
        {page === 'Simulation' && (
          <section className="screen">
            <Village
              story={s.stories[0]}
              inspect={open}
              detail={open}
              running={live}
              speed={speed}
            />
            <div className="title">
              <h1>Willowbrook</h1>
              <span>{clock}</span>
              <label className="pick secondary" title="Change framework and start again from Day 1">
                {r.ethic}
                <ChevronDown />
                <select
                  aria-label="Ethical framework"
                  value={r.ethic}
                  onChange={(e) => reset({ ...r, ...preset(e.target.value as Ethic) })}
                >
                  {Object.keys(frameworks).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
            </div>
            <aside className="glass pulse">
              <button onClick={() => open('metrics')}>
                <h2>Town pulse</h2>
                <Info className="end" />
              </button>
              <button onClick={() => open('people')}>
                <Users />
                Residents <b>{count}</b>
              </button>
              <button onClick={() => open('metrics')}>
                <Heart />
                Well-being <b>{Math.round(pulse.wellbeing)}%</b>
              </button>
              <button onClick={() => open('metrics')}>
                <ShieldCheck />
                Trust <b>{Math.round(pulse.trust)}%</b>
              </button>
            </aside>
            <div className="controls glass row">
              <button
                className="run"
                aria-label={live ? 'Pause' : 'Play'}
                title={live ? 'Pause' : 'Play'}
                onClick={() => {
                  if (tick === horizon) setScene(replay(r, 0))
                  toggle(!live)
                }}
              >
                {live ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
              </button>
              <button
                title="Step one turn"
                disabled={tick === horizon}
                onClick={() => {
                  toggle(false)
                  setScene(step(s, r))
                }}
              >
                <SkipForward fill="currentColor" />
              </button>
              <i />
              <div className="speeds">
                {[1, 2, 5, 10].map((n) => (
                  <button key={n} aria-pressed={speed === n} onClick={() => setSpeed(n)}>
                    {n}×
                  </button>
                ))}
              </div>
              <i />
              <input
                aria-label="Simulation timeline"
                type="range"
                min={0}
                max={horizon}
                value={tick}
                onChange={(e) => seek(+e.target.value)}
                style={{ '--progress': (tick / horizon) * 100 + '%' } as React.CSSProperties}
              />
              <span>{clock.replace('　/　', ' · ')}</span>
              <button title="Restart simulation" onClick={() => open('reset')}>
                <RotateCcw />
              </button>
            </div>
            <button
              className="activity glass"
              title="Activity and residents"
              onClick={() => open('activity')}
            >
              <History />
              Activity
            </button>
          </section>
        )}
        <div hidden={page !== 'Experiments'}>
          <Experiments rules={r} load={reset} busy={setBatch} />
        </div>
        <div hidden={page !== 'Validation'}>
          <Validation key={r.ethic} rules={r} />
        </div>
      </main>
      {modal !== null && (
        <Modal
          close={close}
          title={
            modal === 'activity' || modal === 'people'
              ? 'Town log'
              : modal === 'guide'
                ? 'Model guide'
                : modal === 'rules'
                  ? 'Simulation rules'
                  : modal === 'reset'
                    ? 'Restart Willowbrook?'
                    : modal === 'metrics'
                      ? 'Town metrics'
                      : typeof modal === 'number'
                        ? 'Resident'
                        : 'Event details'
          }
        >
          {modal === 'activity' || modal === 'people' ? (
            <Feed scene={s} open={open} tab={modal} />
          ) : modal === 'guide' ? (
            <Guide />
          ) : modal === 'rules' ? (
            <RulesEditor rules={r} save={reset} cancel={close} />
          ) : modal === 'reset' ? (
            <>
              <p>
                Return to Day 1 with the same seed and rules. This clears the current activity feed.
              </p>
              <div className="row">
                <button className="secondary" onClick={close}>
                  Cancel
                </button>
                <button className="primary end" onClick={() => reset(r)}>
                  Restart
                </button>
              </div>
            </>
          ) : modal === 'metrics' ? (
            <>
              <p>Averages across all twelve residents · Day {day(Math.min(horizon - 1, tick))}</p>
              <div className="facts">
                <span>
                  Health <b>{pulse.health.toFixed(1)}%</b>
                </span>
                <span>
                  Savings <b>${pulse.savings.toFixed(2)}</b>
                </span>
              </div>
              <p>
                Current policy · {r.care} healthcare, ${r.price} per meal, seed {r.seed}.
              </p>
              <h3>Well-being</h3>
              <p>
                50% health, 25% trust and 25% financial security. Each dollar of savings gives 3
                security points, up to 100. These weights are a design choice.
              </p>
              <h3>Health, trust and savings</h3>
              <p>
                Food and treatment affect health. Conversations and assistance affect trust. Savings
                are cash left after earnings, taxes, purchases and gifts.
              </p>
              <h3>Since Day 1</h3>
              <div className="facts">
                <span>
                  Visits{' '}
                  <b>
                    {v.visits} / {v.needs}
                  </b>
                </span>
                <span>
                  Gifts{' '}
                  <b>
                    {v.gifts} / {v.requests}
                  </b>
                </span>
                <span>
                  Meals{' '}
                  <b>
                    {v.meals} / {s.town.tick}
                  </b>
                </span>
                <span>
                  Clinic fund <b>${v.taxes - v.subsidy}</b>
                </span>
              </div>
            </>
          ) : (
            <Detail item={modal} scene={s} open={open} />
          )}
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
