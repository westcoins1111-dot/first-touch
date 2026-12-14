import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replay, paperReturn, exitCounts } from './replay.mjs'
const start = 1800000000
test('target order stays fixed as costs eliminate every profitable exit', () => {
  const saved = JSON.parse(readFileSync(new URL('./sol.json', import.meta.url)))
  const windows = saved.quarters.map(parent => ({parent, run: replay(parent, saved.minutes, 8, 8)}))
  for (const resolution of ['coarse', 'order']) {
    const low = exitCounts(windows, resolution, 2)
    const high = exitCounts(windows, resolution, 10)
    assert.deepEqual(low.target, low.profitable)
    assert.deepEqual(high.target, low.target)
    assert.deepEqual(high.profitable, [0, 0])
    assert.ok(low.target[1] > low.target[0])
    assert.equal(high.touched + high.expired, windows.length)
  }
  assert.equal(exitCounts([], 'order', 2).touched, 0)
})
const parent = [start, 100, 103, 97, 100, 15]
const flat = () =>
  Array.from({ length: 15 }, (_, i) => [start + i * 60, 100, 100, 100, 100, 1])
test('independent minute observations establish which barrier came first', () => {
  const minutes = flat()
  minutes[2][3] = 97
  minutes[6][2] = 103
  const r = replay(parent, minutes, 100, 100)
  assert.equal(r.coarse, 'both')
  assert.equal(r.order, 'stop')
  assert.equal(r.first, start + 120)
  minutes[1][2] = 103
  assert.equal(replay(parent, minutes, 100, 100).order, 'target')
})
test('collisions inside one minute remain ambiguous', () => {
  const minutes = flat()
  minutes[0] = [start, 100, 103, 97, 100, 1]
  assert.equal(replay(parent, minutes, 100, 100).order, 'unresolved')
})
test('missing, duplicate and conflicting evidence cannot break a tie', () => {
  for (const mutate of [
    (a) => a.pop(),
    (a) => {
      a[8] = a[7]
    },
    (a) => {
      a[9][2] = 104
    },
  ]) {
    const rows = flat()
    rows[0][3] = 97
    rows[1][2] = 103
    mutate(rows)
    assert.equal(replay(parent, rows, 100, 100).order, 'unresolved')
  }
})
test('zero-volume intervals do not imply a trade and prices beyond the window are ignored', () => {
  const rows = flat()
  rows[0] = [start, 100, 400, 50, 100, 0]
  rows[1][2] = 103
  rows[8][3] = 97
  rows.push([start + 900, 100, 500, 10, 100, 1])
  assert.equal(replay(parent, rows, 100, 100).order, 'target')
  assert.equal(
    replay([start, 100, 100, 100, 100, 0], flat(), 100, 100).coarse,
    'neither',
  )
})
test('round-trip costs apply independently to entry and exit', () => {
  assert.ok(
    Math.abs(paperReturn(100, 101, 20) - ((101 * 0.998) / 100.2 - 1) * 100) <
      1e-12,
  )
  assert.throws(() => paperReturn(0, 1, 2))
  assert.throws(() => replay(parent, flat(), -1, 100))
})
test('both archived markets replay from source and have contrasting cases', () => {
  for (const name of ['sol', 'bonk']) {
    const d = JSON.parse(
      readFileSync(new URL('./' + name + '.json', import.meta.url)),
    )
    const rs = d.quarters.map((p) => replay(p, d.minutes, 8, 8))
    assert.ok(rs.some((r) => r.coarse === 'both' && r.order === 'stop'))
    assert.ok(
      rs.some((r) => r.coverage === 'complete' && r.order === 'unresolved'),
    )
    assert.ok(d.quarters.every((r) => r[0] + 899 <= d.until))
  }
})
