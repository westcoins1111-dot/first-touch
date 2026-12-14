// OHLC tuples are [start seconds, open, high, low, close, USD volume].
export function validBar(r) {
  return (
    Array.isArray(r) &&
    r.length === 6 &&
    r.every(Number.isFinite) &&
    Number.isInteger(r[0]) &&
    r[0] >= 0 &&
    r[3] > 0 &&
    r[5] >= 0 &&
    r[3] <= Math.min(r[1], r[4]) &&
    r[2] >= Math.max(r[1], r[4])
  )
}
export function levels(entry, stopBps, targetBps) {
  if (
    ![entry, stopBps, targetBps].every(Number.isFinite) ||
    entry <= 0 ||
    stopBps <= 0 ||
    targetBps <= 0 ||
    stopBps >= 10000
  )
    throw Error('Invalid bracket')
  return {
    stop: entry * (1 - stopBps / 10000),
    target: entry * (1 + targetBps / 10000),
  }
}
function touch(r, bracket) {
  if (r[5] === 0) return 'neither'
  const down = r[3] <= bracket.stop,
    up = r[2] >= bracket.target
  return down && up ? 'both' : down ? 'stop' : up ? 'target' : 'neither'
}
const closeEnough = (a, b) =>
  Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 1e-7
export function replay(parent, minutes, stopBps, targetBps) {
  if (!validBar(parent) || parent[0] % 900 !== 0)
    throw Error('Invalid 15-minute candle')
  const bracket = levels(parent[1], stopBps, targetBps)
  const rows = minutes
    .filter(
      (r) => Array.isArray(r) && r[0] >= parent[0] && r[0] < parent[0] + 900,
    )
    .sort((a, b) => a[0] - b[0])
  const coarse = touch(parent, bracket)
  const result = {
    coarse,
    bracket,
    rows,
    order: coarse,
    first: null,
    coverage: 'complete',
    reason: '',
  }
  const active = rows.filter((r) => r[5] > 0)
  if (
    rows.length !== 15 ||
    rows.some((r, i) => !validBar(r) || r[0] !== parent[0] + i * 60)
  ) {
    result.coverage = 'incomplete'
    result.reason =
      'The source did not supply one valid candle for every minute.'
  } else if (
    parent[5] > 0 &&
    (!active.length ||
      ![
        [active[0][1], parent[1]],
        [Math.max(...active.map((r) => r[2])), parent[2]],
        [Math.min(...active.map((r) => r[3])), parent[3]],
        [active.at(-1)[4], parent[4]],
      ].every(([a, b]) => closeEnough(a, b)))
  ) {
    result.coverage = 'mismatch'
    result.reason =
      'The one-minute opens, extremes or close disagree with the independent 15-minute candle.'
  }
  if (coarse === 'both') {
    result.order = 'unresolved'
    if (result.coverage !== 'complete') return result
    const first = active.find((r) => touch(r, bracket) !== 'neither')
    if (first) {
      result.first = first[0]
      const outcome = touch(first, bracket)
      if (outcome !== 'both') result.order = outcome
      else
        result.reason =
          'Both barriers were touched in the same first minute. Their order is unknown.'
    }
  } else if (result.coverage === 'complete') {
    result.first =
      active.find((r) => touch(r, bracket) !== 'neither')?.[0] ?? null
  }
  return result
}
export function paperReturn(entry, exit, feeBps) {
  if (
    ![entry, exit, feeBps].every(Number.isFinite) ||
    Math.min(entry, exit) <= 0 ||
    feeBps < 0 ||
    feeBps >= 10000
  )
    throw Error('Invalid paper fill')
  const fee = feeBps / 10000
  return (((exit / entry) * (1 - fee)) / (1 + fee) - 1) * 100
}
