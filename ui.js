(function (root) {
  const CONFIG = root.CONFIG;
  const State = root.State;

  function t(key) {
    return (root.I18N[State.lang] && root.I18N[State.lang][key]) || key;
  }

  function formatPrice(p) {
    if (p == null) return "-";
    if (p >= 100) return p.toFixed(2);
    if (p >= 1) return p.toFixed(4);
    return p.toFixed(6);
  }
  function formatNum(n) {
    return n == null ? "-" : n.toFixed(2);
  }

  /* ---------------- Dashboard list ---------------- */
  function ensureRow(symbol) {
    let row = document.getElementById("row-" + symbol);
    if (row) return row;
    const list = document.getElementById("list");
    const empty = list.querySelector(".empty");
    if (empty) empty.remove();
    row = document.createElement("button");
    row.className = "row";
    row.id = "row-" + symbol;
    row.type = "button";
    row.innerHTML = `
      <div class="row-main">
        <div class="row-top">
          <span class="row-sym">${symbol}</span>
          <span class="row-badge wait" id="badge-${symbol}">${t("waiting")}</span>
        </div>
        <div class="row-bottom">
          <span class="row-price" id="price-${symbol}">-</span>
          <span class="row-trend" id="trend-${symbol}">-</span>
          <span class="row-rsi" id="rsi-${symbol}">RSI -</span>
        </div>
      </div>
      <span class="row-chevron">\u203A</span>
    `;
    row.addEventListener("click", () => openDetail(symbol));
    list.appendChild(row);
    return row;
  }

  function renderRow(symbol, result, isError) {
    const row = ensureRow(symbol);
    if (isError) {
      row.querySelector(`#price-${symbol}`).textContent = t("loadError");
      return;
    }
    const badge = row.querySelector(`#badge-${symbol}`);
    badge.className = "row-badge " + result.status;
    badge.textContent =
      result.status === "buy" ? t("buySignal") : result.status === "sell" ? t("sellSignal") : t("waiting");
    row.classList.toggle("buy", result.status === "buy");
    row.classList.toggle("sell", result.status === "sell");

    row.querySelector(`#price-${symbol}`).textContent = formatPrice(result.price);
    const trendEl = row.querySelector(`#trend-${symbol}`);
    trendEl.textContent = result.trendBullish ? "\u25B2 " + t("bullish") : "\u25BC " + t("bearish");
    trendEl.className = "row-trend " + (result.trendBullish ? "bull" : "bear");
    row.querySelector(`#rsi-${symbol}`).textContent = "RSI " + formatNum(result.rsi);
  }

  function removeRow(symbol) {
    const row = document.getElementById("row-" + symbol);
    if (row) row.remove();
  }

  function maybeShowEmpty() {
    const list = document.getElementById("list");
    if (State.symbols.length === 0 && !list.querySelector(".empty")) {
      list.innerHTML = `<div class="empty">${t("empty")}</div>`;
    }
  }

  /* ---------------- Detail view ---------------- */
  let detailSymbol = null;

  function openDetail(symbol) {
    detailSymbol = symbol;
    document.getElementById("detailSym").textContent = symbol;
    document.getElementById("detailView").classList.add("open");
    renderDetail(symbol);
  }
  function closeDetail() {
    detailSymbol = null;
    document.getElementById("detailView").classList.remove("open");
  }

  function renderDetail(symbol) {
    if (detailSymbol !== symbol) return;
    const result = State.data[symbol];
    if (!result) return;
    document.getElementById("detailPrice").textContent = formatPrice(result.price);
    const trendEl = document.getElementById("detailTrend");
    trendEl.textContent = result.trendBullish ? t("bullish") : t("bearish");
    trendEl.className = "detail-trend " + (result.trendBullish ? "bull" : "bear");
    document.getElementById("detailDif").textContent = formatNum(result.dif);
    document.getElementById("detailDea").textContent = formatNum(result.dea);
    document.getElementById("detailRsi").textContent = formatNum(result.rsi);
    document.getElementById("detailUpdated").textContent =
      t("updated") + ": " + new Date(result.updatedAt).toLocaleTimeString();

    const badge = document.getElementById("detailBadge");
    badge.className = "badge-lg " + result.status;
    badge.textContent =
      result.status === "buy" ? t("buySignal") : result.status === "sell" ? t("sellSignal") : t("waiting");

    const reason = document.getElementById("detailReason");
    reason.textContent = result.status === "buy" ? t("reasonBuy") : result.status === "sell" ? t("reasonSell") : "";
    reason.className = "detail-reason " + (result.status === "buy" ? "buy" : result.status === "sell" ? "sell" : "");

    root.Charts.drawPriceChart(document.getElementById("detailChartPrice"), result.klines, result.ha, 80);
    root.Charts.drawMacdChart(document.getElementById("detailChartMacd"), result.macd, 80);
    root.Charts.drawRsiChart(document.getElementById("detailChartRsi"), result.rsiArr, 80);
  }

  /* ---------------- Toast (즉시 화면 알림) ---------------- */
  function showToast(symbol, type, price) {
    const box = document.getElementById("toastBox");
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.innerHTML = `<strong>${symbol}</strong> ${type === "buy" ? t("buySignal") : t("sellSignal")}<br><span>${t(
      "price"
    )}: ${formatPrice(price)}</span>`;
    box.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 300);
    }, 5000);
  }

  /* ---------------- Symbol chips (settings panel) ---------------- */
  function renderChips() {
    const box = document.getElementById("chipList");
    box.innerHTML = "";
    State.symbols.forEach((sym) => {
      const chip = document.createElement("div");
      chip.className = "chip";
      chip.innerHTML = `<span>${sym}</span><button data-sym="${sym}" aria-label="remove">&times;</button>`;
      box.appendChild(chip);
    });
    document.getElementById("symbolCount").textContent = `${State.symbols.length} / ${CONFIG.MAX_SYMBOLS}`;
  }

  /* ---------------- i18n apply ---------------- */
  function applyI18n() {
    document.documentElement.lang = State.lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.getElementById("symbolInput").placeholder = t("addPlaceholder");
    document.getElementById("notifyBtn").textContent = State.notifyEnabled ? t("notifyOn") : t("enableNotify");
    renderChips();
    maybeShowEmpty();
    Object.keys(State.data).forEach((sym) => renderRow(sym, State.data[sym], false));
    if (detailSymbol) renderDetail(detailSymbol);
  }

  root.UI = {
    t,
    formatPrice,
    formatNum,
    renderRow,
    removeRow,
    maybeShowEmpty,
    openDetail,
    closeDetail,
    renderDetail,
    showToast,
    renderChips,
    applyI18n,
  };
})(typeof window !== "undefined" ? window : globalThis);
