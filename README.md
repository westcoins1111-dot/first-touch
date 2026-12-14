# First Touch

**Which price hit first?** A paper-trade replay for Solana traders who backtest bracket orders. When a candle crosses both a stop and a profit target, a backtest can accidentally award itself a winning trade. First Touch inspects a second, finer-grained series and shows how many outcomes the available data can actually settle.

[Open the live app](https://westcoins1111-dot.github.io/first-touch/) · [CoinGecko onchain candle documentation](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)

## Reproduce a case

The [two-pool study](https://westcoins1111-dot.github.io/first-touch/#study) replays all 96 recorded quarters at 8 bp on each side. Both barriers were touched in 32 SOL/USDC windows and 24 BONK/SOL windows. Minute evidence recovered the order in 26 and 20 respectively. Ten outcomes remain uncertain. On load, the study recalculates the table with the same replay engine used by the interactive chart. Changing the paper order only changes the interactive replay.

1. Open the app with the saved SOL / USDC pool and the default 8 bp stop and target. The 19:15 UTC candle on December 13 crossed both thresholds.
2. Select **Reveal minute bars**. The first touch occurred in the 19:18 UTC minute, on the stop side. The highlighted minute and the expandable price table show the evidence.
3. Select **Try an unresolved case**, then reveal its minutes. Both prices occurred inside a single minute. First Touch keeps both possible threshold returns.
4. Change the pool, window, barriers or costs. Set costs to **10 bp per side** with the default 8 bp thresholds. With minute evidence the target-first rate is still 35.4–47.9%, while **0 of 48** bracket exits are profitable after costs. The panel and JSON report the counts at both resolutions. **Fetch latest 12 hours** reviews a fresh period. **Export replay JSON** includes the inputs, observations, outcome and source URLs.

![The original fifteen-minute candle](docs/candle.png)
![The opened minute-by-minute evidence](docs/minutes.png)
![A case whose ordering remains uncertain](docs/unresolved.png)
![Target-first and profitable exit counts at 10 bp per side](docs/costs.png)

## Setup

Serve the static directory with Python 3 and open localhost port 8080.

```sh
python -m http.server 8080
```

Node 22+ runs the regression suite and can refresh the two checked-in market captures.

```sh
node --test replay.test.mjs
node capture.mjs
```

The browser and both examples work without credentials. To use the CoinGecko Demo onchain endpoint for the capture script, set `COINGECKO_DEMO_API_KEY` in the process environment. The variable is shown in `.env.example`. The browser never reads or sends this key. A new capture changes the available historical cases.

## How CoinGecko API is used

First Touch requests 48 closed fifteen-minute candles and 720 one-minute candles from the same Solana pool, time cutoff, base token and quote denomination. The keyless transport is CoinGecko's GeckoTerminal public API. Supplying a Demo key to the capture script selects the CoinGecko v3 onchain endpoint. The API supplies token mint metadata, OHLC and USD volume. Every replay carries its source queries and capture time. Zero-volume carry-forward candles never trigger a touch.

## How Solana is used

The two markets are separate Orca pools on Solana mainnet. The SOL / USDC replay is denominated in USDC per wrapped SOL. The BONK / SOL replay is in SOL per BONK. The exact pool address and both mints travel with the exported evidence. The app links directly to the pool account on Solscan and operates without wallet access.

## Model and limits

- Each active quarter opens one illustrative long bracket at its reported opening price, expiring after 15 minutes. A basis point is 0.01%. Neither-triggered windows are excluded from the target-first rate. The rate measures barrier order, not profitability.
- When the parent touches both barriers, the engine requires exactly 15 distinct, contiguous valid minutes. Active-minute open, high, low and close must reproduce the parent within a relative price tolerance of 0.00001%. A disagreement or gap leaves the ordering unresolved.
- The first active minute touching exactly one barrier establishes the result. If that minute touches both, either ordering remains possible at this resolution. The source time identifies a minute, not the instant of a fill.
- Illustrative net return is `exit × (1 − cost) / [entry × (1 + cost)] − 1`. Costs are per side. The thresholds represent hypothetical fills with unlimited size. Quotes do not model market impact, latency, gaps through a threshold, network fees or passive order queue position. A no-touch window has no bracket exit.
- The two examples are deliberately selected to illustrate uncertainty. The sensitivity panel includes every available window. The archived observations are a short historical sample, unsuitable for estimating future performance.

Built during the December 2026 CoinGecko Long Tail hackathon as a separate Trading & Financial Markets project by Westcoins Research.
