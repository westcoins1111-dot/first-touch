import { replay } from './replay.mjs'

async function recordedPool(file) {
  const response = await fetch(file)
  if (!response.ok) throw Error('Capture unavailable')
  const data = await response.json()
  const decisions = data.quarters.map(bar => replay(bar, data.minutes, 8, 8))
  const ambiguous = decisions.filter(run => run.coarse === 'both')
  const resolved = ambiguous.filter(run => run.order === 'stop' || run.order === 'target')
  return { name: data.market.name, file, ambiguous: ambiguous.length, resolved: resolved.length }
}

try {
  const pools = await Promise.all(['./sol.json', './bonk.json'].map(recordedPool))
  const rows = document.getElementById('studyRows')
  for (const pool of pools) {
    const row = rows.insertRow()
    const name = document.createElement('th')
    name.scope = 'row'
    const link = document.createElement('a')
    link.href = pool.file
    link.textContent = pool.name
    name.append(link)
    row.append(name)
    for (const count of [pool.ambiguous, pool.resolved, pool.ambiguous - pool.resolved]) {
      row.insertCell().textContent = count
    }
  }
  const ambiguous = pools.reduce((sum, pool) => sum + pool.ambiguous, 0)
  const resolved = pools.reduce((sum, pool) => sum + pool.resolved, 0)
  document.getElementById('studyLead').textContent =
    'Minute bars settled ' + resolved + ' of ' + ambiguous + ' ambiguous windows across two pools.'
  document.getElementById('studyNote').textContent =
    (ambiguous - resolved) + ' windows still had no defensible first exit. This study uses the saved candles and fixed barriers. The replay controls above explore other settings.'
} catch {
  document.getElementById('studyNote').textContent = 'The recorded study could not load both source files.'
}
