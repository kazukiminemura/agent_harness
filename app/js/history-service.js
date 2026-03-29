import { CANDLE_VIEW_COUNT, CHART_FRAME } from "./config.js";
import { clamp } from "./utils.js";

export function getVisibleCandles(state) {
  const visibleCount = state.visibleCandleCount || CANDLE_VIEW_COUNT;
  const total = state.candles.length;
  const end = total - state.historyOffset;
  const start = Math.max(0, end - visibleCount);
  return state.candles.slice(start, Math.max(start, end));
}

export function getMaxHistoryOffset(state) {
  const visibleCount = state.visibleCandleCount || CANDLE_VIEW_COUNT;
  return Math.max(0, state.candles.length - visibleCount);
}

export function clampHistoryOffset(state, nextOffset) {
  return clamp(nextOffset, 0, getMaxHistoryOffset(state));
}

export function getIndicatorSlice(state, values, visibleCount) {
  const start = Math.max(0, state.candles.length - state.historyOffset - visibleCount);
  return values.slice(start, start + visibleCount);
}

export function calculateDragShift(startX, currentX, visibleCount = CANDLE_VIEW_COUNT, chartWidth = CHART_FRAME.width) {
  const candleWidth = chartWidth / visibleCount;
  const dragDistance = currentX - startX;
  return Math.round(dragDistance / Math.max(1, candleWidth));
}
