/**
 * Kronos Autonomous AI Trading Terminal - High-Performance Indicators & Quant Web Worker
 * File: webui/static/js/indicators.worker.js
 * 
 * Strict Obsidian OLED Production Standards:
 * - High-throughput vectorized / sliding-window technical indicator algorithms.
 * - Zero UI thread blocking for large datasets (up to 100,000+ candles).
 * - Supported Indicators: SMA, EMA, Bollinger Bands (BB), RSI, MACD, ATR, KDJ.
 * - Institutional Strategy Backtest Engine with TP/SL intra-bar execution & equity curve drawdown tracking.
 */

/* global self, performance */

(function () {
    'use strict';

    // Helper: Normalize candles into high-performance numeric arrays
    function extractSeries(candles) {
        if (!Array.isArray(candles) || candles.length === 0) {
            return {
                times: [],
                opens: [],
                highs: [],
                lows: [],
                closes: [],
                volumes: [],
                length: 0
            };
        }

        const len = candles.length;
        const times = new Array(len);
        const opens = new Float64Array(len);
        const highs = new Float64Array(len);
        const lows = new Float64Array(len);
        const closes = new Float64Array(len);
        const volumes = new Float64Array(len);

        const isArrayFormat = Array.isArray(candles[0]);

        for (let i = 0; i < len; i++) {
            const c = candles[i];
            if (isArrayFormat) {
                times[i] = c[0];
                opens[i] = Number(c[1]) || 0;
                highs[i] = Number(c[2]) || 0;
                lows[i] = Number(c[3]) || 0;
                closes[i] = Number(c[4]) || 0;
                volumes[i] = Number(c[5]) || 0;
            } else {
                times[i] = c.timestamp !== undefined ? c.timestamp : (c.timestamps !== undefined ? c.timestamps : (c.time || i));
                opens[i] = Number(c.open) || 0;
                highs[i] = Number(c.high) || 0;
                lows[i] = Number(c.low) || 0;
                closes[i] = Number(c.close) || 0;
                volumes[i] = Number(c.volume) || 0;
            }
        }

        return { times, opens, highs, lows, closes, volumes, length: len };
    }

    // =========================================================================
    // 1. SIMPLE MOVING AVERAGE (SMA) - O(N) Sliding Window Accumulator
    // =========================================================================
    function calculateSMA(closes, periods) {
        const defaultPeriods = [5, 10, 20, 50, 200];
        const periodList = Array.isArray(periods) && periods.length > 0 ? periods : defaultPeriods;
        const len = closes.length;
        const result = {};

        for (let pIdx = 0; pIdx < periodList.length; pIdx++) {
            const p = parseInt(periodList[pIdx], 10);
            const sma = new Array(len).fill(null);

            if (p <= 0 || len < p) {
                result[p] = sma;
                continue;
            }

            let sum = 0;
            for (let i = 0; i < p; i++) {
                sum += closes[i];
            }
            sma[p - 1] = Number((sum / p).toFixed(6));

            for (let i = p; i < len; i++) {
                sum += closes[i] - closes[i - p];
                sma[i] = Number((sum / p).toFixed(6));
            }

            result[p] = sma;
        }

        return result;
    }

    // Helper: Single period SMA returning array
    function calculateSingleSMA(closes, period) {
        const len = closes.length;
        const sma = new Array(len).fill(null);
        if (period <= 0 || len < period) return sma;

        let sum = 0;
        for (let i = 0; i < period; i++) sum += closes[i];
        sma[period - 1] = sum / period;

        for (let i = period; i < len; i++) {
            sum += closes[i] - closes[i - period];
            sma[i] = sum / period;
        }
        return sma;
    }

    // =========================================================================
    // 2. EXPONENTIAL MOVING AVERAGE (EMA) - Standard Multiplier k = 2 / (p + 1)
    // =========================================================================
    function calculateEMA(closes, periods) {
        const defaultPeriods = [9, 21, 50, 200];
        const periodList = Array.isArray(periods) && periods.length > 0 ? periods : defaultPeriods;
        const len = closes.length;
        const result = {};

        for (let pIdx = 0; pIdx < periodList.length; pIdx++) {
            const p = parseInt(periodList[pIdx], 10);
            result[p] = calculateSingleEMA(closes, p);
        }

        return result;
    }

    function calculateSingleEMA(closes, period) {
        const len = closes.length;
        const ema = new Array(len).fill(null);
        if (period <= 0 || len < period) return ema;

        const k = 2 / (period + 1);

        // Seed with initial SMA of period length
        let sum = 0;
        for (let i = 0; i < period; i++) {
            sum += closes[i];
        }
        let currentEma = sum / period;
        ema[period - 1] = Number(currentEma.toFixed(6));

        for (let i = period; i < len; i++) {
            currentEma = (closes[i] - currentEma) * k + currentEma;
            ema[i] = Number(currentEma.toFixed(6));
        }

        return ema;
    }

    // =========================================================================
    // 3. BOLLINGER BANDS (BB) - Period: 20, StdDev: 2.0
    // =========================================================================
    function calculateBollingerBands(closes, period, stdDevMultiplier) {
        const p = period && period > 0 ? parseInt(period, 10) : 20;
        const multiplier = stdDevMultiplier !== undefined && stdDevMultiplier > 0 ? Number(stdDevMultiplier) : 2.0;
        const len = closes.length;

        const upper = new Array(len).fill(null);
        const middle = new Array(len).fill(null);
        const lower = new Array(len).fill(null);
        const bandwidth = new Array(len).fill(null);

        if (len < p) {
            return { upper, middle, lower, bandwidth };
        }

        let sum = 0;
        let sumSq = 0;

        for (let i = 0; i < p; i++) {
            const val = closes[i];
            sum += val;
            sumSq += val * val;
        }

        for (let i = p - 1; i < len; i++) {
            if (i >= p) {
                const add = closes[i];
                const remove = closes[i - p];
                sum += add - remove;
                sumSq += add * add - remove * remove;
            }

            const mean = sum / p;
            const variance = Math.max(0, (sumSq / p) - (mean * mean));
            const sd = Math.sqrt(variance);

            const u = mean + (multiplier * sd);
            const l = mean - (multiplier * sd);

            middle[i] = Number(mean.toFixed(6));
            upper[i] = Number(u.toFixed(6));
            lower[i] = Number(l.toFixed(6));
            bandwidth[i] = mean !== 0 ? Number(((u - l) / mean * 100).toFixed(4)) : 0;
        }

        return { upper, middle, lower, bandwidth };
    }

    // =========================================================================
    // 4. RELATIVE STRENGTH INDEX (RSI) - Period: 14 (Wilder's Smoothing)
    // =========================================================================
    function calculateRSI(closes, period) {
        const p = period && period > 0 ? parseInt(period, 10) : 14;
        const len = closes.length;
        const rsi = new Array(len).fill(null);

        if (len <= p) return rsi;

        let gainSum = 0;
        let lossSum = 0;

        // First p bars (indices 1 to p)
        for (let i = 1; i <= p; i++) {
            const diff = closes[i] - closes[i - 1];
            if (diff >= 0) {
                gainSum += diff;
            } else {
                lossSum += -diff;
            }
        }

        let avgGain = gainSum / p;
        let avgLoss = lossSum / p;

        if (avgLoss === 0) {
            rsi[p] = 100;
        } else {
            const rs = avgGain / avgLoss;
            rsi[p] = Number((100 - (100 / (1 + rs))).toFixed(2));
        }

        // Wilder's smoothing for subsequent bars
        for (let i = p + 1; i < len; i++) {
            const diff = closes[i] - closes[i - 1];
            const gain = diff > 0 ? diff : 0;
            const loss = diff < 0 ? -diff : 0;

            avgGain = (avgGain * (p - 1) + gain) / p;
            avgLoss = (avgLoss * (p - 1) + loss) / p;

            if (avgLoss === 0) {
                rsi[i] = 100;
            } else if (avgGain === 0) {
                rsi[i] = 0;
            } else {
                const rs = avgGain / avgLoss;
                rsi[i] = Number((100 - (100 / (1 + rs))).toFixed(2));
            }
        }

        return rsi;
    }

    // =========================================================================
    // 5. MACD (Fast: 12, Slow: 26, Signal: 9)
    // =========================================================================
    function calculateMACD(closes, fastPeriod, slowPeriod, signalPeriod) {
        const fast = fastPeriod && fastPeriod > 0 ? parseInt(fastPeriod, 10) : 12;
        const slow = slowPeriod && slowPeriod > 0 ? parseInt(slowPeriod, 10) : 26;
        const sig = signalPeriod && signalPeriod > 0 ? parseInt(signalPeriod, 10) : 9;
        const len = closes.length;

        const macdLine = new Array(len).fill(null);
        const signalLine = new Array(len).fill(null);
        const histogram = new Array(len).fill(null);

        if (len < slow) {
            return { macd: macdLine, signal: signalLine, histogram: histogram };
        }

        const fastEMA = calculateSingleEMA(closes, fast);
        const slowEMA = calculateSingleEMA(closes, slow);

        // MACD Line = Fast EMA - Slow EMA
        const validMacdValues = [];
        const validMacdIndices = [];

        for (let i = 0; i < len; i++) {
            if (fastEMA[i] !== null && slowEMA[i] !== null) {
                const mVal = fastEMA[i] - slowEMA[i];
                macdLine[i] = Number(mVal.toFixed(6));
                validMacdValues.push(mVal);
                validMacdIndices.push(i);
            }
        }

        // Signal Line = EMA of valid MACD values
        if (validMacdValues.length >= sig) {
            const sigMultiplier = 2 / (sig + 1);

            // Initial SMA for signal
            let sigSum = 0;
            for (let i = 0; i < sig; i++) {
                sigSum += validMacdValues[i];
            }
            let currentSig = sigSum / sig;

            const firstSigIndex = validMacdIndices[sig - 1];
            signalLine[firstSigIndex] = Number(currentSig.toFixed(6));
            histogram[firstSigIndex] = Number((macdLine[firstSigIndex] - currentSig).toFixed(6));

            for (let i = sig; i < validMacdValues.length; i++) {
                const targetIdx = validMacdIndices[i];
                currentSig = (validMacdValues[i] - currentSig) * sigMultiplier + currentSig;
                signalLine[targetIdx] = Number(currentSig.toFixed(6));
                histogram[targetIdx] = Number((macdLine[targetIdx] - currentSig).toFixed(6));
            }
        }

        return {
            macd: macdLine,
            signal: signalLine,
            histogram: histogram
        };
    }

    // =========================================================================
    // 6. AVERAGE TRUE RANGE (ATR) - Period: 14 (Wilder's Smoothing)
    // =========================================================================
    function calculateATR(highs, lows, closes, period) {
        const p = period && period > 0 ? parseInt(period, 10) : 14;
        const len = highs.length;
        const atr = new Array(len).fill(null);

        if (len < p) return atr;

        // True Range array
        const tr = new Float64Array(len);
        tr[0] = highs[0] - lows[0];

        for (let i = 1; i < len; i++) {
            const h = highs[i];
            const l = lows[i];
            const prevClose = closes[i - 1];

            const hl = h - l;
            const hc = Math.abs(h - prevClose);
            const lc = Math.abs(l - prevClose);

            tr[i] = Math.max(hl, hc, lc);
        }

        // First ATR value is SMA of first p TR values
        let trSum = 0;
        for (let i = 0; i < p; i++) {
            trSum += tr[i];
        }
        let currentAtr = trSum / p;
        atr[p - 1] = Number(currentAtr.toFixed(6));

        // Wilder's smoothing
        for (let i = p; i < len; i++) {
            currentAtr = (currentAtr * (p - 1) + tr[i]) / p;
            atr[i] = Number(currentAtr.toFixed(6));
        }

        return atr;
    }

    // =========================================================================
    // 7. KDJ INDICATOR (Fast Stochastic %K, %D, %J - Period: 9, 3, 3)
    // =========================================================================
    function calculateKDJ(highs, lows, closes, period, kPeriod, dPeriod) {
        const p = period && period > 0 ? parseInt(period, 10) : 9;
        const pk = kPeriod && kPeriod > 0 ? parseInt(kPeriod, 10) : 3;
        const pd = dPeriod && dPeriod > 0 ? parseInt(dPeriod, 10) : 3;
        const len = closes.length;

        const kArr = new Array(len).fill(null);
        const dArr = new Array(len).fill(null);
        const jArr = new Array(len).fill(null);

        if (len < p) {
            return { k: kArr, d: dArr, j: jArr };
        }

        let prevK = 50.0;
        let prevD = 50.0;

        for (let i = p - 1; i < len; i++) {
            let lowestLow = lows[i];
            let highestHigh = highs[i];

            for (let j = i - p + 1; j <= i; j++) {
                if (lows[j] < lowestLow) lowestLow = lows[j];
                if (highs[j] > highestHigh) highestHigh = highs[j];
            }

            const range = highestHigh - lowestLow;
            const rsv = range === 0 ? 50.0 : ((closes[i] - lowestLow) / range) * 100.0;

            const currK = (2 / pk) * prevK + (1 / pk) * rsv;
            const currD = (2 / pd) * prevD + (1 / pd) * currK;
            const currJ = 3 * currK - 2 * currD;

            prevK = currK;
            prevD = currD;

            kArr[i] = Number(currK.toFixed(2));
            dArr[i] = Number(currD.toFixed(2));
            jArr[i] = Number(currJ.toFixed(2));
        }

        return { k: kArr, d: dArr, j: jArr };
    }

    // =========================================================================
    // MASTER INDICATORS DISPATCHER
    // =========================================================================
    function calculateIndicators(candles, requestedList, options) {
        const series = extractSeries(candles);
        const opts = options || {};
        const { highs, lows, closes } = series;

        const targets = Array.isArray(requestedList) && requestedList.length > 0
            ? requestedList.map(item => String(item).toUpperCase())
            : ['SMA', 'EMA', 'BB', 'RSI', 'MACD', 'ATR', 'KDJ'];

        const out = {};

        for (let idx = 0; idx < targets.length; idx++) {
            const ind = targets[idx];
            switch (ind) {
                case 'SMA':
                    out.SMA = calculateSMA(closes, opts.smaPeriods || [5, 10, 20, 50, 200]);
                    break;
                case 'EMA':
                    out.EMA = calculateEMA(closes, opts.emaPeriods || [9, 21, 50, 200]);
                    break;
                case 'BB':
                case 'BOLLINGER':
                    out.BB = calculateBollingerBands(closes, opts.bbPeriod || 20, opts.bbStdDev || 2.0);
                    break;
                case 'RSI':
                    out.RSI = calculateRSI(closes, opts.rsiPeriod || 14);
                    break;
                case 'MACD':
                    out.MACD = calculateMACD(closes, opts.macdFast || 12, opts.macdSlow || 26, opts.macdSignal || 9);
                    break;
                case 'ATR':
                    out.ATR = calculateATR(highs, lows, closes, opts.atrPeriod || 14);
                    break;
                case 'KDJ':
                    out.KDJ = calculateKDJ(highs, lows, closes, opts.kdjPeriod || 9, opts.kdjK || 3, opts.kdjD || 3);
                    break;
                default:
                    break;
            }
        }

        return out;
    }

    // =========================================================================
    // QUANT STRATEGY BACKTEST ENGINE
    // =========================================================================
    function runBacktest(strategy, candles, params) {
        const series = extractSeries(candles);
        const len = series.length;
        const p = params || {};

        if (len < 5) {
            return {
                netProfit: 0,
                winRate: 0,
                profitFactor: 0,
                maxDrawdown: 0,
                totalTrades: 0,
                winningTrades: 0,
                losingTrades: 0,
                trades: []
            };
        }

        const stratName = (strategy || 'EMA_CROSS').toUpperCase();
        const fastPeriod = parseInt(p.fast || 20, 10);
        const slowPeriod = parseInt(p.slow || 50, 10);
        const tpPips = Number(p.tpPips !== undefined ? p.tpPips : 30);
        const slPips = Number(p.slPips !== undefined ? p.slPips : 15);
        const lotSize = Number(p.lotSize || 1.0);

        // Derive pip size dynamically from price magnitude if not explicitly provided
        let pipSize = p.pipSize !== undefined ? Number(p.pipSize) : 0;
        if (!pipSize || pipSize <= 0) {
            const samplePrice = series.closes[0];
            if (samplePrice > 500) {
                pipSize = 1.0; // BTC, Indices, Gold points
            } else if (samplePrice > 20) {
                pipSize = 0.01; // JPY forex, stocks
            } else {
                pipSize = 0.0001; // Standard FX pairs (EURUSD, GBPUSD)
            }
        }

        const trades = [];
        let openPosition = null; // { type: 'BUY'|'SELL', entryPrice, entryIndex, entryTime, tp, sl }

        if (stratName === 'EMA_CROSS' || stratName === 'SMA_CROSS') {
            const isEma = stratName === 'EMA_CROSS';
            const fastSeries = isEma ? calculateSingleEMA(series.closes, fastPeriod) : calculateSingleSMA(series.closes, fastPeriod);
            const slowSeries = isEma ? calculateSingleEMA(series.closes, slowPeriod) : calculateSingleSMA(series.closes, slowPeriod);
            const startIdx = Math.max(fastPeriod, slowPeriod);

            for (let i = startIdx; i < len; i++) {
                const prevFast = fastSeries[i - 1];
                const prevSlow = slowSeries[i - 1];
                const currFast = fastSeries[i];
                const currSlow = slowSeries[i];

                if (prevFast === null || prevSlow === null || currFast === null || currSlow === null) {
                    continue;
                }

                const cHigh = series.highs[i];
                const cLow = series.lows[i];
                const cClose = series.closes[i];
                const cTime = series.times[i];

                // Check active position TP/SL triggers first
                if (openPosition) {
                    let closed = false;
                    let exitPrice = 0;
                    let exitReason = '';

                    if (openPosition.type === 'BUY') {
                        // Check Stop Loss
                        if (slPips > 0 && cLow <= openPosition.sl) {
                            closed = true;
                            exitPrice = openPosition.sl;
                            exitReason = 'SL';
                        } else if (tpPips > 0 && cHigh >= openPosition.tp) {
                            closed = true;
                            exitPrice = openPosition.tp;
                            exitReason = 'TP';
                        }
                    } else if (openPosition.type === 'SELL') {
                        // Check Stop Loss
                        if (slPips > 0 && cHigh >= openPosition.sl) {
                            closed = true;
                            exitPrice = openPosition.sl;
                            exitReason = 'SL';
                        } else if (tpPips > 0 && cLow <= openPosition.tp) {
                            closed = true;
                            exitPrice = openPosition.tp;
                            exitReason = 'TP';
                        }
                    }

                    if (closed) {
                        const priceDiff = openPosition.type === 'BUY'
                            ? exitPrice - openPosition.entryPrice
                            : openPosition.entryPrice - exitPrice;
                        const pips = Number((priceDiff / pipSize).toFixed(1));
                        const pnl = Number((pips * lotSize * 10).toFixed(2));
                        const returnPct = Number(((priceDiff / openPosition.entryPrice) * 100).toFixed(2));

                        trades.push({
                            id: trades.length + 1,
                            type: openPosition.type,
                            entryTime: openPosition.entryTime,
                            entryPrice: openPosition.entryPrice,
                            exitTime: cTime,
                            exitPrice: Number(exitPrice.toFixed(5)),
                            pips: pips,
                            pnl: pnl,
                            returnPct: returnPct,
                            reason: exitReason,
                            barsHeld: i - openPosition.entryIndex
                        });
                        openPosition = null;
                    }
                }

                // Crossover Detection
                const bullishCross = prevFast <= prevSlow && currFast > currSlow;
                const bearishCross = prevFast >= prevSlow && currFast < currSlow;

                if (bullishCross) {
                    // Close short if open
                    if (openPosition && openPosition.type === 'SELL') {
                        const priceDiff = openPosition.entryPrice - cClose;
                        const pips = Number((priceDiff / pipSize).toFixed(1));
                        const pnl = Number((pips * lotSize * 10).toFixed(2));
                        trades.push({
                            id: trades.length + 1,
                            type: 'SELL',
                            entryTime: openPosition.entryTime,
                            entryPrice: openPosition.entryPrice,
                            exitTime: cTime,
                            exitPrice: cClose,
                            pips: pips,
                            pnl: pnl,
                            returnPct: Number(((priceDiff / openPosition.entryPrice) * 100).toFixed(2)),
                            reason: 'REVERSAL',
                            barsHeld: i - openPosition.entryIndex
                        });
                        openPosition = null;
                    }

                    // Open long position
                    if (!openPosition) {
                        const entryPrice = cClose;
                        openPosition = {
                            type: 'BUY',
                            entryPrice: entryPrice,
                            entryIndex: i,
                            entryTime: cTime,
                            tp: tpPips > 0 ? entryPrice + (tpPips * pipSize) : 0,
                            sl: slPips > 0 ? entryPrice - (slPips * pipSize) : 0
                        };
                    }
                } else if (bearishCross) {
                    // Close long if open
                    if (openPosition && openPosition.type === 'BUY') {
                        const priceDiff = cClose - openPosition.entryPrice;
                        const pips = Number((priceDiff / pipSize).toFixed(1));
                        const pnl = Number((pips * lotSize * 10).toFixed(2));
                        trades.push({
                            id: trades.length + 1,
                            type: 'BUY',
                            entryTime: openPosition.entryTime,
                            entryPrice: openPosition.entryPrice,
                            exitTime: cTime,
                            exitPrice: cClose,
                            pips: pips,
                            pnl: pnl,
                            returnPct: Number(((priceDiff / openPosition.entryPrice) * 100).toFixed(2)),
                            reason: 'REVERSAL',
                            barsHeld: i - openPosition.entryIndex
                        });
                        openPosition = null;
                    }

                    // Open short position
                    if (!openPosition) {
                        const entryPrice = cClose;
                        openPosition = {
                            type: 'SELL',
                            entryPrice: entryPrice,
                            entryIndex: i,
                            entryTime: cTime,
                            tp: tpPips > 0 ? entryPrice - (tpPips * pipSize) : 0,
                            sl: slPips > 0 ? entryPrice + (slPips * pipSize) : 0
                        };
                    }
                }
            }
        } else if (stratName === 'RSI_OVERSOLD_OVERBOUGHT') {
            const rsiPeriod = parseInt(p.rsiPeriod || 14, 10);
            const rsiSeries = calculateRSI(series.closes, rsiPeriod);
            const oversold = Number(p.oversold || 30);
            const overbought = Number(p.overbought || 70);

            for (let i = rsiPeriod + 1; i < len; i++) {
                const prevRsi = rsiSeries[i - 1];
                const currRsi = rsiSeries[i];
                if (prevRsi === null || currRsi === null) continue;

                const cClose = series.closes[i];
                const cTime = series.times[i];

                if (openPosition) {
                    let closed = false;
                    let exitPrice = cClose;
                    let exitReason = '';

                    if (openPosition.type === 'BUY' && currRsi >= overbought) {
                        closed = true;
                        exitReason = 'RSI_OVERBOUGHT';
                    } else if (openPosition.type === 'SELL' && currRsi <= oversold) {
                        closed = true;
                        exitReason = 'RSI_OVERSOLD';
                    }

                    if (closed) {
                        const priceDiff = openPosition.type === 'BUY'
                            ? exitPrice - openPosition.entryPrice
                            : openPosition.entryPrice - exitPrice;
                        const pips = Number((priceDiff / pipSize).toFixed(1));
                        const pnl = Number((pips * lotSize * 10).toFixed(2));
                        trades.push({
                            id: trades.length + 1,
                            type: openPosition.type,
                            entryTime: openPosition.entryTime,
                            entryPrice: openPosition.entryPrice,
                            exitTime: cTime,
                            exitPrice: exitPrice,
                            pips: pips,
                            pnl: pnl,
                            returnPct: Number(((priceDiff / openPosition.entryPrice) * 100).toFixed(2)),
                            reason: exitReason,
                            barsHeld: i - openPosition.entryIndex
                        });
                        openPosition = null;
                    }
                }

                if (!openPosition) {
                    if (prevRsi < oversold && currRsi >= oversold) {
                        openPosition = {
                            type: 'BUY',
                            entryPrice: cClose,
                            entryIndex: i,
                            entryTime: cTime,
                            tp: 0,
                            sl: 0
                        };
                    } else if (prevRsi > overbought && currRsi <= overbought) {
                        openPosition = {
                            type: 'SELL',
                            entryPrice: cClose,
                            entryIndex: i,
                            entryTime: cTime,
                            tp: 0,
                            sl: 0
                        };
                    }
                }
            }
        }

        // Close remaining open position at end of data
        if (openPosition) {
            const lastIdx = len - 1;
            const exitPrice = series.closes[lastIdx];
            const priceDiff = openPosition.type === 'BUY'
                ? exitPrice - openPosition.entryPrice
                : openPosition.entryPrice - exitPrice;
            const pips = Number((priceDiff / pipSize).toFixed(1));
            const pnl = Number((pips * lotSize * 10).toFixed(2));

            trades.push({
                id: trades.length + 1,
                type: openPosition.type,
                entryTime: openPosition.entryTime,
                entryPrice: openPosition.entryPrice,
                exitTime: series.times[lastIdx],
                exitPrice: exitPrice,
                pips: pips,
                pnl: pnl,
                returnPct: Number(((priceDiff / openPosition.entryPrice) * 100).toFixed(2)),
                reason: 'END_OF_DATA',
                barsHeld: lastIdx - openPosition.entryIndex
            });
            openPosition = null;
        }

        // Compute performance statistics
        const totalTrades = trades.length;
        let winningTrades = 0;
        let losingTrades = 0;
        let grossProfit = 0;
        let grossLoss = 0;
        let runningPnl = 0;
        let peakPnl = 0;
        let maxDrawdown = 0;
        let totalNetProfit = 0;

        for (let t = 0; t < totalTrades; t++) {
            const tr = trades[t];
            totalNetProfit += tr.pnl;
            runningPnl += tr.pnl;

            if (tr.pnl > 0) {
                winningTrades++;
                grossProfit += tr.pnl;
            } else if (tr.pnl < 0) {
                losingTrades++;
                grossLoss += Math.abs(tr.pnl);
            }

            if (runningPnl > peakPnl) {
                peakPnl = runningPnl;
            }
            const dd = peakPnl - runningPnl;
            if (dd > maxDrawdown) {
                maxDrawdown = dd;
            }
        }

        const winRate = totalTrades > 0 ? Number(((winningTrades / totalTrades) * 100).toFixed(2)) : 0;
        const profitFactor = grossLoss === 0
            ? (grossProfit > 0 ? 99.99 : 1.0)
            : Number((grossProfit / grossLoss).toFixed(2));
        const maxDdPct = peakPnl > 0 ? Number(((maxDrawdown / peakPnl) * 100).toFixed(2)) : (maxDrawdown > 0 ? 100 : 0);

        return {
            netProfit: Number(totalNetProfit.toFixed(2)),
            winRate: winRate,
            profitFactor: profitFactor,
            maxDrawdown: Number(maxDrawdown.toFixed(2)),
            maxDrawdownPct: maxDdPct,
            totalTrades: totalTrades,
            winningTrades: winningTrades,
            losingTrades: losingTrades,
            grossProfit: Number(grossProfit.toFixed(2)),
            grossLoss: Number(grossLoss.toFixed(2)),
            trades: trades
        };
    }

    // =========================================================================
    // WORKER MESSAGE HANDLER (Standard HTML5 Web Worker)
    // =========================================================================
    if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
        self.onmessage = function (event) {
            const msg = event.data || {};
            const type = msg.type || '';
            const requestId = msg.requestId || null;
            const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

            try {
                if (type === 'CALCULATE_INDICATORS') {
                    const symbol = msg.symbol || 'MARKET';
                    const candles = msg.candles || [];
                    const requested = msg.indicators || ['SMA', 'EMA', 'BB', 'RSI', 'MACD', 'ATR', 'KDJ'];
                    const options = msg.options || msg.params || {};

                    const indicatorData = calculateIndicators(candles, requested, options);
                    const elapsed = typeof performance !== 'undefined' ? Number((performance.now() - startTime).toFixed(2)) : 0;

                    // Standard contract matching prompt: postMessage({ type: 'CALCULATE_COMPLETE', data: ... })
                    self.postMessage({
                        type: 'CALCULATE_COMPLETE',
                        symbol: symbol,
                        data: indicatorData,
                        indicators: indicatorData,
                        count: candles.length,
                        executionMs: elapsed,
                        requestId: requestId,
                        timestamp: Date.now()
                    });
                } else if (type === 'RUN_BACKTEST') {
                    const strategy = msg.strategy || 'EMA_CROSS';
                    const candles = msg.candles || [];
                    const params = msg.params || {};

                    const backtestData = runBacktest(strategy, candles, params);
                    const elapsed = typeof performance !== 'undefined' ? Number((performance.now() - startTime).toFixed(2)) : 0;

                    self.postMessage({
                        type: 'CALCULATE_COMPLETE',
                        subType: 'BACKTEST_COMPLETE',
                        strategy: strategy,
                        data: backtestData,
                        results: backtestData,
                        netProfit: backtestData.netProfit,
                        winRate: backtestData.winRate,
                        profitFactor: backtestData.profitFactor,
                        maxDrawdown: backtestData.maxDrawdown,
                        totalTrades: backtestData.totalTrades,
                        trades: backtestData.trades,
                        executionMs: elapsed,
                        requestId: requestId,
                        timestamp: Date.now()
                    });
                } else {
                    self.postMessage({
                        type: 'UNKNOWN_COMMAND',
                        message: `Worker received unrecognized message type: ${type}`,
                        requestId: requestId
                    });
                }
            } catch (err) {
                self.postMessage({
                    type: 'ERROR',
                    error: err && err.message ? err.message : String(err),
                    requestId: requestId
                });
            }
        };
    }

    // Export calculation functions for unit testing in Node.js environments
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            extractSeries,
            calculateSMA,
            calculateEMA,
            calculateBollingerBands,
            calculateRSI,
            calculateMACD,
            calculateATR,
            calculateKDJ,
            calculateIndicators,
            runBacktest
        };
    }
})();
