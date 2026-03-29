import { CHART_FRAME, SCOREBOARD_FRAME, TAPE_FRAME } from "./config.js";
import { getVisibleCandles, getIndicatorSlice } from "./history-service.js";
import { getEquity, getOpenPnl } from "./market-state.js";
import { formatMoney, formatPrice } from "./utils.js";

export class Renderer {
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
