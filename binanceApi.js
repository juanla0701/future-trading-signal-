/* =========================================================================
   Binance Futures market data (public endpoint only — no API key, no order
   permission, read-only kline data).
   ========================================================================= */
(function (root) {
  const CONFIG = root.CONFIG;

  async function fetchKlines(symbol, interval, limit) {
    const url = `${CONFIG.BINANCE_FAPI_KLINES}?symbol=${symbol}&interval=${interval}&limit=${limit}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const raw = await res.json();
    return raw.map((r) => ({
      openTime: r[0],
      open: parseFloat(r[1]),
      high: parseFloat(r[2]),
      low: parseFloat(r[3]),
      close: parseFloat(r[4]),
      volume: parseFloat(r[5]),
      closeTime: r[6],
    }));
  }

  root.BinanceApi = { fetchKlines };
})(typeof window !== "undefined" ? window : globalThis);
