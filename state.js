(function (root) {
  const CONFIG = root.CONFIG;
  const KEYS = CONFIG.STORAGE_KEYS;

  function get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) {
      return fallback;
    }
  }
  function set(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  const State = {
    lang: get(KEYS.LANG, "ko"),
    timeframe: get(KEYS.TIMEFRAME, CONFIG.DEFAULT_TIMEFRAME),
    symbols: get(KEYS.SYMBOLS, CONFIG.DEFAULT_SYMBOLS),
    notifyEnabled: get(KEYS.NOTIFY, false),
    data: {}, // symbol -> latest evaluate() result

    saveLang(v) {
      this.lang = v;
      set(KEYS.LANG, v);
    },
    saveTimeframe(v) {
      this.timeframe = v;
      set(KEYS.TIMEFRAME, v);
    },
    saveSymbols(v) {
      this.symbols = v;
      set(KEYS.SYMBOLS, v);
    },
    saveNotify(v) {
      this.notifyEnabled = v;
      set(KEYS.NOTIFY, v);
    },
  };

  root.State = State;
})(typeof window !== "undefined" ? window : globalThis);
