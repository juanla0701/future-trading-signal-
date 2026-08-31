(function (root) {
  const CONFIG = root.CONFIG;
  const State = root.State;
  const UI = root.UI;

  /* ---------------- Fetch + evaluate one symbol ---------------- */
  async function updateSymbol(symbol) {
    try {
      const klines = await root.BinanceApi.fetchKlines(symbol, State.timeframe, CONFIG.KLINE_LIMIT);
      if (klines.length < CONFIG.MACD_SLOW + CONFIG.MACD_SIGNAL) return; // 데이터 부족

      const indicators = root.Signals.computeIndicators(klines);
      const prevState = State.data[symbol];
      const result = root.Signals.evaluate(prevState, klines, indicators);
      State.data[symbol] = result;

      UI.renderRow(symbol, result, false);
      if (root.UI && document.getElementById("detailView").classList.contains("open")) {
        UI.renderDetail(symbol);
      }

      if (result.isNewSignal) {
        UI.showToast(symbol, result.signalType, result.price);
        fireNotification(symbol, result.signalType, result.price);
      }
    } catch (err) {
      console.error(symbol, err);
      UI.renderRow(symbol, null, true);
    }
  }

  async function updateAll() {
    await Promise.all(State.symbols.map(updateSymbol));
  }

  let pollTimer = null;
  function restartPolling() {
    if (pollTimer) clearInterval(pollTimer);
    updateAll();
    pollTimer = setInterval(updateAll, CONFIG.POLL_INTERVAL_MS);
  }

  /* ---------------- Notifications ----------------
     탭이 열려 있는 동안은 화면 토스트 + (권한이 있다면) 브라우저 알림을 보여준다.
     완전히 앱이 종료된 상태에서 받는 "진짜 푸시"는 별도의 푸시 서버(VAPID)가
     필요한 영역이라 이번 MVP 범위 밖이며, README에 그 이유를 설명해 둔다. */
  function fireNotification(symbol, type, price) {
    if (!State.notifyEnabled || !("Notification" in window) || Notification.permission !== "granted") return;
    const label = type === "buy" ? UI.t("buySignal") : UI.t("sellSignal");
    const title = `${symbol} \u2014 ${label}`;
    const body = `${UI.t("price")}: ${UI.formatPrice(price)}`;
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, tag: symbol }));
    } else {
      new Notification(title, { body });
    }
  }

  document.getElementById("notifyBtn").addEventListener("click", async () => {
    if (!("Notification" in window)) {
      alert(UI.t("notifyUnsupported"));
      return;
    }
    const perm = await Notification.requestPermission();
    State.saveNotify(perm === "granted");
    UI.applyI18n();
  });

  /* ---------------- Symbol management ---------------- */
  function addSymbol(raw) {
    const sym = raw.trim().toUpperCase();
    if (!sym) return;
    if (State.symbols.includes(sym)) {
      alert(UI.t("already"));
      return;
    }
    if (State.symbols.length >= CONFIG.MAX_SYMBOLS) {
      alert(UI.t("limitReached"));
      return;
    }
    State.saveSymbols([...State.symbols, sym]);
    UI.renderChips();
    UI.maybeShowEmpty();
    updateSymbol(sym);
  }

  function removeSymbol(sym) {
    State.saveSymbols(State.symbols.filter((s) => s !== sym));
    delete State.data[sym];
    UI.removeRow(sym);
    UI.renderChips();
    UI.maybeShowEmpty();
  }

  document.getElementById("addForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("symbolInput");
    addSymbol(input.value);
    input.value = "";
  });

  document.getElementById("chipList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-sym]");
    if (btn) removeSymbol(btn.dataset.sym);
  });

  /* ---------------- Settings: timeframe / language ---------------- */
  function renderTimeframeSelect() {
    const sel = document.getElementById("timeframeSelect");
    sel.innerHTML = CONFIG.TIMEFRAMES.map(
      (tf) => `<option value="${tf}" ${tf === State.timeframe ? "selected" : ""}>${tf}</option>`
    ).join("");
  }
  document.getElementById("timeframeSelect").addEventListener("change", (e) => {
    State.saveTimeframe(e.target.value);
    State.data = {};
    restartPolling();
  });

  document.getElementById("langToggle").addEventListener("click", () => {
    State.saveLang(State.lang === "ko" ? "en" : "ko");
    UI.applyI18n();
    renderTimeframeSelect();
  });

  document.getElementById("detailBack").addEventListener("click", UI.closeDetail);

  document.getElementById("settingsBtn").addEventListener("click", () => {
    document.getElementById("settingsPanel").classList.toggle("open");
  });

  /* ---------------- Install prompt (PWA) ---------------- */
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.getElementById("installBanner").classList.add("show");
  });
  document.getElementById("installBtn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    document.getElementById("installBanner").classList.remove("show");
  });
  document.getElementById("installDismiss").addEventListener("click", () => {
    document.getElementById("installBanner").classList.remove("show");
  });

  /* ---------------- Service worker ---------------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => console.error("SW register failed", err));
    });
  }

  /* ---------------- Init ---------------- */
  function init() {
    renderTimeframeSelect();
    UI.renderChips();
    UI.applyI18n();
    UI.maybeShowEmpty();
    restartPolling();
    window.addEventListener("resize", () => {
      Object.keys(State.data).forEach((sym) => UI.renderRow(sym, State.data[sym], false));
      if (document.getElementById("detailView").classList.contains("open")) {
        UI.renderDetail(document.getElementById("detailSym").textContent);
      }
    });
  }

  init();
})(typeof window !== "undefined" ? window : globalThis);
