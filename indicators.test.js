// 실행: node test/indicators.test.js
// 브라우저 없이도 지표 계산과 신호 판단 로직을 검증하는 테스트.
const assert = require("assert");
const path = require("path");

require(path.join(__dirname, "../js/config.js"));
require(path.join(__dirname, "../js/indicators/heikinAshi.js"));
require(path.join(__dirname, "../js/indicators/macd.js"));
require(path.join(__dirname, "../js/indicators/rsi.js"));
require(path.join(__dirname, "../js/signals.js"));

const { HeikinAshi, MACD, RSI, Signals } = global;

let passed = 0, failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log("  \u2713", name);
    passed++;
  } catch (e) {
    console.log("  \u2717", name, "-", e.message);
    failed++;
  }
}

console.log("\n[Heikin Ashi]");
test("HA close = average of OHLC", () => {
  const k = [{ open: 10, high: 12, low: 9, close: 11 }];
  const ha = HeikinAshi.compute(k);
  assert.strictEqual(ha[0].close, (10 + 12 + 9 + 11) / 4);
});
test("HA open of candle 2 = avg(prev HA open, prev HA close)", () => {
  const k = [
    { open: 10, high: 12, low: 9, close: 11 },
    { open: 11, high: 13, low: 10, close: 12 },
  ];
  const ha = HeikinAshi.compute(k);
  const expectedOpen2 = (ha[0].open + ha[0].close) / 2;
  assert.strictEqual(ha[1].open, expectedOpen2);
});
test("bullish flag matches HA close > HA open", () => {
  const k = [
    { open: 10, high: 15, low: 9, close: 14 }, // strong up candle
  ];
  const ha = HeikinAshi.compute(k);
  assert.strictEqual(ha[0].bullish, ha[0].close > ha[0].open);
});

console.log("\n[MACD]");
test("EMA seeds with SMA then recurses", () => {
  const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const ema = MACD.computeEMA(values, 3);
  const sma3 = (1 + 2 + 3) / 3;
  assert.strictEqual(ema[2], sma3);
  const k = 2 / 4;
  const expectedNext = values[3] * k + sma3 * (1 - k);
  assert.ok(Math.abs(ema[3] - expectedNext) < 1e-9);
});
test("DIF = EMAfast - EMAslow once both exist", () => {
  const closes = Array.from({ length: 40 }, (_, i) => 100 + i);
  const { dif } = MACD.compute(closes, 12, 26, 9);
  const emaFast = MACD.computeEMA(closes, 12);
  const emaSlow = MACD.computeEMA(closes, 26);
  const idx = 30;
  assert.ok(Math.abs(dif[idx] - (emaFast[idx] - emaSlow[idx])) < 1e-9);
});
test("golden cross detected when DIF crosses above DEA", () => {
  // 인위적으로 DIF/DEA를 만들어 교차 인식 로직만 검증
  const macd = { dif: [-1, -0.5, 0.2], dea: [0, 0, 0] };
  const cross = Signals.detectCross(macd, 2);
  assert.strictEqual(cross.golden, true);
  assert.strictEqual(cross.dead, false);
});
test("dead cross detected when DIF crosses below DEA", () => {
  const macd = { dif: [1, 0.5, -0.2], dea: [0, 0, 0] };
  const cross = Signals.detectCross(macd, 2);
  assert.strictEqual(cross.dead, true);
  assert.strictEqual(cross.golden, false);
});

console.log("\n[RSI]");
test("RSI = 100 when there are no losses in the period", () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 + i); // 계속 상승
  const rsi = RSI.compute(closes, 14);
  assert.strictEqual(rsi[14], 100);
});
test("RSI = 0 when there are no gains in the period", () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 - i); // 계속 하락
  const rsi = RSI.compute(closes, 14);
  assert.strictEqual(rsi[14], 0);
});
test("RSI stays within [0,100]", () => {
  const closes = [10, 12, 9, 15, 8, 20, 5, 25, 3, 30, 1, 32, 2, 35, 4, 40];
  const rsi = RSI.compute(closes, 14);
  rsi.forEach((v) => { if (v != null) assert.ok(v >= 0 && v <= 100); });
});

