import { writeFile } from 'node:fs/promises'
import { fetchMarket, markets } from './market.mjs'
for (const key of Object.keys(markets)) {
  const data = await fetchMarket(key, {
    key: process.env.COINGECKO_DEMO_API_KEY,
  })
  await writeFile(
    new URL('./' + key + '.json', import.meta.url),
    JSON.stringify(data) + '\n',
  )
  console.log(
    data.market.name,
    data.quarters.length,
    'quarters',
    data.minutes.length,
    'minutes',
    data.captured,
  )
}
