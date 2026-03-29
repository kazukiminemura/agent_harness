import {
  DEFAULT_INDICATOR_SCRIPT,
  FRAME_MS,
  HISTORY_STEP,
  MAX_VISIBLE_CANDLES,
  MARKET_UPDATE_MS,
  MAX_UNITS,
  MIN_VISIBLE_CANDLES,
  MIN_UNITS,
  UNIT_STEP,
  STARTING_CASH
} from "./config.js";
import { clampHistoryOffset, calculateDragShift, getMaxHistoryOffset, getVisibleCandles } from "./history-service.js";
import { IndicatorService } from "./indicator-service.js";
import {
  advanceMarket,
  applyMarketPrice,
  createInitialState,
  getEquity,
  getMarginRequired,
  getOpenPnl,
  resetSession
} from "./market-state.js";
import { Renderer } from "./renderer.js";
import { UiService } from "./ui-service.js";
import { formatMoney, formatPrice } from "./utils.js";

export class AppController {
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
