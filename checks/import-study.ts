import { readFileSync } from 'node:fs'
import { returns, summarize, type Summary } from '../src/measures.ts'

/** Run node --experimental-strip-types checks/import-study.ts path/to/S1.csv > src/observations.json
 * Vélez et al. (2016), https://doi.org/10.1371/journal.pone.0158878.s006
 * The publisher labels the tab-separated file CSV. Keep only aggregate outcomes.
 */
const file = process.argv[2]
if (!file) throw new TypeError('Supply the local path to the unmodified PLOS S1 data file')
const [header, ...lines] = readFileSync(file, 'latin1').trimEnd().split(/\r?\n/)
const fields = header.split('\t')
const rows = lines.map((line) => line.split('\t'))
function column(key: string): number {
  const index = fields.indexOf(key)
  if (index < 0) throw new RangeError('Missing S1 column ' + key)
  return index
}
const study = column('medicion'),
  game = column('juego'),
  role = column('tipojugador'),
  round = column('ronda')
const sent = column('envioAB'),
  back = column('vueltaBA'),
  contribution = column('aporte'),
  retained = column('dineroquedobp'),
  reciprocity = column('reciprocidad')
function amount(row: string[], index: number, max: number): number {
  const value = Number(row[index])
  if (!row[index] || !Number.isInteger(value) || value < 0 || value > max)
    throw new RangeError('Invalid S1 amount in ' + fields[index] + ' ' + row[index])
  return value
}
function wave(id: string): Summary {
  const records = rows.filter((row) => row[study] === id)
  const trust = records.filter(
    (row) => row[game] === '2' && ['1', '2', '3', '4', '5'].includes(row[round]),
  )
  const publicGoods = records.filter((row) => row[game] === '1')
  const receivers = trust.filter((row) => row[role] === '"B"')
  const conflictingBalances = publicGoods.filter(
    (row) => Number(row[retained]) + Number(row[contribution]) !== 1500,
  ).length
  const conflictingRatios = receivers.filter((row) => {
    const received = 3 * Number(row[sent])
    return (
      received > 0 &&
      Math.abs(Number(row[back]) / received - Number(row[reciprocity].replace(',', '.'))) > 0.00001
    )
  }).length
  console.warn({
    wave: id,
    conflictingBalances,
    conflictingRatios,
    used: 'aporte and recorded transfers',
  })
  const results = summarize({
    given: records
      .filter((row) => row[game] === '3' && row[role] === '"A"')
      .map((row) => amount(row, sent, 60000) / 60000),
    sent: trust.filter((row) => row[role] === '"A"').map((row) => amount(row, sent, 3000) / 3000),
    returned: receivers.flatMap((row) => {
      const transfer = amount(row, sent, 3000)
      return returns(transfer, amount(row, back, 3000 + 3 * transfer))
    }),
    contributed: publicGoods.map((row) => amount(row, contribution, 1500) / 1500),
  })
  if (
    results.given.n !== 160 ||
    results.contributed.n !== 4800 ||
    results.sent.n !== (id === '0' ? 790 : 800) ||
    results.returned.n !== (id === '0' ? 767 : 770)
  )
    throw new RangeError('Unexpected S1 sample size for wave ' + id)
  return results
}
console.log(JSON.stringify({ 2011: wave('0'), 2014: wave('1') }, null, 2))
