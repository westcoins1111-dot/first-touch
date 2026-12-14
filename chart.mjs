export function drawChart(canvas, parent, result, revealed, quote) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  const left = 12,
    right = w - (w < 450 ? 68 : 86),
    top = 18,
    bottom = h - 27
  const low = Math.min(parent[3], result.bracket.stop),
    high = Math.max(parent[2], result.bracket.target)
  const pad = (high - low) * 0.13
  const y = (p) =>
    top + ((high + pad - p) / (high - low + 2 * pad)) * (bottom - top)
  const x = (i) => left + ((right - left) * (i + 0.5)) / 15
  const fmt = (p) => Number(p.toPrecision(7)).toString()
  ctx.font = '11px Consolas, monospace'
  ctx.fillStyle = '#52645f'
  for (let i = 0; i <= 4; i++) {
    const val = low + ((high - low) * i) / 4,
      at = y(val)
    ctx.strokeStyle = '#e3e7df'
    ctx.beginPath()
    ctx.moveTo(left, at)
    ctx.lineTo(right, at)
    ctx.stroke()
    ctx.fillText(fmt(val), right + 5, at + 4)
  }
  function barrier(p, color) {
    ctx.strokeStyle = color
    ctx.lineWidth = 1.3
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.moveTo(left, y(p))
    ctx.lineTo(right, y(p))
    ctx.stroke()
    ctx.setLineDash([])
  }
  barrier(result.bracket.target, '#008465')
  barrier(result.bracket.stop, '#b34730')
  barrier(parent[1], '#75847e')
  const rows = revealed ? result.rows : [parent]
  for (const row of rows) {
    if (!row.every(Number.isFinite)) continue
    const i = revealed ? (row[0] - parent[0]) / 60 : 7,
      mid = x(i),
      cw = revealed
        ? Math.min(20, (right - left) / 25)
        : Math.min(62, (right - left) / 6)
    if (revealed && row[0] === result.first) {
      ctx.fillStyle = '#dbe4af70'
      ctx.fillRect(
        mid - (right - left) / 30,
        top,
        (right - left) / 15,
        bottom - top,
      )
    }
    ctx.fillStyle = ctx.strokeStyle =
      row[5] === 0 ? '#aab2ac' : row[4] >= row[1] ? '#277b66' : '#b45b4c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(mid, y(row[2]))
    ctx.lineTo(mid, y(row[3]))
    ctx.stroke()
    ctx.fillRect(
      mid - cw / 2,
      Math.min(y(row[1]), y(row[4])),
      cw,
      Math.max(2, Math.abs(y(row[1]) - y(row[4]))),
    )
  }
  ctx.fillStyle = '#476259'
  ctx.textAlign = 'center'
  if (revealed) {
    for (const i of [0, 3, 6, 9, 12, 14])
      ctx.fillText(
        new Date((parent[0] + 60 * i) * 1000).toISOString().slice(11, 16),
        x(i),
        h - 7,
      )
  } else ctx.fillText('One 15-minute candle', x(7), h - 7)
  ctx.textAlign = 'left'
  ctx.fillText(quote, right + 5, 13)
}
