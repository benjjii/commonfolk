import { useState, type ReactElement } from 'react'
import { ArrowRight, Download, ExternalLink } from 'lucide-react'
import { expectedTransfer, learners, titles, type Learner } from './baseline'
import { download, paper } from './export'
import fitted from './fitted.json' with { type: 'json' }
import './dashboard.css'

const studies = {
  colombia14: 'Colombia · 2014',
  frankfurt: 'Frankfurt · 2019–20',
  validation: 'MIT/Penn · validation',
  gipo: 'GIPO · Game A',
}
const roles = {
  given: 'Dictator giving',
  sent: 'Trust sent',
  returned: 'Trust returned',
  contributed: 'Public goods',
}
type Test = (typeof fitted.scores)[number]
const metrics = ['pooled', ...learners] as const
const format = (n: number): string => n.toLocaleString('en-US')
const pct = (v: number): string => (100 * v).toFixed(1) + '%'
const trainCount = Object.values(fitted.policies).reduce((sum, p) => sum + p.n, 0)
const testCount = fitted.scores.reduce((sum, t) => sum + t.n, 0)
const dg = fitted.dictator

function Comparison({ row }: { row: Test }): ReactElement {
  const best = Math.min(...metrics.map((m) => row.loss[m]))
  return (
    <div className="studyRow">
      <div>
        <b>{roles[row.role as keyof typeof roles]}</b>
        <small>{studies[row.study as keyof typeof studies]}</small>
      </div>
      <span>{format(row.n)}</span>
      {metrics.map((model) => (
        <span
          key={model}
          className={
            best.toFixed(4) === row.loss[model].toFixed(4) && row.role !== 'given' ? 'lowest' : ''
          }
        >
          {row.loss[model].toFixed(4)}
        </span>
      ))}
    </div>
  )
}

function exportScores(selection: readonly Test[]): void {
  const rows = selection.map((t) => [t.study, t.role, t.n, ...metrics.map((m) => t.loss[m])])
  const csv = [['study', 'decision', 'observations', ...metrics], ...rows]
    .map((row) => row.join(','))
    .join('\r\n')
  download('commonfolk-brier-scores.csv', new Blob([csv], { type: 'text/csv' }))
}

const sources = [
  [
    paper,
    'Vélez et al. · Colombia',
    '2011 supplies 6,540 training decisions. The 2014 test includes only participants marked as new. Group members may still have played before.',
  ],
  [
    'https://github.com/Watts-Lab/team-comm-tools-case-study/tree/d04e54ed4966a2167f87dbf82ed9d81e9164098b/data/raw',
    'Alsobay, Watts & Almaatouq · MIT/Penn · 2026',
    'The authors’ learning split supplies 58,247 contributions. Validation uses separate games and player IDs. We excluded missing choices and one game with duplicate player rounds. Rules vary across groups.',
  ],
  [
    'https://osf.io/qcj49/',
    'Frankfurt · Trust and moral feedback · 2022',
    '172 participants played ten rounds with changing partners. We score sending and repayment separately. Some sessions included moral feedback.',
  ],
  [
    'https://osf.io/e3cpn/',
    'Grosz, Fuchs & Back · GIPO · 2025 · CC BY 4.0',
    '371 contributors played four rounds with punishment. We excluded punishment-only roles, pilot, repeat and technical-error records. We use behavior only, without fitting personality effects.',
  ],
  [
    'https://osf.io/4gkb3/',
    'Dictator benchmark · 2025',
    'The workbook reports averages for 93 standard conditions. Each condition counts once, irrespective of its sample size.',
  ],
] as const

