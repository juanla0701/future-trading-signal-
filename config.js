/* =========================================================================
   CONFIG
   앱의 모든 조정 가능한 값은 여기 한 곳에 모아둔다.
   나중에 RSI 기준, 종목 개수, 시간봉 등을 바꿀 때 이 파일만 수정하면 된다.
   ========================================================================= */
(function (root) {
  const CONFIG = {
    MAX_SYMBOLS: 20,
    DEFAULT_SYMBOLS: ["BTCUSDT", "ETHUSDT", "SOLUSDT"],
    TIMEFRAMES: ["1m", "3m", "5m", "15m", "30m", "1h", "4h"],
    DEFAULT_TIMEFRAME: "5m",

    KLINE_LIMIT: 150,          // 지표 계산용 캔들 개수
    POLL_INTERVAL_MS: 15000,   // 갱신 주기 (15초). 종목당 요청 1건 (최대 20건/주기)

    MACD_FAST: 12,
    MACD_SLOW: 26,
    MACD_SIGNAL: 9,

    RSI_PERIOD: 14,
    RSI_BUY_MIN: 50,   // 매수 조건: RSI >= 이 값
    RSI_SELL_MAX: 50,  // 매도 조건: RSI <= 이 값

    BINANCE_FAPI_KLINES: "https://fapi.binance.com/fapi/v1/klines",

    STORAGE_KEYS: {
      SYMBOLS: "sig_symbols_v1",
      TIMEFRAME: "sig_timeframe_v1",
      LANG: "sig_lang_v1",
      NOTIFY: "sig_notify_v1",
    },
  };

  root.CONFIG = CONFIG;
})(typeof window !== "undefined" ? window : globalThis);
