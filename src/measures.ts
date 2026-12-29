export const metrics = ['given', 'sent', 'returned', 'contributed'] as const
export type Metric = (typeof metrics)[number]
export type Shares = Readonly<Record<Metric, readonly number[]>>
export type Distribution = Readonly<{ n: number; mean: number | null; bins: readonly number[] }>
export type Summary = Readonly<Record<Metric, Distribution>>

/** A receiver can use their own stake. A zero transfer has no defined return rate. */
export function returns(sent: number, returned: number): number[] {
  return sent === 0 ? [] : [returned / (3 * sent)]
}

function distribution(shares: readonly number[]): Distribution {
  const bins: number[] = [0, 0, 0, 0, 0, 0]
  let total = 0
  for (const value of shares) {
    if (!Number.isFinite(value) || value < 0)
      throw new RangeError('Invalid observed share ' + value)
    bins[Math.min(5, Math.ceil(value * 4))]++
    total += value
  }
  return { n: shares.length, mean: shares.length ? total / shares.length : null, bins }
}

export function summarize(s: Shares): Summary {
  return {
    given: distribution(s.given),
    sent: distribution(s.sent),
    returned: distribution(s.returned),
    contributed: distribution(s.contributed),
  }
}

/** Total variation on the displayed bins. It cannot detect differences within a bin. */
export function distance(human: Distribution, model: Distribution): number | null {
  if (!human.n || !model.n) return null
  return (
    human.bins.reduce((sum, n, i) => sum + Math.abs(n / human.n - model.bins[i] / model.n), 0) / 2
  )
}
