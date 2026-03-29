// Generated runtime bundle for direct file opening. Edit source modules in app/js/.

// ---- config.js ----
const STARTING_CASH = 10000;
const MAX_UNITS = 100000;
const MIN_UNITS = 1000;
const UNIT_STEP = 1000;
const LEVERAGE = 20;
const BASE_PRICE = 1.1;
const FRAME_MS = 1000 / 60;
const MARKET_UPDATE_MS = 220;
const PIPS_PER_PRICE_UNIT = 10000;
const USD_PER_PIP_PER_10K = 1;
const CANDLE_VIEW_COUNT = 48;
const CANDLE_HISTORY_LIMIT = 240;
const TICKS_PER_CANDLE = 4;
const STARTUP_WARMUP_CANDLES = 80;
const HISTORY_STEP = 12;
const MIN_VISIBLE_CANDLES = 16;
const MAX_VISIBLE_CANDLES = 120;

const CHART_FRAME = {
  x: 48,
  y: 72,
  width: 620,
  height: 320
};

const SCOREBOARD_FRAME = {
  x: 706,
  y: 72,
  width: 206
};

const TAPE_FRAME = {
  x: 48,
  y: 420,
  width: 864,
  height: 84
};

const DEFAULT_INDICATOR_SCRIPT = [
  'indicator("Trend Pack", overlay=true)',
  'plot(ta.sma(close, 9), color=color.teal, title="SMA 9")',
  'plot(ta.ema(close, 21), color=color.amber, title="EMA 21")'
].join("\n");


// ---- utils.js ----
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

function formatPrice(value) {
  return value.toFixed(4);
}


// ---- history-service.js ----
function getVisibleCandles(state) {
  const visibleCount = state.visibleCandleCount || CANDLE_VIEW_COUNT;
  const total = state.candles.length;
  const end = total - state.historyOffset;
  const start = Math.max(0, end - visibleCount);
  return state.candles.slice(start, Math.max(start, end));
}

function getMaxHistoryOffset(state) {
  const visibleCount = state.visibleCandleCount || CANDLE_VIEW_COUNT;
  return Math.max(0, state.candles.length - visibleCount);
}

function clampHistoryOffset(state, nextOffset) {
  return clamp(nextOffset, 0, getMaxHistoryOffset(state));
}

function getIndicatorSlice(state, values, visibleCount) {
  const start = Math.max(0, state.candles.length - state.historyOffset - visibleCount);
  return values.slice(start, start + visibleCount);
}

function calculateDragShift(startX, currentX, visibleCount = CANDLE_VIEW_COUNT, chartWidth = CHART_FRAME.width) {
  const candleWidth = chartWidth / visibleCount;
  const dragDistance = currentX - startX;
  return Math.round(dragDistance / Math.max(1, candleWidth));
}


// ---- market-state.js ----
function createCandle(open, high = open, low = open, close = open) {
  return { open, high, low, close };
}

function createInitialCandles() {
  return Array.from({ length: CANDLE_VIEW_COUNT }, () => createCandle(BASE_PRICE));
}