console.log("\n[Signals — buy/sell condition logic]");
function buildKline(open, high, low, close, openTime) {
  return { open, high, low, close, openTime, closeTime: openTime + 1 };
}

test("BUY fires only when HA bullish + golden cross + RSI>=50 all hold", () => {
  // 상승 추세 + 상승 종가들로 RSI를 50 이상으로 만들고,
  // 마지막 두 캔들에서 DIF가 DEA를 상향 돌파하도록 구성한다.
  const closes = [];
  let price = 100;
  const klines = [];
  for (let i = 0; i < 40; i++) {
    // 앞부분은 완만한 하락 후 마지막에 강하게 반등시켜 골든크로스를 유도
    if (i < 30) price -= 0.3; else price += 3;
    const open = price - 0.5, close = price, high = close + 0.5, low = open - 0.5;
    klines.push(buildKline(open, high, low, close, i * 300000));
  }
  const indicators = Signals.computeIndicators(klines);
  const result = Signals.evaluate(null, klines, indicators);

  // 조건이 실제로 다 맞았는지와, evaluate 결과가 그 조건과 일치하는지 함께 검증
  const last = klines.length - 1;
  const cross = Signals.detectCross(indicators.macd, last);
  const rsiLast = indicators.rsi[last];
  const haBullish = indicators.ha[last].bullish;
  const expectBuy = haBullish && cross.golden && rsiLast != null && rsiLast >= 50;
  assert.strictEqual(result.status === "buy", expectBuy);
});

test("duplicate signal is not re-fired for the same cross candle", () => {
  const macdUp = { dif: [-1, -0.5, 0.3, 0.3], dea: [0, 0, 0, 0] };
  const rsi = [null, null, 60, 60];
  const ha = [{ bullish: true }, { bullish: true }, { bullish: true }, { bullish: true }];
  const klines = [
    buildKline(1, 1, 1, 1, 0),
    buildKline(1, 1, 1, 1, 1),
    buildKline(1, 1, 1, 1, 2),
    buildKline(1, 1, 1, 1, 3),
  ];
  const indicatorsAtCross = { ha: ha.slice(0, 3), macd: { dif: macdUp.dif.slice(0, 3), dea: macdUp.dea.slice(0, 3) }, rsi: rsi.slice(0, 3) };
  const first = Signals.evaluate(null, klines.slice(0, 3), indicatorsAtCross);
  assert.strictEqual(first.status, "buy");
  assert.strictEqual(first.isNewSignal, true);

  // 다음 캔들에서도 여전히 같은 교차 캔들(golden cross가 일어난 openTime)을 기준으로 하면
  // 새 신호로 취급되지 않아야 한다. (교차가 실제로 새로 발생하지 않았으므로)
  const indicatorsNoNewCross = { ha, macd: macdUp, rsi };
  const second = Signals.evaluate(first, klines, indicatorsNoNewCross);
  // 마지막 캔들에서는 DIF/DEA 동일값이 이어지므로 새 골든크로스가 아님 -> 새 신호 아님
  assert.strictEqual(second.isNewSignal, false);
});

test("SELL fires only when HA bearish + dead cross + RSI<=50 all hold", () => {
  let price = 100;
  const klines = [];
  for (let i = 0; i < 40; i++) {
    if (i < 30) price += 0.3; else price -= 3;
    const open = price + 0.5, close = price, high = open + 0.5, low = close - 0.5;
    klines.push(buildKline(open, high, low, close, i * 300000));
  }
  const indicators = Signals.computeIndicators(klines);
  const result = Signals.evaluate(null, klines, indicators);
  const last = klines.length - 1;
  const cross = Signals.detectCross(indicators.macd, last);
  const rsiLast = indicators.rsi[last];
  const haBullish = indicators.ha[last].bullish;
  const expectSell = !haBullish && cross.dead && rsiLast != null && rsiLast <= 50;
  assert.strictEqual(result.status === "sell", expectSell);
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
