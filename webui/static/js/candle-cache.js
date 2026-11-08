/**
 * Kronos Autonomous AI Trading Terminal - Client-Side Candle Cache Engine
 * File: webui/static/js/candle-cache.js
 * 
 * Strict Obsidian OLED Production Standards:
 * - High-speed IndexedDB caching layer with atomic transaction guarantees.
 * - Database: 'KronosMarketDB', Store: 'candles_store' with compound/composite keyPath.
 * - Stores up to 5,000 candles per symbol + interval with millisecond timestamps.
 * - Deduplicates and sorts streaming candle updates by timestamp.
 * - Graceful zero-failure fallback to In-Memory Cache in Private Browsing / Restricted Sandbox mode.
 */

/* global indexedDB, window, globalThis */

(function () {
    'use strict';

    class KronosCandleCacheEngine {
        /**
         * Initialize KronosCandleCache configuration
         * @param {Object} [options]
         */
        constructor(options) {
            const opts = options || {};
            this.dbName = opts.dbName || 'KronosMarketDB';
            this.storeName = opts.storeName || 'candles_store';
            this.version = opts.version || 1;
            this.maxCandles = opts.maxCandles || 5000;

            this.db = null;
            this.fallbackMap = new Map();
            this.useFallback = false;
            this.isInitialized = false;
            this.initPromise = null;
        }

        /**
         * Normalizes symbol and interval into uniform uppercase / lowercase representations
         * @private
         */
        _normalizeKey(symbol, interval) {
            const s = String(symbol || 'UNKNOWN').toUpperCase().trim().replace('/', '').replace('.P', '');
            const itv = String(interval || '1m').toLowerCase().trim();
            return {
                symbol: s,
                interval: itv,
                compositeKey: `${s}_${itv}`
            };
        }

        /**
         * Extracts a consistent numeric timestamp for candle ordering & deduplication
         * @private
         */
        _extractTimestamp(candle) {
            if (!candle) return 0;
            const raw = candle.timestamp !== undefined
                ? candle.timestamp
                : (candle.timestamps !== undefined ? candle.timestamps : (candle.time !== undefined ? candle.time : null));

            if (typeof raw === 'number') {
                return raw > 1e11 ? raw : raw * 1000; // normalize seconds to ms
            }
            if (typeof raw === 'string') {
                const parsed = new Date(raw).getTime();
                return isNaN(parsed) ? 0 : parsed;
            }
            return 0;
        }

        /**
         * Initialize connection to IndexedDB with automatic schema migration
         * and private-browsing fallback detection.
         * @returns {Promise<boolean>}
         */
        async init() {
            if (this.isInitialized && (this.db || this.useFallback)) {
                return true;
            }

            if (this.initPromise) {
                return this.initPromise;
            }

            this.initPromise = new Promise((resolve) => {
                // Check if IndexedDB is available in the current environment
                const idb = typeof indexedDB !== 'undefined'
                    ? indexedDB
                    : (typeof window !== 'undefined' && window.indexedDB ? window.indexedDB : null);

                if (!idb) {
                    console.info('[KronosCandleCache] IndexedDB API unavailable. Operating in in-memory fallback mode.');
                    this.useFallback = true;
                    this.isInitialized = true;
                    resolve(true);
                    return;
                }

                let req;
                try {
                    req = idb.open(this.dbName, this.version);
                } catch (err) {
                    console.warn('[KronosCandleCache] IndexedDB open blocked (private browsing mode). Fallback activated.', err);
                    this.useFallback = true;
                    this.isInitialized = true;
                    resolve(true);
                    return;
                }

                req.onupgradeneeded = (event) => {
                    try {
                        const db = event.target.result;
                        if (!db.objectStoreNames.contains(this.storeName)) {
                            // Compound keyPath: [symbol, interval] satisfies [symbol+interval] specification
                            db.createObjectStore(this.storeName, { keyPath: ['symbol', 'interval'] });
                        }
                    } catch (upgradeErr) {
                        console.warn('[KronosCandleCache] Upgrade error in object store creation:', upgradeErr);
                    }
                };

                req.onsuccess = (event) => {
                    this.db = event.target.result;
                    this.useFallback = false;
                    this.isInitialized = true;

                    // Handle spontaneous connection termination (e.g. database cleared or closed by browser)
                    this.db.onversionchange = () => {
                        if (this.db) {
                            this.db.close();
                            this.db = null;
                            this.isInitialized = false;
                        }
                    };

                    resolve(true);
                };

                req.onerror = (event) => {
                    const err = event && event.target ? event.target.error : event;
                    console.warn('[KronosCandleCache] IndexedDB initialization failed. Falling back to memory cache:', err);
                    this.useFallback = true;
                    this.isInitialized = true;
                    resolve(true);
                };

                req.onblocked = () => {
                    console.warn('[KronosCandleCache] IndexedDB open request was blocked. Operating in memory fallback mode.');
                    this.useFallback = true;
                    this.isInitialized = true;
                    resolve(true);
                };
            });

            return this.initPromise;
        }

        /**
         * Retrieve cached candles for a given symbol and interval
         * @param {string} symbol
         * @param {string} interval
         * @returns {Promise<Array<Object>|null>}
         */
        async getCandles(symbol, interval) {
            if (!this.isInitialized) {
                await this.init();
            }

            const { symbol: s, interval: itv, compositeKey } = this._normalizeKey(symbol, interval);

            // In-Memory Fallback Path
            if (this.useFallback || !this.db) {
                const cached = this.fallbackMap.get(compositeKey);
                if (cached && Array.isArray(cached.candles) && cached.candles.length > 0) {
                    return cached.candles.slice();
                }
                return null;
            }

            // IndexedDB Storage Path
            return new Promise((resolve) => {
                try {
                    const tx = this.db.transaction([this.storeName], 'readonly');
                    const store = tx.objectStore(this.storeName);

                    // Determine key format based on keyPath definition
                    let req;
                    if (Array.isArray(store.keyPath)) {
                        req = store.get([s, itv]);
                    } else if (typeof store.keyPath === 'string') {
                        req = store.get(compositeKey);
                    } else {
                        req = store.get([s, itv]);
                    }

                    req.onsuccess = (e) => {
                        const record = e.target.result;
                        if (record && Array.isArray(record.candles) && record.candles.length > 0) {
                            resolve(record.candles);
                        } else {
                            resolve(null);
                        }
                    };

                    req.onerror = () => {
                        // Fallback check on error
                        const mem = this.fallbackMap.get(compositeKey);
                        resolve(mem && mem.candles ? mem.candles.slice() : null);
                    };
                } catch (txErr) {
                    console.warn('[KronosCandleCache] Read transaction exception:', txErr);
                    const mem = this.fallbackMap.get(compositeKey);
                    resolve(mem && mem.candles ? mem.candles.slice() : null);
                }
            });
        }

        /**
         * Saves up to 5,000 candles with millisecond timestamp for symbol and interval
         * @param {string} symbol
         * @param {string} interval
         * @param {Array<Object>} candles
         * @returns {Promise<Array<Object>>}
         */
        async setCandles(symbol, interval, candles) {
            if (!this.isInitialized) {
                await this.init();
            }

            const candleList = Array.isArray(candles) ? candles : [];
            const { symbol: s, interval: itv, compositeKey } = this._normalizeKey(symbol, interval);

            // Cap at maximum configured limit (default 5,000) preserving most recent
            const cappedCandles = candleList.length > this.maxCandles
                ? candleList.slice(-this.maxCandles)
                : candleList.slice();

            const record = {
                symbol: s,
                interval: itv,
                key: compositeKey,
                candles: cappedCandles,
                count: cappedCandles.length,
                timestamp: Date.now(),
                updatedAt: Date.now()
            };

            // Update in-memory fallback map always for instant sync
            this.fallbackMap.set(compositeKey, record);

            // Return early if working in pure fallback mode
            if (this.useFallback || !this.db) {
                return cappedCandles;
            }

            // Write to IndexedDB
            return new Promise((resolve, reject) => {
                try {
                    const tx = this.db.transaction([this.storeName], 'readwrite');
                    const store = tx.objectStore(this.storeName);
                    const putReq = store.put(record);

                    putReq.onsuccess = () => {
                        resolve(cappedCandles);
                    };

                    putReq.onerror = (e) => {
                        console.warn('[KronosCandleCache] Write request error:', e.target ? e.target.error : e);
                        // Still resolve because fallbackMap holds the state
                        resolve(cappedCandles);
                    };

                    tx.onabort = () => {
                        resolve(cappedCandles);
                    };
                } catch (err) {
                    console.warn('[KronosCandleCache] Write transaction error:', err);
                    resolve(cappedCandles);
                }
            });
        }

        /**
         * Merges and deduplicates newCandles into existing cached series by timestamp.
         * Saves the combined dataset (up to 5,000 bars) and returns the merged array.
         * @param {string} symbol
         * @param {string} interval
         * @param {Array<Object>} newCandles
         * @returns {Promise<Array<Object>>}
         */
        async appendCandles(symbol, interval, newCandles) {
            if (!Array.isArray(newCandles) || newCandles.length === 0) {
                const existing = await this.getCandles(symbol, interval);
                return existing || [];
            }

            const existingCandles = (await this.getCandles(symbol, interval)) || [];

            // Fast timestamp deduplication using Map
            const candleMap = new Map();

            // 1. Ingest existing candles
            for (let i = 0; i < existingCandles.length; i++) {
                const c = existingCandles[i];
                const ts = this._extractTimestamp(c);
                if (ts > 0) {
                    candleMap.set(ts, c);
                } else {
                    candleMap.set(`idx_${i}`, c);
                }
            }

            // 2. Ingest new candles (overwrites incomplete current building bar with latest)
            for (let i = 0; i < newCandles.length; i++) {
                const c = newCandles[i];
                const ts = this._extractTimestamp(c);
                if (ts > 0) {
                    candleMap.set(ts, c);
                } else {
                    candleMap.set(`new_${i}`, c);
                }
            }

            // 3. Extract and sort chronologically ascending
            const merged = Array.from(candleMap.values());
            merged.sort((a, b) => {
                const tsA = this._extractTimestamp(a);
                const tsB = this._extractTimestamp(b);
                return tsA - tsB;
            });

            // 4. Persist and enforce up to 5,000 candles
            return await this.setCandles(symbol, interval, merged);
        }

        /**
         * Clears all cached candles from both IndexedDB and in-memory store
         * @returns {Promise<boolean>}
         */
        async clearCache() {
            if (!this.isInitialized) {
                await this.init();
            }

            this.fallbackMap.clear();

            if (this.useFallback || !this.db) {
                return true;
            }

            return new Promise((resolve) => {
                try {
                    const tx = this.db.transaction([this.storeName], 'readwrite');
                    const store = tx.objectStore(this.storeName);
                    const clearReq = store.clear();

                    clearReq.onsuccess = () => resolve(true);
                    clearReq.onerror = () => resolve(false);
                } catch (err) {
                    console.warn('[KronosCandleCache] Clear error:', err);
                    resolve(true);
                }
            });
        }

        /**
         * Check whether the cache is currently operating in in-memory fallback mode
         * @returns {boolean}
         */
        isFallbackMode() {
            return this.useFallback;
        }
    }

    // Singleton instance for global terminal use
    const KronosCandleCache = new KronosCandleCacheEngine();
    KronosCandleCache.KronosCandleCache = KronosCandleCacheEngine;

    // Browser Global Export
    if (typeof window !== 'undefined') {
        window.KronosCandleCache = KronosCandleCache;
    }
    if (typeof globalThis !== 'undefined') {
        globalThis.KronosCandleCache = KronosCandleCache;
    }

    // CommonJS / Node Module Export
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = KronosCandleCache;
    }
})();
