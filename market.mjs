export const markets = {
  sol: {
    name: 'SOL / USDC',
    address: 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE',
  },
  bonk: {
    name: 'BONK / SOL',
    address: '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9',
  },
}

export async function fetchMarket(key, opts = {}) {
  const market = markets[key]
  if (!market) throw Error('Unknown pool')
  const captured = new Date()
  // Use only closed quarters. Both requests have the same cutoff and denomination.
  const until = Math.floor(captured.getTime() / 900000) * 900 - 1
  const base = opts.key
    ? 'https://api.coingecko.com/api/v3/onchain'
    : 'https://api.geckoterminal.com/api/v2'
  const endpoint =
    base + '/networks/solana/pools/' + market.address + '/ohlcv/minute'
  const urls = [1, 15].map((aggregate) => {
    const query = new URLSearchParams({
      aggregate,
      before_timestamp: until,
      limit: aggregate === 1 ? 720 : 48,
      currency: 'token',
      token: 'base',
      include_empty_intervals: 'true',
    })
    return endpoint + '?' + query
  })
  async function bars(url) {
    const r = await fetch(url, {
      signal: AbortSignal.timeout(16000),
      headers: opts.key ? { 'x-cg-demo-api-key': opts.key } : {},
    })
    if (!r.ok) throw Error('CoinGecko pool API returned HTTP ' + r.status)
    const json = await r.json()
    if (!Array.isArray(json.data?.attributes?.ohlcv_list))
      throw Error('Missing pool candles')
    return json
  }
  const [fine, coarse] = await Promise.all(urls.map(bars))
  if (
    !fine.meta?.base?.address ||
    !fine.meta?.quote?.address ||
    ['base', 'quote'].some(
      (s) => fine.meta[s].address !== coarse.meta?.[s]?.address,
    )
  )
    throw Error('Pool mint metadata mismatch')
  return {
    market,
    captured: captured.toISOString(),
    until,
    base: fine.meta.base,
    quote: fine.meta.quote,
    urls,
    minutes: fine.data.attributes.ohlcv_list
      .filter((r) => r[0] <= until)
      .sort((a, b) => a[0] - b[0]),
    quarters: coarse.data.attributes.ohlcv_list
      .filter((r) => r[0] + 899 <= until)
      .sort((a, b) => a[0] - b[0]),
  }
}
