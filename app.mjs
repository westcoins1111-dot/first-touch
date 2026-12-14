import { fetchMarket } from './market.mjs'
import { replay, paperReturn, validBar, exitCounts } from './replay.mjs'
import { drawChart } from './chart.mjs'
const el = (id) => document.getElementById(id)
const clock = (t) => new Date(t * 1000).toISOString().slice(11, 16)
const date = (t) => new Date(t * 1000).toISOString().slice(0, 10)
const fmt = (n) => Number(n.toPrecision(8)).toString()
const pct = (n) => (n > 0 ? '+' : '') + n.toFixed(3) + '%'
const cache = new Map()
let data,
  origin,
  shown = false,
  current,
  outcomes = [],
  rev = 0
function controls() {
  return ['stop', 'target', 'fee'].map((id) => {
    const input = el(id)
    if (!input.checkValidity() || input.value === '')
      throw Error(
        'Enter a whole number in each field within its allowed range.',
      )
    return input.valueAsNumber
  })
}
function chooseExample(kind) {
  const examples = outcomes.filter(
    (x) =>
      x.run.coarse === 'both' &&
      x.run.coverage === 'complete' &&
      (kind === 'uncertain'
        ? x.run.order === 'unresolved'
        : x.run.order !== 'unresolved'),
  )
  if (!examples.length) return false
  // Choose a resolved case with enough preceding minutes to make the sequence visible.
  const item =
    kind === 'uncertain'
      ? examples[0]
      : examples.sort(
          (a, b) => b.run.first - b.parent[0] - (a.run.first - a.parent[0]),
        )[0]
  el('window').value = String(item.parent[0])
  return true
}
function resetWindows() {
  const s = el('window')
  s.replaceChildren()
  for (const p of data.quarters.slice().reverse())
    s.add(new Option(date(p[0]) + ' · ' + clock(p[0]), String(p[0])))
}
function assess() {
  const [stop, target] = controls()
  outcomes = data.quarters.map((parent) => ({
    parent,
    run: replay(parent, data.minutes, stop, target),
  }))
}
function ranges(fee) {
  const touched = outcomes.filter((x) => x.run.coarse !== 'neither')
  const both = touched.filter((x) => x.run.coarse === 'both').length
  const box = el('ranges')
  box.replaceChildren()
  el('batch').textContent =
    both +
    ' of ' +
    outcomes.length +
    ' windows crossed both barriers. ' +
    touched.length +
    ' touched at least one. ' + (outcomes.length - touched.length) + ' expired without an exit.'
  for (const [title, fine] of [
    ['15-minute evidence', false],
    ['With minute evidence', true],
  ]) {
    const counts = exitCounts(outcomes, fine ? 'order' : 'coarse', fee)
    const panel = document.createElement('div')
    const heading = document.createElement('strong')
    heading.textContent = title
    panel.append(heading)
    for (const [label, [low, high]] of [
      ['Target hit first', counts.target], ['Profitable after costs', counts.profitable],
    ]) {
      const line = document.createElement('p')
      const metric = document.createElement('b')
      const range = (a, b) => a === b ? String(a) : a + '–' + b
      metric.textContent = counts.touched
        ? range((100 * low / counts.touched).toFixed(1), (100 * high / counts.touched).toFixed(1)) +
          '% · ' + range(low, high) + ' of ' + counts.touched
        : 'No exits'
      line.append(label, metric)
      panel.append(line)
    }
    box.append(panel)
  }
}
function render() {
  const [, , fee] = controls()
  current = outcomes.find((x) => x.parent[0] === Number(el('window').value))
  if (!current) return
  const { parent, run: r } = current
  el('marketName').textContent = data.market.name + ' · Orca Whirlpool'
  el('stamp').textContent =
    clock(parent[0]) + '–' + clock(parent[0] + 900) + ' UTC'
  el('mode').textContent = shown ? '1-minute evidence' : '15-minute view'
  el('reveal').disabled = false
  el('reveal').textContent = shown
    ? 'Return to 15-minute view'
    : 'Reveal minute bars →'
  const useOther =
    r.coarse === 'both' && r.order === 'unresolved' && r.coverage === 'complete'
  el('example').textContent = useOther
    ? 'Try a resolved case'
    : 'Try an unresolved case'
  el('example').disabled = !outcomes.some(
    (x) =>
      x.run.coarse === 'both' &&
      x.run.coverage === 'complete' &&
      (useOther ? x.run.order !== 'unresolved' : x.run.order === 'unresolved'),
  )
  const effect = shown ? r.order : r.coarse
  el('decision').textContent = {
    both: 'Both prices touched',
    target: 'Target first',
    stop: 'Stop first',
    unresolved: 'Order unresolved',
    neither: 'Neither price touched',
  }[effect]
  const entry = parent[1],
    lo = pct(paperReturn(entry, r.bracket.stop, fee)),
    hi = pct(paperReturn(entry, r.bracket.target, fee))
  el('returns').textContent =
    effect === 'neither'
      ? 'No bracket exit'
      : effect === 'target'
        ? hi
        : effect === 'stop'
          ? lo
          : lo + ' to ' + hi
  let reason =
    effect === 'both'
      ? 'The high crossed the target and the low crossed the stop. This candle permits either outcome.'
      : effect === 'unresolved'
        ? r.reason
        : effect === 'neither'
          ? 'The bracket expired at the end of this window.'
          : 'Only one barrier was reached in the 15-minute view.'
  if (shown && r.first !== null && effect !== 'unresolved')
    reason =
      'The ' +
      (effect === 'target' ? 'target' : 'stop') +
      ' was the first barrier touched in the ' +
      clock(r.first) +
      ' UTC minute.'
  if (shown && r.coverage !== 'complete' && effect !== 'unresolved')
    reason += ' ' + r.reason
  el('reason').textContent = reason
  drawChart(el('chart'), parent, r, shown, data.quote.symbol)
  el('chart').setAttribute(
    'aria-label',
    el('marketName').textContent +
      ', ' +
      el('stamp').textContent +
      '. ' +
      el('decision').textContent +
      '. ' +
      el('reason').textContent,
  )
  const t = el('table')
  t.replaceChildren()
  if (!shown)
    t.textContent =
      'Reveal the minute bars to inspect the underlying observations.'
  else {
    const table = document.createElement('table'),
      head = table.createTHead().insertRow()
    for (const str of ['UTC', 'Open', 'High', 'Low', 'Close', 'Volume (USD)']) {
      const th = document.createElement('th')
      th.textContent = str
      head.append(th)
    }
    const body = table.createTBody()
    for (const row of r.rows) {
      const tr = body.insertRow()
      for (const v of [
        clock(row[0]),
        ...row.slice(1, 5).map(fmt),
        row[5].toFixed(2),
      ])
        tr.insertCell().textContent = v
    }
    t.append(table)
  }
  el('sourceTitle').textContent = origin + ' · ' + date(parent[0])
  el('sourceText').textContent =
    'Base ' +
    data.base.symbol +
    ' priced in ' +
    data.quote.symbol +
    '. Retrieved ' +
    new Date(data.captured).toISOString().slice(0, 19).replace('T', ' ') +
    ' UTC. Prices and thresholds use the pool’s quote token.'
  const links = el('links')
  links.replaceChildren()
  const sources = [
    ['Pool on Solscan', 'https://solscan.io/account/' + data.market.address],
    [
      'CoinGecko pool',
      'https://www.geckoterminal.com/solana/pools/' + data.market.address,
    ],
    ['1-minute source', data.urls[0]],
    ['15-minute source', data.urls[1]],
  ]
  for (const [label, url] of sources) {
    const a = document.createElement('a')
    a.textContent = label
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener'
    links.append(a)
  }
  ranges(fee)
}
async function load(fresh = false) {
  const id = ++rev,
    key = el('pool').value,
    prevKey = data?.market?.address
  el('message').textContent = fresh
    ? 'Fetching matching closed candles from CoinGecko’s onchain data service…'
    : ''
  el('refresh').disabled = true
  try {
    let next, tag
    if (fresh) {
      next = await fetchMarket(key)
      tag = 'Live API capture'
    } else if (cache.has(key)) {
      ;({ next, tag } = cache.get(key))
    } else {
      const res = await fetch('./' + key + '.json')
      if (!res.ok) throw Error('The saved case could not be loaded.')
      next = await res.json()
      tag = 'Recorded API capture'
    }
    if (id !== rev) return
    if (
      !next.quarters.length ||
      !next.quarters.every(validBar) ||
      !next.minutes.every(validBar)
    )
      throw Error('Source returned incomplete or invalid prices.')
    data = next
    origin = tag
    cache.set(key, { next, tag })
    shown = false
    resetWindows()
    assess()
    chooseExample('resolved')
    render()
    el('message').textContent = fresh ? 'Latest closed windows loaded.' : ''
  } catch (e) {
    if (id !== rev) return
    el('message').textContent =
      e.message + (data ? ' · Previous capture is still displayed.' : '')
    if (prevKey)
      el('pool').value =
        Array.from(cache.entries()).find(
          ([, v]) => v.next.market.address === prevKey,
        )?.[0] ?? key
  } finally {
    if (id === rev) el('refresh').disabled = false
  }
}
el('window').onchange = () => {
  shown = false
  render()
}
el('pool').onchange = () => load()
el('refresh').onclick = () => load(true)
el('reveal').onclick = () => {
  shown = !shown
  render()
}
el('example').onclick = () => {
  chooseExample(
    el('example').textContent.includes('unresolved') ? 'uncertain' : 'resolved',
  )
  shown = false
  render()
}
for (const id of ['stop', 'target', 'fee'])
  el(id).oninput = () => {
    const locked = ['window', 'pool', 'refresh', 'export']
    try {
      assess()
      shown = false
      render()
      el('message').textContent = ''
      for (const key of locked) el(key).disabled = false
    } catch (e) {
      el('message').textContent = e.message + ' Showing the last valid bracket.'
      for (const key of [...locked, 'reveal', 'example'])
        el(key).disabled = true
    }
  }
el('export').onclick = () => {
  const [stopBps, targetBps, feeBps] = controls(),
    { parent, run } = current
  const artifact = {
    pool: data.market,
    captured: data.captured,
    source: origin,
    urls: data.urls,
    base: data.base,
    quote: data.quote,
    assumptions: {
      direction: 'long',
      entry: '15-minute open',
      stopBps,
      targetBps,
      feeBpsPerSide: feeBps,
      fill: 'Illustrative threshold fills without market impact or latency',
    },
    candle: parent,
    batch: {
      fifteenMinute: exitCounts(outcomes, 'coarse', feeBps),
      minuteEvidence: exitCounts(outcomes, 'order', feeBps),
    },
    ...run,
    netReturnPercent: {
      stop: paperReturn(parent[1], run.bracket.stop, feeBps),
      target: paperReturn(parent[1], run.bracket.target, feeBps),
    },
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(artifact, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'first-touch-' + parent[0] + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
new ResizeObserver(() => {
  if (current && data)
    drawChart(
      el('chart'),
      current.parent,
      current.run,
      shown,
      data.quote.symbol,
    )
}).observe(el('chart'))
load()
