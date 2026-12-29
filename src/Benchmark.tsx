import { titles } from './baseline'
import { useState, type ReactElement } from 'react'
import { ArrowRight, Download, ExternalLink } from 'lucide-react'
import { download, gameReport, paper, data, bins } from './export'
import { policies, type Report } from './games'
import { distance, metrics, type Metric, type Distribution, type Summary } from './measures'
import { names } from './mind'
import observations from './observations.json' with { type: 'json' }

const labels: Record<Metric, string> = {
  given: 'Dictator Game · given',
  sent: 'Trust Game · sent',
  returned: 'Trust Game · returned',
  contributed: 'Public Goods Game · contributed',
}
const format = (v: number | null): string => (v === null ? 'N/A' : (100 * v).toFixed(1) + '%')
const money = (n: number): string => n.toLocaleString('en-US')
function difference(model: number | null, human: number | null): string {
  if (model === null || human === null) return 'N/A'
  const points = ((model - human) * 100).toFixed(1)
  return (Number(points) > 0 ? '+' : '') + points + ' pp'
}

function Bars({ human, model }: { human: number | null; model: number | null }): ReactElement {
  const scale = Math.max(1, human ?? 0, model ?? 0)
  return (
    <span className="comparisonBars" aria-hidden="true">
      <i style={{ width: (100 * (human ?? 0)) / scale + '%' }} />
      <i style={{ width: (100 * (model ?? 0)) / scale + '%' }} />
    </span>
  )
}

function Histogram({
  metric,
  human,
  model,
}: {
  metric: Metric
  human: Distribution
  model: Distribution
}): ReactElement {
  return (
    <div>
      <h2>{labels[metric]}</h2>
      <p>
        {money(human.n)} human decisions · {money(model.n)} agent decisions
      </p>
      {model.n === 0 && <p>No agent sent money, so there is no return rate to compare.</p>}
      <div className="binRow benchKey">
        <span>Share chosen</span>
        <span />
        <span>Human</span>
        <span>Agent</span>
      </div>
      {bins.slice(0, metric === 'returned' ? 6 : 5).map((label, i) => {
        const observed = human.bins[i] / human.n
        const simulated = model.n === 0 ? null : model.bins[i] / model.n
        return (
          <div key={label} className="binRow">
            <span>{label}</span>
            <Bars human={observed} model={simulated} />
            <span>{format(observed)}</span>
            <span>{format(simulated)}</span>
          </div>
        )
      })}
      <p className="note">
        Each row shows how often players chose that share. Repeated rounds count separately.
      </p>
      {model.n > 0 && (
        <p>
          <strong>{format(distance(human, model))}</strong> of agent choices would have to change
          rows to match the human percentages.
        </p>
      )}
    </div>
  )
}

