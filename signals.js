/* =========================================================================
   Signals
   지표 계산(HeikinAshi/MACD/RSI)과 매수·매도 "조건 판단"을 분리해서
   나중에 조건만 쉽게 바꿀 수 있도록 한다. 조건 자체는 CONFIG 값을 사용한다.
   ========================================================================= */
(function (root) {
  const CONFIG = root.CONFIG;

  // 캔들 데이터로부터 지표를 계산한다.
  function computeIndicators(klines) {
    const ha = root.HeikinAshi.compute(klines);
    const closes = klines.map((k) => k.close);
    const macd = root.MACD.compute(
      closes,
      CONFIG.MACD_FAST,
      CONFIG.MACD_SLOW,
      CONFIG.MACD_SIGNAL
    );
    const rsi = root.RSI.compute(closes, CONFIG.RSI_PERIOD);
    return { ha, macd, rsi };
  }

  // 매수/매도 조건 판단 (핵심 로직이 이 함수 하나에 모여 있음)
  function detectCross(macd, i) {
    const difLast = macd.dif[i],
      deaLast = macd.dea[i];
    const difPrev = macd.dif[i - 1],
      deaPrev = macd.dea[i - 1];
    if (difPrev == null || deaPrev == null || difLast == null || deaLast == null) {
      return { golden: false, dead: false };
    }
    return {
      golden: difPrev <= deaPrev && difLast > deaLast,
      dead: difPrev >= deaPrev && difLast < deaLast,
    };
  }

  // prevState: 이전 평가 결과 (중복 신호 방지를 위해 마지막 교차 캔들 시각을 기억)
  function evaluate(prevState, klines, indicators) {
    const { ha, macd, rsi } = indicators;
    const last = klines.length - 1;
    const cross = detectCross(macd, last);
    const rsiLast = rsi[last];
    const haLast = ha[last];

    const buyCondition = haLast.bullish && cross.golden && rsiLast != null && rsiLast >= CONFIG.RSI_BUY_MIN;
    const sellCondition = !haLast.bullish && cross.dead && rsiLast != null && rsiLast <= CONFIG.RSI_SELL_MAX;

    // 이 캔들의 openTime을 "이 교차의 고유 id"로 사용해 중복 신호를 막는다.
    const crossOpenTime = klines[last].openTime;
    const prevCrossOpenTime = prevState ? prevState.lastCrossOpenTime : null;

    let status = prevState ? prevState.status : "wait";
    let isNewSignal = false;
    let signalType = null;

    const isNewCrossCandle = crossOpenTime !== prevCrossOpenTime;

    if (buyCondition && (isNewCrossCandle || status !== "buy")) {
      status = "buy";
      isNewSignal = true;
      signalType = "buy";
    } else if (sellCondition && (isNewCrossCandle || status !== "sell")) {
      status = "sell";
      isNewSignal = true;
      signalType = "sell";
    }

    return {
      status,
      isNewSignal,
      signalType,
      lastCrossOpenTime: buyCondition || sellCondition ? crossOpenTime : prevCrossOpenTime,
      price: klines[last].close,
      trendBullish: haLast.bullish,
      dif: macd.dif[last],
      dea: macd.dea[last],
      rsi: rsiLast,
      updatedAt: Date.now(),
      time: klines[last].closeTime,
      klines,
      ha,
      macd,
      rsiArr: rsi,
    };
  }

  root.Signals = { computeIndicators, evaluate, detectCross };
})(typeof window !== "undefined" ? window : globalThis);
