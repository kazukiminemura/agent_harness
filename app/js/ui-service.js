import { getMaxHistoryOffset } from "./history-service.js";
import { getEquity, getMarginRequired, getOpenPnl } from "./market-state.js";
import { formatMoney, formatPrice } from "./utils.js";

export class UiService {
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