function Example({ report, metric }: { report: Report; metric: Metric }): ReactElement {
  const { dictator, recipient, trust, publicGoods } = report.sessions[0]
  if (metric === 'given')
    return (
      <>
        <h3>One anonymous decision</h3>
        <p>
          The giver chooses how much of 60,000 Colombian pesos to give away. The recipient starts
          with nothing and cannot respond.
        </p>
        <h3>Session 1 · COP</h3>
        <p>
          {names[dictator.id]} gave {names[recipient.id]} {money(recipient.payoff)} and kept{' '}
          {money(dictator.payoff)}. The choice followed{' '}
          {dictator.basis === 'rule' ? 'the rule' : titles[dictator.basis].toLowerCase()}.
        </p>
      </>
    )
  if (metric === 'contributed')
    return (
      <>
        <h3>Five residents · 15 rounds</h3>
        <p>
          Each starts every round with 1,500 COP. They decide privately, then split twice the pool
          equally. Only the total is announced. The simulation skips three practice rounds.
        </p>
        <h3>Session 1 · Round 1 · COP</h3>
        <table>
          <thead>
            <tr>
              <th>Resident</th>
              <th>Put in</th>
              <th>Earned</th>
            </tr>
          </thead>
          <tbody>
            {publicGoods[0].map((c) => (
              <tr key={c.id}>
                <td>{names[c.id]}</td>
                <td>{money(c.amount)}</td>
                <td>{money(c.payoff)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    )
  return (
    <>
      <h3>One pair · 5 rounds</h3>
      <p>
        Both start each round with 3,000 COP. The transfer triples. The receiver can send back money
        from that sum and their own stake.
      </p>
      <p>
        {metric === 'sent'
          ? 'Sent is the share of the sender’s initial stake.'
          : 'Returned is the mean share of the tripled transfer sent back. We exclude zero transfers. Returns can exceed 100%.'}
      </p>
      <h3>
        Session 1 · {names[trust[0].sender.id]} to {names[trust[0].receiver.id]} · COP
      </h3>
      <table>
        <thead>
          <tr>
            <th>Round</th>
            <th>Sent</th>
            <th>Tripled</th>
            <th>Back</th>
          </tr>
        </thead>
        <tbody>
          {trust.map((r, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{money(r.sender.amount)}</td>
              <td>{money(3 * r.sender.amount)}</td>
              <td>{money(r.receiver.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

export function Benchmark({ report }: { report: Report }): ReactElement {
  const [metric, select] = useState<Metric>('given')
  const [year, setYear] = useState<keyof typeof observations>('2011')
  const human: Summary = observations[year]
  const { plan, summary } = report
  const policy = policies[plan.ethic]
  function save(): void {
    const content = gameReport(report, year)
    download(
      'commonfolk-games-' + year + '-' + plan.seed + '.json',
      new Blob([content], { type: 'application/json' }),
    )
  }
  return (
    <>
      <section className="card scoreboard">
        <div className="row scoreHeading">
          <div aria-live="polite">
            <h2>
              {plan.adherence === 0 ? titles[plan.engine] : plan.ethic} · {plan.adherence}%
              adherence
            </h2>
            <p>
              {money(plan.sessions)} {plan.sessions === 1 ? 'session' : 'sessions'} per game · Seed{' '}
              {plan.seed}{' '}
              {plan.adherence > 0 && plan.adherence < 100 && ' · ' + titles[plan.engine]}
            </p>
          </div>
          <div className="row studyChoice">
            {(['2011', '2014'] as const).map((y) => (
              <button key={y} aria-pressed={year === y} onClick={() => setYear(y)}>
                Study {y}
              </button>
            ))}
          </div>
          <button className="secondary" onClick={save}>
            <Download />
            JSON
          </button>
        </div>
        <div className="scoreLine benchKey">
          <span>Mean share</span>
          <span />
          <span>Human</span>
          <span>Agent</span>
          <span>Gap</span>
        </div>
        {metrics.map((key) => (
          <button
            className="scoreLine"
            key={key}
            onClick={() => select(key)}
            aria-pressed={metric === key}
          >
            <span>
              {labels[key]}
              <ArrowRight />
            </span>
            <Bars human={human[key].mean} model={summary[key].mean} />
            <span>{format(human[key].mean)}</span>
            <span>{format(summary[key].mean)}</span>
            <span>{difference(summary[key].mean, human[key].mean)}</span>
          </button>
        ))}
        <p className="note">
          Gap = agent minus human in percentage points. Select a row to inspect its distribution.
          {plan.engine !== 'resident' &&
            (year === '2011'
              ? ' The 2011 data were used for training.'
              : ' This comparison includes repeat participants. The dashboard tests first-time participants only.')}
        </p>
      </section>
      <section className="card benchDetail">
        <Histogram metric={metric} human={human[metric]} model={summary[metric]} />
        <div>
          <Example report={report} metric={metric} />
        </div>
      </section>
      <section className="card methods">
        <h2>How to read the comparison</h2>
        <p>
          Vélez et al. ran paid experiments with farmers in four Colombian municipalities. This
          sample represents a particular setting. A close mean alone cannot establish that the
          agents behave like people.
        </p>
        <div className="row">
          <a href={paper} target="_blank" rel="noreferrer">
            PLOS ONE · 2016 <ExternalLink />
          </a>
          <a href={data} target="_blank" rel="noreferrer">
            S1 data · CSV <ExternalLink />
          </a>
        </div>
        <details>
          <summary>Human sample and calculations</summary>
          <p>
            Each study has 160 dictator decisions and 320 public goods players. Trust has 158 pairs
            in 2011 and 160 in 2014. We use rounds 1–5 and omit the sixth round with new partners.
            We calculate each mean from individual choices, keeping the sender and receiver records
            separate.
          </p>
          <p>
            For returns we divide each receiver’s payment by three times the positive transfer on
            their record. In 2014, 18 ratios differ from the file’s precomputed values. We use the
            recorded amounts in both years. The study selector changes only the human comparison.
          </p>
          <p>
            Public goods contributions and retained balances disagree in 34 records in 2011 and 45
            in 2014. We use the contribution column, which reproduces the published means.
          </p>
        </details>
        <details>
          <summary>How the residents choose</summary>
          <p>
            Each session draws fresh groups from the same twelve profiles. They start with neutral
            relationships. The games leave the town unchanged. More sessions reduce random variation
            but add no new people.
          </p>
          <p>
            Residents follow the rule on each choice with a probability of {plan.adherence}%. The
            current game rules give {money(policy.gift)} COP, send {money(policy.send)} COP, return{' '}
            {policy.repayMultiple} times the original transfer and contribute{' '}
            {money(policy.contribute)} COP. These are illustrative interpretations. The town’s gift
            limits, savings, health and past favors do not carry over.
          </p>
          {plan.engine === 'resident' ? (
            <>
              <p>
                Personal choices use the town’s willingness formula for agreeableness, trust and
                obligation. Trust starts at 50 out of 100. It tracks the last repayment relative to
                the amount sent or the other four players’ previous average contribution share. A
                larger transfer increases the receiver’s obligation.
              </p>
              <p>
                Willing players choose a random whole peso amount up to their stake. Receivers
                choose up to four times the transfer, so they can use part of their own stake but
                return nothing after a zero transfer.
              </p>
            </>
          ) : (
            <p>
              For other choices the selected model predicts probabilities for five spending bands.
              We sample a band and use its training mean, rounded to pesos. Receivers can draw on
              their whole balance. All models share the one-shot giving distribution. The 2011 data
              helped fit the models. The 2014 comparison here includes returning participants.
            </p>
          )}
        </details>
      </section>
    </>
  )
}
