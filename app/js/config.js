export const STARTING_CASH = 10000;
export const MAX_UNITS = 100000;
export const MIN_UNITS = 1000;
export const UNIT_STEP = 1000;
export const LEVERAGE = 20;
export const BASE_PRICE = 1.1;
export const FRAME_MS = 1000 / 60;
export const MARKET_UPDATE_MS = 220;
export const PIPS_PER_PRICE_UNIT = 10000;
export const USD_PER_PIP_PER_10K = 1;
export const CANDLE_VIEW_COUNT = 48;
export const CANDLE_HISTORY_LIMIT = 240;
export const TICKS_PER_CANDLE = 4;
export const STARTUP_WARMUP_CANDLES = 80;
export const HISTORY_STEP = 12;
export const MIN_VISIBLE_CANDLES = 16;
export const MAX_VISIBLE_CANDLES = 120;

export const CHART_FRAME = {
  x: 48,
  y: 72,
  width: 620,
  height: 320
};

export const SCOREBOARD_FRAME = {
  x: 706,
  y: 72,
  width: 206
};

export const TAPE_FRAME = {
  x: 48,
  y: 420,
  width: 864,
  height: 84
};

export const DEFAULT_INDICATOR_SCRIPT = [
  'indicator("Trend Pack", overlay=true)',
  'plot(ta.sma(close, 9), color=color.teal, title="SMA 9")',
  'plot(ta.ema(close, 21), color=color.amber, title="EMA 21")'
].join("\n");