function generateBootstrapCandles() {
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

function createInitialState(defaultIndicatorScript) {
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

function getMarginRequired(units, price) {
  return (units * price) / LEVERAGE;
}

function getOpenPnl(state) {
  if (!state.position) {
    return 0;
  }

  const direction = state.position.side === "long" ? 1 : -1;
  const priceMove = (state.price - state.position.entryPrice) * direction;
  const pips = priceMove * PIPS_PER_PRICE_UNIT;
  return pips * (state.position.units / 10000) * USD_PER_PIP_PER_10K;
}

function getEquity(state) {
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

function applyPriceToCandle(state, nextPrice) {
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

function resetSession(state) {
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

function applyMarketPrice(state, nextPrice) {
  const safePrice = clamp(nextPrice, 0.92, 1.28);
  state.lastDelta = safePrice - state.price;
  state.price = safePrice;
  applyPriceToCandle(state, state.price);
}

function advanceMarket(state) {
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


// ---- indicator-service.js ----
class IndicatorService {
  getSeriesBySource(candles, source) {
    return candles.map((candle) => candle[source]);
  }

  calculateSma(values, length) {
    const result = Array(values.length).fill(null);
    let rollingSum = 0;

    for (let index = 0; index < values.length; index += 1) {
      rollingSum += values[index];
      if (index >= length) {
        rollingSum -= values[index - length];
      }
      if (index >= length - 1) {
        result[index] = rollingSum / length;
      }
    }

    return result;
  }

  calculateEma(values, length) {
    const result = Array(values.length).fill(null);
    const multiplier = 2 / (length + 1);
    let ema = null;

    for (let index = 0; index < values.length; index += 1) {
      const value = values[index];
      ema = ema === null ? value : ((value - ema) * multiplier) + ema;
      if (index >= length - 1) {
        result[index] = ema;
      }
    }

    return result;
  }

  parseColorToken(token) {
    const palette = {
      teal: "#0b7a75",
      amber: "#c46d2d",
      red: "#b42318",
      green: "#0f8a42",
      blue: "#225ea8",
      white: "#f9f6ef"
    };

    if (!token) {
      return "#225ea8";
    }

    const match = token.match(/color\.(\w+)/);
    return match && palette[match[1]] ? palette[match[1]] : "#225ea8";
  }

  detectUnsupportedFeatures(lines) {
    const checks = [
      { pattern: /\binput\.(int|bool|float|string)\s*\(/, label: "input.*" },
      { pattern: /\bta\.pivot(high|low)\s*\(/, label: "ta.pivothigh / ta.pivotlow" },
      { pattern: /\bplotshape\s*\(/, label: "plotshape(...)" },
      { pattern: /\bbgcolor\s*\(/, label: "bgcolor(...)" },
      { pattern: /\bline\.new\s*\(/, label: "line.new(...)" },
      { pattern: /\blabel\.new\s*\(/, label: "label.new(...)" },
      { pattern: /\bbox\.(new|set_)\s*\(/, label: "box.new / box.set_*" },
      { pattern: /\btable\.(new|cell)\s*\(/, label: "table.new / table.cell" },
      { pattern: /\bvar\s+(bool|float|int|string|box|table|label|line)\b/, label: "persistent var state" },
      { pattern: /\bif\b/, label: "bar-by-bar conditional state logic" }
    ];

    return checks
      .filter((check) => lines.some((line) => check.pattern.test(line)))
      .map((check) => check.label);
  }

  compile(script) {
    const lines = script
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("//"));

    if (!lines.length) {
      throw new Error("Indicator script is empty.");
    }

    const header = lines.find((line) => line.startsWith("indicator("));
    if (!header) {
      throw new Error("Missing indicator(...) declaration.");
    }

    const headerMatch = header.match(/indicator\(\s*"([^"]+)"/);
    const indicatorName = headerMatch ? headerMatch[1] : "Custom Indicator";
    const plotLines = lines.filter((line) => line.startsWith("plot("));

    if (!plotLines.length) {
      const unsupported = this.detectUnsupportedFeatures(lines);
      if (unsupported.length) {
        throw new Error(
          `This Pine script uses unsupported features: ${unsupported.slice(0, 5).join(", ")}. ` +
          "Currently supported: plot(ta.sma(...)) and plot(ta.ema(...))."
        );
      }
      throw new Error("Add at least one supported plot(...) line.");
    }

    const indicators = plotLines.map((line) => {
      const plotMatch = line.match(
        /^plot\(\s*ta\.(sma|ema)\((open|high|low|close)\s*,\s*(\d+)\)\s*(?:,\s*(.*))?\)$/
      );

      if (!plotMatch) {
        throw new Error(
          "Only plot(ta.sma(source, length), ...) and plot(ta.ema(source, length), ...) are supported."
        );
      }

      const optionsText = plotMatch[4] || "";
      const titleMatch = optionsText.match(/title\s*=\s*"([^"]+)"/);
      const length = Number(plotMatch[3]);

      if (!Number.isInteger(length) || length < 1 || length > 200) {
        throw new Error("Indicator length must be between 1 and 200.");
      }

      return {
        method: plotMatch[1],
        source: plotMatch[2],
        length,
        color: this.parseColorToken(optionsText),
        title: titleMatch ? titleMatch[1] : `${plotMatch[1].toUpperCase()} ${length}`,
        values: []
      };
    });

    return {
      name: indicatorName,
      indicators
    };
  }

  evaluateIndicator(spec, candles) {
    const sourceValues = this.getSeriesBySource(candles, spec.source);
    if (spec.method === "sma") {
      return this.calculateSma(sourceValues, spec.length);
    }
    if (spec.method === "ema") {
      return this.calculateEma(sourceValues, spec.length);
    }
    return Array(sourceValues.length).fill(null);
  }

  refresh(indicators, candles) {
    return indicators.map((indicator) => ({
      ...indicator,
      values: this.evaluateIndicator(indicator, candles)
    }));
  }
}


// ---- renderer.js ----
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  }

  draw(state) {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#faf3e6");
    gradient.addColorStop(1, "#ecdab8");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const chartFrame = this.getChartFrame(state);
    this.drawPriceChart(state, chartFrame.x, chartFrame.y, chartFrame.width, chartFrame.height);

    if (!state.isChartMaximized) {
      this.drawScoreboard(state, SCOREBOARD_FRAME.x, SCOREBOARD_FRAME.y, SCOREBOARD_FRAME.width);
      this.drawTape(state, TAPE_FRAME.x, TAPE_FRAME.y, TAPE_FRAME.width, TAPE_FRAME.height);
    }

    ctx.fillStyle = "#5e6b75";
    ctx.font = "14px Georgia";
    ctx.fillText(
      "Origin: top-left, x increases right, y increases down. Press F for fullscreen.",
      48,
      36
    );

    if (state.position) {
      ctx.fillStyle = state.position.side === "long" ? "#0b7a75" : "#c46d2d";
      ctx.font = "700 16px Georgia";
      ctx.fillText(
        `${state.position.side === "long" ? "LONG" : "SHORT"} ${state.position.units.toLocaleString()} @ ${formatPrice(state.position.entryPrice)}`,
        48,
        state.isChartMaximized ? chartFrame.y + chartFrame.height + 28 : 398
      );
    }

    this.drawOverlay(state);
  }

  drawGrid(x, y, width, height) {
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = "rgba(31, 42, 51, 0.08)";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 5; i += 1) {
      const lineY = y + (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x, lineY);
      ctx.lineTo(x + width, lineY);
      ctx.stroke();
    }

    for (let i = 0; i <= 7; i += 1) {
      const lineX = x + (width / 7) * i;
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.lineTo(lineX, y + height);
      ctx.stroke();
    }

    ctx.restore();
  }

  getChartFrame(state) {
    if (!state.isChartMaximized) {
      return CHART_FRAME;
    }

    return {
      x: 48,
      y: 72,
      width: this.canvas.width - 96,
      height: this.canvas.height - 150
    };
  }

  drawPriceChart(state, x, y, width, height) {
    const { ctx } = this;
    const visibleCandles = getVisibleCandles(state);
    const lows = visibleCandles.map((candle) => candle.low);
    const highs = visibleCandles.map((candle) => candle.high);
    const low = Math.min(...lows) - 0.0025;
    const high = Math.max(...highs) + 0.0025;
    const range = Math.max(0.0001, high - low);

    this.drawGrid(x, y, width, height);

    const candleWidth = width / Math.max(1, visibleCandles.length);
    const bodyWidth = Math.max(6, candleWidth * 0.58);

    visibleCandles.forEach((candle, index) => {
      const centerX = x + (index * candleWidth) + (candleWidth / 2);
      const openY = y + height - (((candle.open - low) / range) * height);
      const closeY = y + height - (((candle.close - low) / range) * height);
      const highY = y + height - (((candle.high - low) / range) * height);
      const lowY = y + height - (((candle.low - low) / range) * height);
      const bodyTop = Math.min(openY, closeY);
      const bodyHeight = Math.max(2, Math.abs(closeY - openY));
      const bullish = candle.close >= candle.open;

      ctx.save();
      ctx.strokeStyle = bullish ? "#0f8a42" : "#b42318";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX, highY);
      ctx.lineTo(centerX, lowY);
      ctx.stroke();
      ctx.fillStyle = bullish ? "rgba(15, 138, 66, 0.78)" : "rgba(180, 35, 24, 0.78)";
      ctx.strokeStyle = bullish ? "#0f8a42" : "#b42318";
      ctx.lineWidth = 1.5;
      ctx.fillRect(centerX - (bodyWidth / 2), bodyTop, bodyWidth, bodyHeight);
      ctx.strokeRect(centerX - (bodyWidth / 2), bodyTop, bodyWidth, bodyHeight);
      ctx.restore();
    });

    state.indicators.forEach((indicator) => {
      const visibleValues = getIndicatorSlice(state, indicator.values, visibleCandles.length);
      ctx.save();
      ctx.beginPath();
      let started = false;

      visibleValues.forEach((value, index) => {
        if (value === null) {
          return;
        }

        const centerX = x + (index * candleWidth) + (candleWidth / 2);
        const valueY = y + height - (((value - low) / range) * height);
        if (!started) {
          ctx.moveTo(centerX, valueY);
          started = true;
        } else {
          ctx.lineTo(centerX, valueY);
        }
      });

      ctx.strokeStyle = indicator.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    });

    if (state.position) {
      const entryRatio = (state.position.entryPrice - low) / range;
      const entryY = y + height - (entryRatio * height);
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = state.position.side === "long" ? "#0b7a75" : "#c46d2d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, entryY);
      ctx.lineTo(x + width, entryY);
      ctx.stroke();
      ctx.restore();
    }

    const lastVisibleCandle = visibleCandles[visibleCandles.length - 1];
    const deltaText = `${state.lastDelta >= 0 ? "+" : ""}${formatPrice(state.lastDelta)}`;
    const headerLabel = state.historyOffset === 0 ? "Live" : `Past -${state.historyOffset}`;
    ctx.fillStyle = "#1f2a33";
    ctx.font = "700 16px Georgia";
    ctx.fillText(`EUR/USD ${formatPrice(state.price)}`, x, y - 12);
    ctx.font = "14px Georgia";
    ctx.fillStyle = state.lastDelta >= 0 ? "#0f8a42" : "#b42318";
    ctx.fillText(`${headerLabel} C ${formatPrice(lastVisibleCandle.close)}  ${deltaText}`, x + width - 210, y - 12);

    if (state.indicators.length) {
      ctx.font = "13px Georgia";
      state.indicators.forEach((indicator, index) => {
        ctx.fillStyle = indicator.color;
        ctx.fillText(indicator.title, x + 8 + (index * 92), y + height + 24);
      });
    }
  }

  drawScoreboard(state, x, y, width) {
    const { ctx } = this;
    const openPnl = getOpenPnl(state);
    const equity = getEquity(state);
    const rows = [
      ["Pair", "EUR/USD"],
      ["Cash", formatMoney(state.cash)],
      ["Equity", formatMoney(equity)],
      ["Open PnL", formatMoney(openPnl)],
      ["Realized", formatMoney(state.realizedPnl)]
    ];

    ctx.save();
    ctx.fillStyle = "rgba(255, 250, 242, 0.92)";
    this.roundRect(x, y, width, 166, 18, true, false);
    ctx.fillStyle = "#1f2a33";
    ctx.font = "700 14px Georgia";
    rows.forEach((row, index) => {
      const rowY = y + 28 + (index * 28);
      ctx.fillStyle = "#5e6b75";
      ctx.fillText(row[0], x + 18, rowY);
      ctx.fillStyle = row[0] === "Open PnL" ? (openPnl >= 0 ? "#0f8a42" : "#b42318") : "#1f2a33";
      ctx.fillText(row[1], x + width - 140, rowY);
    });
    ctx.restore();
  }

  drawTape(state, x, y, width, height) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = "rgba(255, 250, 242, 0.92)";
    this.roundRect(x, y, width, height, 18, true, false);
    ctx.fillStyle = "#1f2a33";
    ctx.font = "700 14px Georgia";
    ctx.fillText("Trade Tape", x + 16, y + 24);
    ctx.font = "13px Georgia";

    state.log.slice(0, 4).forEach((entry, index) => {
      const textY = y + 52 + (index * 24);
      ctx.fillStyle = entry.tone === "profit" ? "#0f8a42" : entry.tone === "loss" ? "#b42318" : "#41515d";
      ctx.fillText(entry.message, x + 16, textY, width - 32);
    });

    ctx.restore();
  }

  drawOverlay(state) {
    if (state.mode !== "game_over") {
      return;
    }

    const { ctx, canvas } = this;
    ctx.save();
    ctx.fillStyle = "rgba(31, 42, 51, 0.22)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255, 248, 239, 0.95)";
    this.roundRect(250, 165, 460, 170, 24, true, false);
    ctx.fillStyle = "#1f2a33";
    ctx.font = "700 34px Georgia";
    ctx.fillText("Margin Call", 385, 225);
    ctx.font = "16px Georgia";
    ctx.fillStyle = "#5e6b75";
    ctx.fillText("Your equity fell to zero. Reset to open a new session.", 304, 265);
    ctx.fillText("Try smaller positions or faster exits on the next run.", 318, 292);
    ctx.restore();
  }

  roundRect(x, y, width, height, radius, fill, stroke) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
    if (fill) {
      ctx.fill();
    }
    if (stroke) {
      ctx.stroke();
    }
  }
}


// ---- ui-service.js ----
class UiService {
  constructor(documentRef) {
    this.document = documentRef;
    this.elements = this.getUiElements();
  }

  getUiElements() {
    return {
      cashValue: this.document.getElementById("cashValue"),
      equityValue: this.document.getElementById("equityValue"),
      openPnlValue: this.document.getElementById("openPnlValue"),
      realizedPnlValue: this.document.getElementById("realizedPnlValue"),
      positionSide: this.document.getElementById("positionSide"),
      entryPrice: this.document.getElementById("entryPrice"),
      positionUnits: this.document.getElementById("positionUnits"),
      marginUsed: this.document.getElementById("marginUsed"),
      statusBanner: this.document.getElementById("statusBanner"),
      unitsInput: this.document.getElementById("unitsInput"),
      buyButton: this.document.getElementById("buyButton"),
      sellButton: this.document.getElementById("sellButton"),
      closeButton: this.document.getElementById("closeButton"),
      resetButton: this.document.getElementById("resetButton"),
      backHistoryButton: this.document.getElementById("backHistoryButton"),
      forwardHistoryButton: this.document.getElementById("forwardHistoryButton"),
      latestHistoryButton: this.document.getElementById("latestHistoryButton"),
      zoomInButton: this.document.getElementById("zoomInButton"),
      zoomOutButton: this.document.getElementById("zoomOutButton"),
      toggleChartSizeButton: this.document.getElementById("toggleChartSizeButton"),
      openChartWindowButton: this.document.getElementById("openChartWindowButton"),
      historyStatus: this.document.getElementById("historyStatus"),
      zoomStatus: this.document.getElementById("zoomStatus"),
      logPanel: this.document.getElementById("logPanel"),
      indicatorScriptInput: this.document.getElementById("indicatorScriptInput"),
      applyIndicatorButton: this.document.getElementById("applyIndicatorButton"),
      indicatorStatus: this.document.getElementById("indicatorStatus")
    };
  }

  renderLog(state) {
    this.elements.logPanel.innerHTML = "";
    for (const entry of state.log) {
      const node = this.document.createElement("div");
      node.className = ["log-entry", entry.tone].filter(Boolean).join(" ");
      node.textContent = `${entry.time}: ${entry.message}`;
      this.elements.logPanel.appendChild(node);
    }
  }

  syncHud(state) {
    const openPnl = getOpenPnl(state);
    const equity = getEquity(state);

    this.elements.cashValue.textContent = formatMoney(state.cash);
    this.elements.equityValue.textContent = formatMoney(equity);
    this.elements.openPnlValue.textContent = formatMoney(openPnl);
    this.elements.realizedPnlValue.textContent = formatMoney(state.realizedPnl);
    this.elements.openPnlValue.className = `metric-value ${openPnl >= 0 ? "profit" : "loss"}`;
    this.elements.realizedPnlValue.className = `metric-value ${state.realizedPnl >= 0 ? "profit" : "loss"}`;

    if (state.position) {
      this.elements.positionSide.textContent = state.position.side === "long" ? "Long" : "Short";
      this.elements.entryPrice.textContent = formatPrice(state.position.entryPrice);
      this.elements.positionUnits.textContent = state.position.units.toLocaleString();
      this.elements.marginUsed.textContent = formatMoney(
        getMarginRequired(state.position.units, state.position.entryPrice)
      );
    } else {
      this.elements.positionSide.textContent = "Flat";
      this.elements.entryPrice.textContent = "-";
      this.elements.positionUnits.textContent = "0";
      this.elements.marginUsed.textContent = formatMoney(0);
    }

    this.syncSessionStatus(state);
    this.syncHistoryStatus(state);
  }

  syncSessionStatus(state) {
    if (state.mode === "game_over") {
      this.elements.statusBanner.textContent = "Game over";
      this.elements.statusBanner.className = "status danger";
    } else if (state.position) {
      this.elements.statusBanner.textContent = "Position open";
      this.elements.statusBanner.className = "status";
    } else {
      this.elements.statusBanner.textContent = "Trading active";
      this.elements.statusBanner.className = "status";
    }

    const tradingLocked = state.mode !== "running" || Boolean(state.position);
    this.elements.buyButton.disabled = tradingLocked;
    this.elements.sellButton.disabled = tradingLocked;
    this.elements.closeButton.disabled = state.mode !== "running" || !state.position;
    this.elements.unitsInput.disabled = state.mode !== "running" || Boolean(state.position);
  }

  syncHistoryStatus(state) {
    const maxOffset = getMaxHistoryOffset(state);
    this.elements.backHistoryButton.disabled = maxOffset === 0 || state.historyOffset >= maxOffset;
    this.elements.forwardHistoryButton.disabled = state.historyOffset === 0;
    this.elements.latestHistoryButton.disabled = state.historyOffset === 0;

    if (state.historyOffset === 0) {
      this.elements.historyStatus.textContent = "Viewing latest candles.";
    } else if (state.dragState) {
      this.elements.historyStatus.textContent = `Dragging through ${state.historyOffset} candle(s) back.`;
    } else {
      this.elements.historyStatus.textContent = `Viewing ${state.historyOffset} candle(s) back from live.`;
    }

    if (this.elements.zoomStatus) {
      this.elements.zoomStatus.textContent = `Zoom ${state.visibleCandleCount} candles.`;
    }
    if (this.elements.toggleChartSizeButton) {
      this.elements.toggleChartSizeButton.textContent = state.isChartMaximized ? "Restore Layout" : "Expand Chart";
    }
    if (this.elements.zoomInButton) {
      this.elements.zoomInButton.disabled = state.visibleCandleCount <= 16;
    }
    if (this.elements.zoomOutButton) {
      this.elements.zoomOutButton.disabled = state.visibleCandleCount >= 120;
    }
  }
}


// ---- app-controller.js ----
class AppController {
  constructor(documentRef, windowRef) {
    this.document = documentRef;
    this.window = windowRef;
    this.canvas = this.document.getElementById("gameCanvas");
    this.renderer = new Renderer(this.canvas);
    this.indicatorService = new IndicatorService();
    this.uiService = new UiService(this.document);
    this.state = createInitialState(DEFAULT_INDICATOR_SCRIPT);
    this.animationFrameId = 0;
    this.previousTimestamp = 0;
    this.automationResultNode = this.document.getElementById("automationResult");
    this.ui = this.uiService.elements;
  }

  initialize() {
    this.applyQueryLayout();
    this.bindEvents();
    this.ui.indicatorScriptInput.value = this.state.indicatorScript;
    this.resetGame();
    this.renderer.draw(this.state);
    this.animationFrameId = this.window.requestAnimationFrame((timestamp) => this.frame(timestamp));

    const scenario = new URLSearchParams(this.window.location.search).get("scenario");
    if (scenario) {
      this.window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = 0;
      this.runValidationScenario(scenario);
    }

    this.window.render_game_to_text = () => this.renderGameToText();
    this.window.advanceTime = (ms) => this.advanceTime(ms);
  }

  isChartOnlyMode() {
    return new URLSearchParams(this.window.location.search).get("chart-only") === "1";
  }

  applyQueryLayout() {
    if (this.isChartOnlyMode()) {
      this.document.body.classList.add("chart-only");
      this.state.isChartMaximized = true;
      this.applyChartLayout();
    }
  }

  applyChartLayout() {
    if (this.state.isChartMaximized) {
      this.document.body.classList.add("chart-maximized");
      if (this.document.fullscreenElement !== this.canvas.parentElement) {
        this.canvas.width = 1280;
        this.canvas.height = 760;
      }
    } else {
      this.document.body.classList.remove("chart-maximized");
      if (this.document.fullscreenElement !== this.canvas.parentElement) {
        this.canvas.width = 960;
        this.canvas.height = 540;
      }
    }
  }

  bindEvents() {
    this.ui.buyButton.addEventListener("click", () => this.openPosition("long"));
    this.ui.sellButton.addEventListener("click", () => this.openPosition("short"));
    this.ui.closeButton.addEventListener("click", () => this.closePosition());
    this.ui.resetButton.addEventListener("click", () => this.resetGame());
    this.ui.backHistoryButton.addEventListener("click", () => this.setHistoryOffset(this.state.historyOffset + HISTORY_STEP));
    this.ui.forwardHistoryButton.addEventListener("click", () => this.setHistoryOffset(this.state.historyOffset - HISTORY_STEP));
    this.ui.latestHistoryButton.addEventListener("click", () => this.setHistoryOffset(0));
    this.ui.zoomInButton.addEventListener("click", () => this.zoomIn());
    this.ui.zoomOutButton.addEventListener("click", () => this.zoomOut());
    this.ui.toggleChartSizeButton.addEventListener("click", () => this.toggleChartSize());
    if (this.ui.openChartWindowButton) {
      this.ui.openChartWindowButton.addEventListener("click", () => this.openChartWindow());
    }
    this.ui.applyIndicatorButton.addEventListener("click", () => this.handleIndicatorApply());

    this.canvas.addEventListener("pointerdown", (event) => {
      this.beginHistoryDrag(event.clientX);
      if (this.canvas.setPointerCapture) {
        this.canvas.setPointerCapture(event.pointerId);
      }
    });
    this.canvas.addEventListener("pointermove", (event) => this.updateHistoryDrag(event.clientX));
    this.canvas.addEventListener("pointerup", () => this.endHistoryDrag());
    this.canvas.addEventListener("pointercancel", () => this.endHistoryDrag());
    this.canvas.addEventListener("lostpointercapture", () => this.endHistoryDrag());
    this.canvas.addEventListener("wheel", (event) => this.handleWheelZoom(event), { passive: false });

    this.document.addEventListener("keydown", (event) => {
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        this.toggleFullscreen().catch(() => {
          this.addLog("Fullscreen is not available in this browser context.", "loss");
        });
      }
    });
    this.document.addEventListener("fullscreenchange", () => this.resizeCanvasForFullscreen());
  }

  refreshIndicators() {
    this.state.indicators = this.indicatorService.refresh(this.state.indicators, this.state.candles);
  }

  applyIndicatorScript(script, options = {}) {
    const compiled = this.indicatorService.compile(script);
    this.state.indicatorScript = script;
    this.state.indicatorMeta = { name: compiled.name };
    this.state.indicators = compiled.indicators;
    this.state.indicatorError = "";
    this.refreshIndicators();
    this.ui.indicatorScriptInput.value = script;
    this.ui.indicatorStatus.textContent = `${compiled.name} loaded. ${compiled.indicators.length} plot(s) active.`;
    this.ui.indicatorStatus.className = "status-text success";
    if (!options.silent) {
      this.addLog(`Loaded indicator: ${compiled.name}.`);
    }
  }

  handleIndicatorApply() {
    try {
      this.applyIndicatorScript(this.ui.indicatorScriptInput.value);
      this.draw();
    } catch (error) {
      this.state.indicatorError = error.message;
      this.ui.indicatorStatus.textContent = error.message;
      this.ui.indicatorStatus.className = "status-text error";
      this.addLog(`Indicator rejected. ${error.message}`, "loss");
    }
  }

  addLog(message, tone = "") {
    this.state.log.unshift({
      tone,
      message,
      time: new Date().toLocaleTimeString()
    });
    this.state.log = this.state.log.slice(0, 14);
    this.uiService.renderLog(this.state);
  }

  validateUnits(rawValue) {
    const units = Number(rawValue);
    if (!Number.isFinite(units)) {
      return null;
    }
    if (units < MIN_UNITS || units > MAX_UNITS || units % UNIT_STEP !== 0) {
      return null;
    }
    return units;
  }

  openPosition(side) {
    if (this.state.mode !== "running" || this.state.position) {
      return;
    }

    const units = this.validateUnits(this.ui.unitsInput.value);
    if (!units) {
      this.addLog("Trade rejected. Use 1,000 to 100,000 units in 1,000-unit steps.", "loss");
      return;
    }

    const marginRequired = getMarginRequired(units, this.state.price);
    if (marginRequired > this.state.cash) {
      this.addLog("Trade rejected. Not enough cash for the required margin.", "loss");
      return;
    }

    this.state.position = { side, units, entryPrice: this.state.price };
    this.addLog(`${side === "long" ? "Bought" : "Sold"} ${units.toLocaleString()} units at ${formatPrice(this.state.price)}.`);
    this.syncHud();
    this.draw();
  }

  closePosition() {
    if (!this.state.position) {
      return;
    }

    const pnl = getOpenPnl(this.state);
    this.state.cash += pnl;
    this.state.realizedPnl += pnl;
    this.addLog(`Closed ${this.state.position.side} position for ${formatMoney(pnl)}.`, pnl >= 0 ? "profit" : "loss");
    this.state.position = null;

    if (this.state.cash <= 0) {
      this.state.cash = 0;
      this.state.mode = "game_over";
      this.addLog("Account exhausted. Reset to start a new session.", "loss");
    }

    this.syncHud();
    this.draw();
  }

  resetGame() {
    resetSession(this.state);
    if (this.isChartOnlyMode()) {
      this.state.isChartMaximized = true;
    }
    this.applyChartLayout();
    try {
      this.applyIndicatorScript(this.state.indicatorScript, { silent: true });
    } catch (error) {
      this.state.indicatorError = error.message;
    }
    this.addLog("New game started. History loaded. Read the candles and pick your trade.");
    this.syncHud();
    this.draw();
  }

  setMarketPrice(nextPrice) {
    applyMarketPrice(this.state, nextPrice);
    this.refreshIndicators();
    this.syncHud();
    this.draw();
  }

  onMarketTick() {
    advanceMarket(this.state);
    this.refreshIndicators();
    if (this.state.position && getEquity(this.state) <= 0) {
      this.state.cash = 0;
      this.state.mode = "game_over";
      this.addLog("Margin call. Equity hit zero.", "loss");
    }
  }

  step(deltaMs) {
    this.state.marketTimeMs += deltaMs;
    while (this.state.marketTimeMs >= MARKET_UPDATE_MS) {
      this.state.marketTimeMs -= MARKET_UPDATE_MS;
      this.onMarketTick();
    }
    this.syncHud();
    this.draw();
  }

  setHistoryOffset(nextOffset) {
    this.state.historyOffset = clampHistoryOffset(this.state, nextOffset);
    this.syncHud();
    this.draw();
  }

  getChartPixelWidth() {
    return this.state.isChartMaximized ? this.canvas.width - 96 : 620;
  }

  beginHistoryDrag(clientX) {
    this.state.dragState = { startX: clientX, startOffset: this.state.historyOffset };
    this.canvas.classList.add("dragging");
    this.syncHud();
  }

  updateHistoryDrag(clientX) {
    if (!this.state.dragState) {
      return;
    }
    const candleShift = calculateDragShift(
      this.state.dragState.startX,
      clientX,
      this.state.visibleCandleCount,
      this.getChartPixelWidth()
    );
    this.setHistoryOffset(this.state.dragState.startOffset + candleShift);
  }

  endHistoryDrag() {
    if (!this.state.dragState) {
      return;
    }
    this.state.dragState = null;
    this.canvas.classList.remove("dragging");
    this.syncHud();
  }

  syncHud() {
    this.uiService.syncHud(this.state);
  }

  draw() {
    this.renderer.draw(this.state);
  }

  zoomIn() {
    this.state.visibleCandleCount = Math.max(MIN_VISIBLE_CANDLES, this.state.visibleCandleCount - HISTORY_STEP);
    this.state.historyOffset = clampHistoryOffset(this.state, this.state.historyOffset);
    this.syncHud();
    this.draw();
  }

  zoomOut() {
    this.state.visibleCandleCount = Math.min(MAX_VISIBLE_CANDLES, this.state.visibleCandleCount + HISTORY_STEP);
    this.state.historyOffset = clampHistoryOffset(this.state, this.state.historyOffset);
    this.syncHud();
    this.draw();
  }

  toggleChartSize() {
    this.state.isChartMaximized = !this.state.isChartMaximized;
    this.applyChartLayout();
    this.syncHud();
    this.draw();
  }

  handleWheelZoom(event) {
    event.preventDefault();
    if (event.deltaY < 0) {
      this.zoomIn();
      return;
    }
    if (event.deltaY > 0) {
      this.zoomOut();
    }
  }

  openChartWindow() {
    const url = new URL(this.window.location.href);
    url.searchParams.set("chart-only", "1");
    this.window.open(url.toString(), "forex-chart-window", "width=1500,height=950,resizable=yes,scrollbars=no");
  }

  resizeCanvasForFullscreen() {
    if (this.document.fullscreenElement === this.canvas.parentElement) {
      this.canvas.width = 1280;
      this.canvas.height = 720;
      this.state.fullscreen = true;
    } else {
      this.canvas.width = 960;
      this.canvas.height = 540;
      this.state.fullscreen = false;
    }
    this.draw();
  }

  async toggleFullscreen() {
    if (this.document.fullscreenElement === this.canvas.parentElement) {
      await this.document.exitFullscreen();
      return;
    }
    await this.canvas.parentElement.requestFullscreen();
  }

  renderGameToText() {
    return JSON.stringify({
      mode: this.state.mode,
      coordinateSystem: "origin top-left; x right; y down",
      market: {
        pair: "EUR/USD",
        price: Number(formatPrice(this.state.price)),
        lastDelta: Number(formatPrice(this.state.lastDelta)),
        candles: this.state.candles.slice(-10).map((candle) => ({
          open: Number(formatPrice(candle.open)),
          high: Number(formatPrice(candle.high)),
          low: Number(formatPrice(candle.low)),
          close: Number(formatPrice(candle.close))
        }))
      },
      account: {
        cash: Number(this.state.cash.toFixed(2)),
        equity: Number(getEquity(this.state).toFixed(2)),
        openPnl: Number(getOpenPnl(this.state).toFixed(2)),
        realizedPnl: Number(this.state.realizedPnl.toFixed(2))
      },
      position: this.state.position ? {
        side: this.state.position.side,
        units: this.state.position.units,
        entryPrice: Number(formatPrice(this.state.position.entryPrice)),
        marginUsed: Number(getMarginRequired(this.state.position.units, this.state.position.entryPrice).toFixed(2))
      } : null,
      fullscreen: this.state.fullscreen,
      controls: {
        canBuy: !this.ui.buyButton.disabled,
        canSell: !this.ui.sellButton.disabled,
        canClose: !this.ui.closeButton.disabled
      },
      historyView: {
        offset: this.state.historyOffset,
        maxOffset: getMaxHistoryOffset(this.state),
        visibleCandles: getVisibleCandles(this.state).length
      },
      chartView: {
        zoomCandles: this.state.visibleCandleCount,
        maximized: this.state.isChartMaximized,
        separateWindowMode: this.isChartOnlyMode()
      },
      indicators: this.state.indicators.map((indicator) => ({
        title: indicator.title,
        method: indicator.method,
        source: indicator.source,
        length: indicator.length
      })),
      recentLog: this.state.log.slice(0, 5).map((entry) => entry.message)
    });
  }

  runValidationScenario(name) {
    this.resetGame();
    let report = { scenario: name, success: false };

    if (name === "long-profit") {
      this.ui.unitsInput.value = "10000";
      this.openPosition("long");
      this.setMarketPrice(this.state.price + 0.003);
      this.closePosition();
      report = {
        scenario: name,
        success: this.state.position === null && this.state.realizedPnl > 0 && this.state.cash > STARTING_CASH,
        cash: Number(this.state.cash.toFixed(2)),
        realizedPnl: Number(this.state.realizedPnl.toFixed(2))
      };
    } else if (name === "short-loss-reset") {
      this.ui.unitsInput.value = "20000";
      this.openPosition("short");
      this.setMarketPrice(this.state.price + 0.003);
      this.closePosition();
      const lossRealized = this.state.realizedPnl < 0;
      this.resetGame();
      report = {
        scenario: name,
        success: lossRealized && this.state.cash === STARTING_CASH && this.state.position === null && this.state.mode === "running",
        cash: Number(this.state.cash.toFixed(2)),
        realizedPnl: Number(this.state.realizedPnl.toFixed(2)),
        mode: this.state.mode
      };
    } else if (name === "margin-call") {
      this.ui.unitsInput.value = "100000";
      this.openPosition("long");
      this.setMarketPrice(0.92);
      if (this.state.position && getEquity(this.state) <= 0) {
        this.state.cash = 0;
        this.state.mode = "game_over";
        this.addLog("Margin call. Equity hit zero.", "loss");
        this.syncHud();
        this.draw();
      }
      report = {
        scenario: name,
        success: this.state.mode === "game_over" && this.state.cash === 0,
        equity: Number(getEquity(this.state).toFixed(2)),
        mode: this.state.mode
      };
    } else if (name === "indicator-compile") {
      this.ui.indicatorScriptInput.value = [
        'indicator("Fast Trend", overlay=true)',
        'plot(ta.sma(close, 5), color=color.teal, title="SMA 5")',
        'plot(ta.ema(close, 8), color=color.amber, title="EMA 8")'
      ].join("\n");
      this.handleIndicatorApply();
      report = {
        scenario: name,
        success: this.state.indicators.length === 2 && this.state.indicatorMeta.name === "Fast Trend",
        indicatorCount: this.state.indicators.length,
        indicatorName: this.state.indicatorMeta.name
      };
    }

    this.automationResultNode.textContent = JSON.stringify(report);
  }

  frame(timestamp) {
    if (!this.previousTimestamp) {
      this.previousTimestamp = timestamp;
    }
    const deltaMs = Math.min(100, timestamp - this.previousTimestamp);
    this.previousTimestamp = timestamp;
    this.step(deltaMs || FRAME_MS);
    this.animationFrameId = this.window.requestAnimationFrame((nextTimestamp) => this.frame(nextTimestamp));
  }

  advanceTime(ms) {
    const safeMs = Math.max(0, Number(ms) || 0);
    const steps = Math.max(1, Math.round(safeMs / FRAME_MS));
    for (let index = 0; index < steps; index += 1) {
      this.step(safeMs / steps || FRAME_MS);
    }
  }
}


// ---- main.js ----
const app = new AppController(document, window);
app.initialize();
