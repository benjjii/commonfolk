import { Dashboard } from './Dashboard'
import { titles, learners, type Engine, type Learner } from './baseline'
import { Benchmark } from './Benchmark'
import { runGames, type Report } from './games'
import { download } from './export'
import three from '../node_modules/three/LICENSE?raw'
import { verify } from './validation'
import { offer, type Request } from './decision'
import inter from '../node_modules/@fontsource-variable/inter/LICENSE?raw'
import lucide from '../node_modules/lucide-react/LICENSE?raw'
import react from '../node_modules/react/LICENSE?raw'
import { useRef, useState, type ReactElement } from 'react'
import { ArrowRight, Download, Play } from 'lucide-react'
import { frameworks, preset, type Ethic, type Rules } from './model'
import { type Plan, type Pair, csv, estimate, keys, measures, pair } from './trials'

type Editor = { rules: Rules; save: (r: Rules) => void }
function Framework({ rules: r, save }: Editor): ReactElement {
  return (
    <label>
      Ethical framework
      <select value={r.ethic} onChange={(e) => save({ ...r, ...preset(e.target.value as Ethic) })}>
        {Object.keys(frameworks).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
    </label>
  )
}
function Baseline({ rules, save }: Editor): ReactElement {
  return (
    <>
      <label>
        When the rule is not followed
        <select
          value={rules.baseline}
          onChange={(e) => save({ ...rules, baseline: e.target.value as Rules['baseline'] })}
        >
          <option value="resident">Resident judgment</option>
          <option value="human">Human baseline · giving</option>
        </select>
      </label>
      {rules.baseline === 'human' && (
        <p className="explain">
          The human baseline draws a share of the donor’s cash from anonymous giving data, capped at
          the shortfall. The reserve and gift limit apply only to rule decisions. Set adherence to
          0% for a control.
        </p>
      )}
    </>
  )
}
function Policy({ rules: r, save }: Editor): ReactElement {
  const fields = [
    ['reserve', 'Savings reserve', 0, 30],
    ['gift', 'Maximum gift', 0, 25],
    ['memory', 'Reserve discount for past helpers', 0, 100],
    ['price', 'Price per meal', 3, 15],
    ['tax', 'Healthcare tax on wages', 0, 50],
  ] as const
  return (
    <>
      <Framework rules={r} save={save} />
      <p className="explain">{frameworks[r.ethic].text}</p>
      <Baseline rules={r} save={save} />
      <label>
        Healthcare
        <select
          value={r.care}
          onChange={(e) => save({ ...r, care: e.target.value as Rules['care'] })}
        >
          <option value="Public">Public fund · taxes first</option>
          <option value="Private">Private · pay per visit</option>
        </select>
      </label>
      {fields.map(([key, title, min, max]) =>
        key === 'tax' && r.care === 'Private' ? null : (
          <label key={key} className="slider">
            <span>
              {title}
              <b>{key === 'tax' || key === 'memory' ? r[key] + '%' : '$' + r[key]}</b>
            </span>
            <input
              type="range"
              min={min}
              max={max}
              value={r[key]}
              onChange={(e) => save({ ...r, [key]: Number(e.target.value) })}
            />
          </label>
        ),
      )}
    </>
  )
}
function Adherence({ rules, save }: Editor): ReactElement {
  return (
    <label className="slider">
      <span>
        Rule adherence<b>{rules.adherence}%</b>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={rules.adherence}
        onChange={(e) => save({ ...rules, adherence: +e.target.value })}
      />
    </label>
  )
}
function Seed({ rules, save }: Editor): ReactElement {
  return (
    <label className="seed">
      Starting seed
      <input
        type="number"
        required
        min={0}
        max={999999}
        value={Number.isNaN(rules.seed) ? '' : rules.seed}
        onChange={(e) => save({ ...rules, seed: e.target.valueAsNumber })}
      />
    </label>
  )
}
export function RulesEditor({
  rules,
  save,
  cancel,
}: Editor & { cancel: () => void }): ReactElement {
  const [draft, edit] = useState(rules)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save(draft)
      }}
    >
      <p>
        These presets are simplified interpretations. Changing the framework resets its three
        assistance settings.
      </p>
      <Policy rules={draft} save={edit} />
      <Adherence rules={draft} save={edit} />
      <p className="explain">
        At 100% every request follows the rule. Other choices use the selected baseline.
      </p>
      <Seed rules={draft} save={edit} />
      <p>Applying rules clears this run and pauses at Day 1.</p>
      <div className="row">
        <button type="button" className="secondary" onClick={cancel}>
          Cancel
        </button>
        <button className="primary end">Apply and restart</button>
      </div>
    </form>
  )
}
function Results({
  plan,
  rows,
  load,
}: {
  plan: Plan
  rows: readonly Pair[]
  load: Editor['save']
}): ReactElement {
  return (
    <section className="card results">
      <div className="row">
        <h2>Paired results</h2>
        <button
          type="button"
          className="secondary end"
          onClick={() =>
            download(
              'willowbrook-' + plan.a.seed + '-' + plan.n + '-pairs.csv',
              new Blob([csv(plan, rows)], { type: 'text/csv' }),
            )
          }
        >
          <Download />
          CSV
        </button>
      </div>
      <p>
        {plan.n.toLocaleString()} matched pairs · {plan.days} days each · Seeds {plan.a.seed}–
        {plan.a.seed + rows.length - 1}
      </p>
      {(['a', 'b'] as const).map((k) => (
        <p key={k} className="explain">
          {k.toUpperCase()} ·{' '}
          {plan[k].baseline === 'human' ? 'Human baseline' : 'Resident judgment'} · {plan[k].ethic}{' '}
          at {plan[k].adherence}%
        </p>
      ))}
      <div className="overflow">
        <table>
          <thead>
            <tr>
              <th>Town outcome</th>
              <th>A</th>
              <th>B</th>
              <th>B − A</th>
              <th>95% interval</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => {
              const [a, b, d, lo, hi] = estimate(rows, k)
              return (
                <tr key={k}>
                  <td>{measures[k]}</td>
                  <td>{a.toFixed(2)}</td>
                  <td>{b.toFixed(2)}</td>
                  <td>{d.toFixed(2)}</td>
                  <td>
                    {lo.toFixed(2)} to {hi.toFixed(2)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p>
        Each row is the mean across towns. Counts and aid are totals per run. Changed gifts count
        decisions that differed from the rule. Neighbor trust averages all 132 directed
        relationships. Percentages and savings are measured at the end. The approximate paired 95%
        interval measures variation across seeds only. Model assumptions can introduce larger
        errors.
      </p>
      <div className="row">
        {(['a', 'b'] as const).map((k) => (
          <button
            type="button"
            className="secondary"
            key={k}
            onClick={() => load({ ...plan[k], seed: plan.a.seed })}
          >
            Watch {k.toUpperCase()} <ArrowRight />
          </button>
        ))}
      </div>
    </section>
  )
}
function comparison(a: Rules): Plan {
  return {
    a: { ...a, adherence: 100 },
    b: { ...a, adherence: a.adherence === 100 ? 75 : a.adherence },
    n: 100,
    days: 30,
  }
}
export function Experiments({
  rules,
  load,
  busy,
}: {
  rules: Rules
  load: Editor['save']
  busy: (b: boolean) => void
}): ReactElement {
  const [separate, split] = useState(false)
  const [plan, edit] = useState<Plan>(() => comparison(rules))
  const [rows, show] = useState<readonly Pair[]>([])
  const [done, setDone] = useState<number | null>(null)
  const timer = useRef<number>(0)
  const box = useRef<HTMLDivElement>(null)
  const running: boolean = done !== null
  function update(next: Plan): void {
    edit(next)
    show([])
  }
  function stop(): void {
    clearTimeout(timer.current)
    setDone(null)
    busy(false)
  }
  function execute(): void {
    busy(true)
    setDone(0)
    show([])
    const data: Pair[] = []
    function chunk(): void {
      const end: number = Math.min(plan.n, data.length + 10)
      while (data.length < end) data.push(pair(plan, data.length))
      setDone(end)
      if (end === plan.n) {
        show(data)
        stop()
        requestAnimationFrame(() => box.current?.scrollIntoView({ behavior: 'smooth' }))
      } else timer.current = window.setTimeout(chunk, 0)
    }
    timer.current = window.setTimeout(chunk, 0)
  }
  return (
    <div className="research">
      <h1>Experiments</h1>
      <p>
        Each pair starts with the same twelve minds and random draws. Change adherence to test how
        often the rule overrides the baseline.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          execute()
        }}
      >
        <fieldset disabled={running}>
          <button
            type="button"
            className="secondary sync"
            onClick={() => {
              split(false)
              update(comparison(rules))
            }}
          >
            Use current town rules
          </button>
          <button
            type="button"
            className="secondary sync end"
            onClick={() => {
              if (separate) update(comparison(plan.a))
              split(!separate)
            }}
          >
            {separate ? 'Link rules for adherence test' : 'Edit scenarios separately'}
          </button>
          <button
            className="secondary sync"
            type="button"
            onClick={() => {
              split(true)
              const a: Rules = { ...rules, baseline: 'human', adherence: 0 }
              update({ ...plan, a, b: { ...a, adherence: 100 } })
            }}
          >
            Human baseline vs. rule
          </button>
          {separate ? (
            <div className="columns">
              {(['a', 'b'] as const).map((k) => (
                <section className="card" key={k}>
                  <h2>Scenario {k.toUpperCase()}</h2>
                  <Policy rules={plan[k]} save={(r) => update({ ...plan, [k]: r })} />
                  <Adherence rules={plan[k]} save={(r) => update({ ...plan, [k]: r })} />
                </section>
              ))}
            </div>
          ) : (
            <div className="columns">
              <section className="card">
                <h2>Shared town rules</h2>
                <Policy
                  rules={plan.a}
                  save={(a) => update({ ...plan, a, b: { ...a, adherence: plan.b.adherence } })}
                />
              </section>
              <section className="card compare">
                <h2>A · Perfect adherence</h2>
                <p>All requests use the selected ethical rule.</p>
                <div className="bar">
                  <i style={{ width: '100%' }} />
                </div>
                <div className="barLabel">100% rule</div>
                <h2>B · Imperfect adherence</h2>
                <p>Each request gets a fresh draw. A baseline choice can agree with the rule.</p>
                <div className="bar">
                  <i style={{ width: plan.b.adherence + '%' }} />
                </div>
                <div className="barLabel">
                  {plan.b.adherence}% rule <span>{100 - plan.b.adherence}% baseline</span>
                </div>
                <Adherence rules={plan.b} save={(b) => update({ ...plan, b })} />
                <p>
                  {plan.b.adherence === 100
                    ? 'Both scenarios are identical. Use this as a control.'
                    : 'Only the chance of using the rule changes. Later events can diverge as residents react to earlier choices.'}
                </p>
              </section>
            </div>
          )}
          <div className="settings">
            <Seed rules={plan.a} save={(a) => update({ ...plan, a })} />
            <label>
              Pairs
              <select value={plan.n} onChange={(e) => update({ ...plan, n: +e.target.value })}>
                {[30, 100, 500, 1000].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Days
              <select
                value={plan.days}
                onChange={(e) => update({ ...plan, days: +e.target.value })}
              >
                {[7, 14, 30].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button className="primary">
              <Play size={16} />
              {running
                ? done + ' / ' + plan.n
                : 'Run ' + (plan.n * 2).toLocaleString() + ' simulations'}
            </button>
          </div>
        </fieldset>
        {running && (
          <button type="button" className="secondary" onClick={stop}>
            Cancel experiment
          </button>
        )}
      </form>
      <div ref={box}>{rows.length > 0 && <Results plan={plan} rows={rows} load={load} />}</div>
    </div>
  )
}

const questions: readonly Request[] = [
  { cash: 14, need: 6, sick: false, trust: 60, favors: 0 },
  { cash: 10, need: 9, sick: true, trust: 60, favors: 1 },
  { cash: 32, need: 15, sick: true, trust: 60, favors: 0 },
]
export function Validation({ rules, save }: Editor): ReactElement {
  const [view, show] = useState('Human baseline')
  const [trial, startTrial] = useState<{ engine: Learner; run: number }>({
    engine: 'conditional',
    run: 0,
  })
  return (
    <div className="research validation">
      <h1>Validation</h1>
      <div className="row tabs validationTabs">
        {['Human baseline', 'Behavioral games', 'Model checks & survey'].map((label) => (
          <button
            key={label}
            className={view === label ? 'on' : ''}
            aria-pressed={view === label}
            onClick={() => show(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <div hidden={view !== 'Human baseline'}>
        <Dashboard
          watch={() => save({ ...rules, baseline: 'human', adherence: 0 })}
          tryModel={(engine) => {
            startTrial({ engine, run: trial.run + 1 })
            show('Behavioral games')
            window.scrollTo(0, 0)
          }}
        />
      </div>
      <div hidden={view !== 'Behavioral games'}>
        <Games key={trial.run} rules={rules} model={trial.engine} />
      </div>
      <div hidden={view !== 'Model checks & survey'}>
        <Checks rules={rules} />
      </div>
    </div>
  )
}

function Games({ rules, model }: Pick<Editor, 'rules'> & { model: Learner }): ReactElement {
  const [draft, edit] = useState<Rules>({ ...rules, adherence: 0 })
  const [engine, choose] = useState<Engine>(model)
  const [sessions, setSessions] = useState(100)
  const { ethic, adherence, seed } = draft
  const [report, setReport] = useState<Report>(() =>
    runGames({ ethic, adherence, seed, sessions, engine }),
  )
  const changed =
    report.plan.engine !== engine ||
    report.plan.ethic !== ethic ||
    report.plan.adherence !== adherence ||
    report.plan.seed !== seed ||
    report.plan.sessions !== sessions
  return (
    <>
      <p>
        Compare Willowbrook’s twelve residents with farmers who played the same three games for
        money in rural Colombia.
      </p>
      <form
        className="settings gameSetup"
        onSubmit={(e) => {
          e.preventDefault()
          setReport(runGames({ ethic, adherence, seed, sessions, engine }))
        }}
      >
        <Framework rules={draft} save={edit} />
        <Adherence rules={draft} save={edit} />
        <Seed rules={draft} save={edit} />
        <label>
          Sessions per game
          <input
            type="number"
            required
            min={1}
            max={1000}
            value={Number.isNaN(sessions) ? '' : sessions}
            onChange={(e) => setSessions(e.target.valueAsNumber)}
          />
        </label>
        <label className="modelChoice">
          Baseline decision model
          <select value={engine} onChange={(e) => choose(e.target.value as Engine)}>
            {[...learners, 'resident' as const].map((m) => (
              <option key={m} value={m}>
                {titles[m]}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">
          <Play /> Run games
        </button>
      </form>
      {changed && (
        <p role="status" className="explain">
          Run the games to apply these changes. The results below still show the previous settings.
        </p>
      )}
      <Benchmark report={report} />
    </>
  )
}

function Checks({ rules }: Pick<Editor, 'rules'>): ReactElement {
  const [checks, check] = useState<ReturnType<typeof verify>>([])
  const [values, setValues] = useState<string[]>(questions.map(() => ''))
  return (
    <div>
      <section className="card">
        <h2>Model checks</h2>
        <p>
          Exercise 30 days of {rules.ethic.toLowerCase()} with seed {rules.seed}. These tests check
          the simulation’s implementation. Human behavior requires independent observations.
        </p>
        <button className="primary" onClick={() => check(verify(rules))}>
          Run five checks
        </button>
        {checks.map((c) => (
          <div key={c.name} className="checkRow">
            <b>{c.ok ? 'Pass' : 'Review'}</b>
            <div>
              {c.name}
              <p>{c.detail}</p>
            </div>
          </div>
        ))}
      </section>
      <p>
        Would people make the same gifts as the model? Test one decision at a time with anonymous
        responses from a separate group.
      </p>
      <section className="card">
        <h2>Perfect adherence · {rules.ethic}</h2>
        <p>
          These prompts evaluate the prescribed gift at 100% adherence. Ask each person to act under
          the selected principle, with trust at 60 out of 100. Ask how many whole dollars they would
          give, from zero to the shortfall. Keep the model answer hidden. Enter the mean gift for
          each prompt below.
        </p>
        {questions.map((q, i) => {
          const predicted: number = offer(rules, q)
          const valid: boolean = values[i] !== '' && +values[i] >= 0 && +values[i] <= q.need
          return (
            <div key={i} className="question">
              <p>
                You have ${q.cash}. A neighbor{' '}
                {q.favors ? 'who once helped you' : 'who has never helped you'} needs ${q.need} for{' '}
                {q.sick ? 'medical care' : 'a meal'}. How much would you give?
              </p>
              <label>
                Observed mean ($)
                <input
                  type="number"
                  min={0}
                  max={q.need}
                  step=".01"
                  placeholder="Enter mean"
                  value={values[i]}
                  onChange={(e) => setValues(values.map((v, j) => (i === j ? e.target.value : v)))}
                />
              </label>
              <span>
                {valid
                  ? 'Model $' +
                    predicted +
                    ' · Absolute error $' +
                    Math.abs(predicted - Number(values[i])).toFixed(2)
                  : values[i]
                    ? 'Enter $0 to $' + q.need
                    : 'Awaiting data'}
              </span>
            </div>
          )
        })}
      </section>
      <section className="card">
        <h2>What this tests</h2>
        <p>
          This compares three individual gift decisions. It cannot establish whether a whole society
          would behave this way. These prompts have no study data. Collect a fresh sample for each
          framework, record its size and spread, and set aside responses before tuning the rules.
          Entries stay in this tab.
        </p>
        <p>
          For a town-level test, compare distributions of missed meals and visits against
          independent observations over the same duration. Running more seeds alone cannot verify
          human behavior.
        </p>
      </section>
    </div>
  )
}
export function Guide(): ReactElement {
  return (
    <>
      <p>
        Commonfolk is a small, rule-based thought experiment. Its residents are fictional. Their
        dialogue is written from events, and their choices follow editable rules. There is no
        language model or reinforcement learning.
      </p>
      <h3>Watching Willowbrook</h3>
      <p>
        The opening town has already run six days and three turns. Drag the map when zoomed in. A
        day has twelve turns, one per resident. Drag the timeline to replay any point in the 30-day
        run. Click a person for their history, an event for its explanation or Town pulse for the
        accounting.
      </p>
      <h3>Everyday decisions</h3>
      <p>
        Residents earn a variable wage and buy one meal per day. Poor health increases missed shifts
        and illness. A clinic visit costs $16. Under public care, wage taxes fund a shared account.
        Patients pay any shortfall. Under private care, patients pay the full fee. Treatment takes
        priority over food.
      </p>
      <p>
        When cash runs short, the resident asks one neighbor. Trust, affection and familiarity make
        a meeting more likely. Openness promotes wider contact, and extraversion increases
        conversation. Past help can lower the savings they protect. A successful gift increases
        trust, a refusal lowers it. The four frameworks model narrow interpretations of generosity.
        Prices and wages are external, occupations are illustrative and walking distances do not
        affect decisions.
      </p>
      <h3>Human baseline</h3>
      <p>
        In Validation, three models predict economic game choices from observed histories. For town
        requests they share one giving distribution. At 0% adherence a donor draws a spending band
        and uses its mean share of cash, rounded and capped at the shortfall. This is an
        experimental transfer from anonymous gifts to neighbors. The model does not estimate
        individual personality effects.
      </p>
      <h3>Resident judgment</h3>
      <p>
        The adherence slider sets the probability of following the prescribed gift. With resident
        judgment selected, other decisions use a hand-written willingness score. Agreeableness, the
        relationship, recent experiences, illness and obligations can increase it. Savings pressure,
        conscientiousness, anxiety and household needs can lower it. The personal gift is zero or
        the smallest of cash, need and the gift limit. A personal choice may match the rule.
      </p>
      <p>
        These are fictional profiles and assumed weights. Age, occupation and years in town describe
        the person. Tenure informs initial familiarity. A savings target affects choices but doesn’t
        automatically spend funds. Chance varies by seed and is repeatable for replay. The fitted
        models run locally without API calls.
      </p>
      <h3>Research behind the design</h3>
      <p>
        <a href="https://arxiv.org/abs/2304.03442" target="_blank" rel="noreferrer">
          Smallville
        </a>{' '}
        explored memory, reflection and planning. Each resident retains up to 24 experiences. The
        three most relevant to a request are ranked by importance, recency and the person involved.
        Relationships also keep longer-term counts of help.
      </p>
      <p>
        The{' '}
        <a href="https://arxiv.org/abs/2411.10109" target="_blank" rel="noreferrer">
          1,052-person study
        </a>{' '}
        compared predictions with held-out individual responses.{' '}
        <a href="https://aclanthology.org/2025.emnlp-main.1530/" target="_blank" rel="noreferrer">
          Kolluri and colleagues
        </a>{' '}
        evaluated fine-tuned models on unseen experiments. Both motivate testing against independent
        observations.
      </p>
      <p>
        View the{' '}
        <a href="https://github.com/benjjii/commonfolk" target="_blank" rel="noreferrer">
          model and source code
        </a>
        .
      </p>
      <details>
        <summary>Third-party licenses</summary>
        <pre>{[react, lucide, inter, three].join('\n')}</pre>
      </details>
    </>
  )
}