export function Dashboard({
  tryModel,
  watch,
}: {
  tryModel: (model: Learner) => void
  watch: () => void
}): ReactElement {
  const [study, filter] = useState('all')
  const [stake, setStake] = useState(50)
  const [selected, select] = useState<Learner>('conditional')
  const rows = fitted.scores.filter((t) => study === 'all' || t.study === study)
  return (
    <div className="lab">
      <div className="labIntro">
        <div>
          <h2>Can the models predict a person’s next choice?</h2>
          <p>
            We fit three models to {format(trainCount)} human decisions and tested them on{' '}
            {format(testCount)} separate decisions. Our tests use recorded game histories.
          </p>
        </div>
        <button className="secondary" onClick={() => exportScores(rows)}>
          <Download /> Scores CSV
        </button>
      </div>
      <section className="card predict">
        <div>
          <h2>Trust after a repayment</h2>
          <p>
            A player sent{' '}
            <select
              aria-label="Previous share sent"
              value={stake}
              onChange={(e) => setStake(Number(e.target.value))}
            >
              {[25, 50, 75, 100].map((v) => (
                <option key={v} value={v}>
                  {v}%
                </option>
              ))}
            </select>{' '}
            of their stake. How much might they send next time?
          </p>
          <select
            aria-label="Baseline model"
            value={selected}
            onChange={(e) => select(e.target.value as Learner)}
          >
            {learners.map((m) => (
              <option key={m} value={m}>
                {titles[m]}
              </option>
            ))}
          </select>
        </div>
        <div aria-live="polite">
          <span>Predicted share next round</span>
          {['Lost money', 'Broke even', 'Made a profit'].map((label, index) => {
            const value = expectedTransfer(selected, stake / 100, index)
            return (
              <div className="givingBar" key={label}>
                <span>{label}</span>
                <span>
                  <i style={{ width: pct(value) }} />
                </span>
                <b>{pct(value)}</b>
              </div>
            )
          })}
        </div>
      </section>
      <section className="card labScores">
        <div className="labTop">
          <div>
            <h2>Prediction error</h2>
            <p>Lower Brier scores are better. Compare models within each row.</p>
          </div>
          <select
            aria-label="Filter test study"
            value={study}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="all">All test studies</option>
            {Object.entries(studies).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </div>
        <div className="studyRow scoreLabels">
          <span>Decision and study</span>
          <span>Choices</span>
          <span>Pooled</span>
          <span>Conditional</span>
          <span>Trees</span>
          <span>Network</span>
        </div>
        {rows.map((row) => (
          <Comparison row={row} key={row.study + row.role} />
        ))}
        <p className="labCaption">
          Pooled uses training frequencies without a player’s history. <b>Highlighted</b> values
          share the lowest displayed error. Small differences can reflect sampling variation.
        </p>
        <details>
          <summary>How we train and score</summary>
          <p>
            The models predict the probability of giving zero or a share in one of four equal
            intervals up to 100%. We sum the five squared probability errors per choice and average
            them within a study and role. The score ranges from 0 to 2. Repeated rounds are separate
            choices, so counts are larger than the number of people.
          </p>
          <p>
            Senders see their previous share and gain or loss. Receivers see their previous share
            and the new transfer. We model returns as a share of all available cash, including the
            receiver’s stake. The games tab reports the conventional share of the tripled transfer
            for positive transfers only.
          </p>
          <p>
            Public goods players use their previous share and how it compared with peers. A separate
            input distinguishes the varied MIT/Penn and GIPO rules from the Colombian protocol. We
            reconstruct peer averages from recorded contributions where needed. Missing feedback is
            marked unknown. We score the next decision using recorded history. In live games, agents
            build their own histories.
          </p>
          <p>
            The conditional model smooths counts with 20 decisions of prior weight. Boosted trees
            use 40 stages of depth two. The neural network has one hidden layer with 12 units. We
            fit each repeated role separately. All three share one empirical distribution for
            anonymous giving, where players have no prior moves.
          </p>
        </details>
      </section>
      <section className="card labTry">
        <div>
          <h2>Run a human baseline</h2>
          <p>
            Try the model above at 0% adherence. Raise adherence with the same seed to compare
            outcomes.
          </p>
        </div>
        <div>
          <span>{titles[selected]}</span>
          <button className="primary" onClick={() => tryModel(selected)}>
            Try in games <ArrowRight />
          </button>
        </div>
      </section>
      <section className="card labGiving">
        <h2>How well does giving transfer?</h2>
        <p>
          Across {dg.n} standard Dictator Game conditions, the average giving rate exceeded our
          Colombian training estimate. We give each condition equal weight.
        </p>
        {(
          [
            ['Training sample', dg.predicted],
            ['External benchmark', dg.mean],
          ] as const
        ).map(([title, v]) => (
          <div className="givingBar" key={title}>
            <span>{title}</span>
            <span>
              <i style={{ width: pct(v) }} />
            </span>
            <b>{pct(v)}</b>
          </div>
        ))}
        <p>
          Mean absolute error across conditions was {(100 * dg.mae).toFixed(1)} percentage points.
          In town, we apply the giving share to each donor’s cash and cap it at the request. This is
          an assumption about mutual aid. These studies do not validate town outcomes.
        </p>
        <button className="secondary" onClick={watch}>
          Start town at 0% adherence <ArrowRight />
        </button>
        <small>Restarts Willowbrook at Day 1 with the shared giving model.</small>
      </section>
      <section className="card labSources">
        <h2>Study sources</h2>
        {sources.map(([url, title, body]) => (
          <div key={url}>
            <a href={url} target="_blank" rel="noreferrer">
              {title} <ExternalLink size={13} />
            </a>
            <p>{body}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
