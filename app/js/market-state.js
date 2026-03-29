import {
  BASE_PRICE,
  CANDLE_HISTORY_LIMIT,
  CANDLE_VIEW_COUNT,
  LEVERAGE,
  PIPS_PER_PRICE_UNIT,
  STARTING_CASH,
  STARTUP_WARMUP_CANDLES,
  TICKS_PER_CANDLE,
  USD_PER_PIP_PER_10K
} from "./config.js";
import { clamp } from "./utils.js";

export function createCandle(open, high = open, low = open, close = open) {
  return { open, high, low, close };
}

export function createInitialCandles() {
  return Array.from({ length: CANDLE_VIEW_COUNT }, () => createCandle(BASE_PRICE));
}

export function generateBootstrapCandles() {
  const candles = [];
  let price = BASE_PRICE;

  for (let index = 0; index < STARTUP_WARMUP_CANDLES; index += 1) {
    const open = price;
    let high = open;
    let low = open;
    let close = open;

    for (let step = 0; step < TICKS_PER_CANDLE; step += 1) {
      const noise = (Math.random() - 0.5) * 0.0022;
      const drift = Math.sin(index / 7) * 0.00018;
      close = clamp(close + noise + drift, 0.92, 1.28);
      high = Math.max(high, close);
      low = Math.min(low, close);
    }

    candles.push(createCandle(open, high, low, close));
    price = close;
  }

  return candles;
}

export function createInitialState(defaultIndicatorScript) {
  return {
    mode: "running",
    marketTimeMs: 0,
    price: BASE_PRICE,
    lastDelta: 0,
    drift: 0.00002,
    velocity: 0,
    cash: STARTING_CASH,
    realizedPnl: 0,
    position: null,
    candles: createInitialCandles(),
    ticksIntoCandle: 0,
    historyOffset: 0,
    visibleCandleCount: CANDLE_VIEW_COUNT,
    isChartMaximized: false,
    indicatorScript: defaultIndicatorScript,
    indicatorMeta: { name: "Trend Pack" },
    indicators: [],
    indicatorError: "",
    log: [],
    fullscreen: false,
    dragState: null
  };
}

export function getMarginRequired(units, price) {
  return (units * price) / LEVERAGE;
}

export function getOpenPnl(state) {
  if (!state.position) {
    return 0;
  }

  const direction = state.position.side === "long" ? 1 : -1;
  const priceMove = (state.price - state.position.entryPrice) * direction;
  const pips = priceMove * PIPS_PER_PRICE_UNIT;
  return pips * (state.position.units / 10000) * USD_PER_PIP_PER_10K;
}

export function getEquity(state) {
  return state.cash + getOpenPnl(state);
}

function pushCandle(state, nextPrice) {
  const previousClose = state.candles.length
    ? state.candles[state.candles.length - 1].close
    : BASE_PRICE;
  state.candles.push(createCandle(previousClose, nextPrice, nextPrice, nextPrice));
  if (state.candles.length > CANDLE_HISTORY_LIMIT) {
    state.candles.shift();
  }
  state.ticksIntoCandle = 1;
}

export function applyPriceToCandle(state, nextPrice) {
  if (!state.candles.length) {
    state.candles = [createCandle(nextPrice)];
    state.ticksIntoCandle = 1;
    return;
  }

  const currentCandle = state.candles[state.candles.length - 1];
  if (state.ticksIntoCandle >= TICKS_PER_CANDLE) {
    pushCandle(state, nextPrice);
    return;
  }

  currentCandle.high = Math.max(currentCandle.high, nextPrice);
  currentCandle.low = Math.min(currentCandle.low, nextPrice);
  currentCandle.close = nextPrice;
  state.ticksIntoCandle += 1;
}

export function resetSession(state) {
  state.mode = "running";
  state.marketTimeMs = 0;
  state.price = BASE_PRICE;
  state.lastDelta = 0;
  state.drift = 0.00002;
  state.velocity = 0;
  state.cash = STARTING_CASH;
  state.realizedPnl = 0;
  state.position = null;
  state.candles = generateBootstrapCandles();
  state.price = state.candles[state.candles.length - 1].close;
  state.historyOffset = 0;
  state.visibleCandleCount = CANDLE_VIEW_COUNT;
  state.isChartMaximized = false;
  state.ticksIntoCandle = TICKS_PER_CANDLE;
  state.log = [];
  state.dragState = null;
}

export function applyMarketPrice(state, nextPrice) {
  const safePrice = clamp(nextPrice, 0.92, 1.28);
  state.lastDelta = safePrice - state.price;
  state.price = safePrice;
  applyPriceToCandle(state, state.price);
}

export function advanceMarket(state) {
  if (state.mode !== "running") {
    return;
  }

  const noise = (Math.random() - 0.5) * 0.0013;
  state.velocity = (state.velocity * 0.7) + state.drift + noise;
  const previousPrice = state.price;
  state.price = clamp(state.price + state.velocity, 0.92, 1.28);
  state.lastDelta = state.price - previousPrice;

  if (Math.random() < 0.08) {
    state.drift = (Math.random() - 0.5) * 0.00014;
  }

  applyPriceToCandle(state, state.price);
}
