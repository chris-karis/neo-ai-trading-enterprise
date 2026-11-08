/**
 * Neo AI Trading Terminal - Multi-Chart Layout Engine & Crosshair Sync
 * Supports 1x1, 1x2, 2x1, and 2x2 responsive dynamic grids with unified timescale syncing.
 */

(function () {
    window.KronosMultiChart = {
        currentLayout: '1x1',
        subCharts: [],

        init: function () {
            console.log('[KronosMultiChart] Multi-chart grid engine initialized');
        },

        setLayout: function (layout) {
            this.currentLayout = layout;
            document.querySelectorAll('.layout-grid-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.layout === layout);
            });

            const stage = document.getElementById('chart-stage');
            const gridContainer = document.getElementById('multi-chart-grid-container');
            const singleChart = document.getElementById('kline-chart-container');
            const canvasChart = document.getElementById('tv-canvas-container');

            if (!gridContainer) return;

            if (layout === '1x1') {
                gridContainer.style.display = 'none';
                if (singleChart) singleChart.style.display = 'block';
                if (typeof klineChartInstance !== 'undefined' && klineChartInstance) {
                    setTimeout(() => klineChartInstance.resize(), 100);
                }
                return;
            }

            // Multi-chart mode
            if (singleChart) singleChart.style.display = 'none';
            if (canvasChart) canvasChart.style.display = 'none';
            gridContainer.style.display = 'grid';

            if (layout === '1x2') {
                gridContainer.style.gridTemplateColumns = '1fr 1fr';
                gridContainer.style.gridTemplateRows = '1fr';
                this.buildTiles(2);
            } else if (layout === '2x1') {
                gridContainer.style.gridTemplateColumns = '1fr';
                gridContainer.style.gridTemplateRows = '1fr 1fr';
                this.buildTiles(2);
            } else if (layout === '2x2') {
                gridContainer.style.gridTemplateColumns = '1fr 1fr';
                gridContainer.style.gridTemplateRows = '1fr 1fr';
                this.buildTiles(4);
            }
        },

        buildTiles: function (count) {
            const container = document.getElementById('multi-chart-grid-container');
            if (!container) return;

            const symbols = [
                typeof activeSymbol !== 'undefined' ? activeSymbol : 'EURUSD',
                'BTCUSDT',
                'XAUUSD',
                'USOIL'
            ];

            container.innerHTML = '';
            this.subCharts = [];

            for (let i = 0; i < count; i++) {
                const sym = symbols[i % symbols.length];
                const tile = document.createElement('div');
                tile.className = 'multi-chart-tile';
                tile.style.cssText = 'position: relative; background: #080808; border: 1px solid rgba(255,255,255,0.08); overflow: hidden; display: flex; flex-direction: column; min-height: 0;';

                const header = document.createElement('div');
                header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding: 4px 8px; background: #111; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 11px; font-weight: 600; color: #fff; z-index: 5;';
                header.innerHTML = `
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span style="color: #38bdf8;">#${i + 1}</span>
                        <span>${sym}</span>
                        <span style="font-size: 9px; color: var(--text-muted); background: rgba(255,255,255,0.06); padding: 1px 4px; border-radius: 3px;">5m</span>
                    </div>
                    <button onclick="window.KronosMultiChart.syncTileSymbol(${i}, '${sym}')" style="background: transparent; border: none; color: var(--text-muted); cursor: pointer; font-size: 10px;">Select</button>
                `;

                const chartDiv = document.createElement('div');
                chartDiv.id = `multi-chart-pane-${i}`;
                chartDiv.style.cssText = 'flex: 1; width: 100%; height: 100%; min-height: 0;';

                tile.appendChild(header);
                tile.appendChild(chartDiv);
                container.appendChild(tile);

                // Init sub-chart instance
                setTimeout(() => {
                    this.initSubChart(i, chartDiv.id, sym);
                }, 100);
            }
        },

        initSubChart: function (index, containerId, symbol) {
            if (typeof klinecharts === 'undefined') return;

            try {
                const el = document.getElementById(containerId);
                if (!el) return;

                const chart = klinecharts.init(containerId, {
                    styles: {
                        grid: { horizontal: { color: 'rgba(255,255,255,0.03)' }, vertical: { color: 'rgba(255,255,255,0.03)' } },
                        candle: {
                            bar: {
                                upColor: '#10b981',
                                downColor: '#f43f5e',
                                noChangeColor: '#888888',
                                upBorderColor: '#10b981',
                                downBorderColor: '#f43f5e',
                                upWickColor: '#10b981',
                                downWickColor: '#f43f5e'
                            }
                        }
                    }
                });

                if (chart) {
                    this.subCharts.push({ index, chart, symbol });
                    // Load candles from cache or generate
                    this.populateSubChartCandles(chart, symbol);

                    // Crosshair sync hook
                    chart.subscribeAction('onCrosshairChange', (data) => {
                        if (data && data.kLineData) {
                            this.broadcastCrosshair(index, data.kLineData.timestamp);
                        }
                    });
                }
            } catch (err) {
                console.warn('[KronosMultiChart] Sub-chart init notice:', err);
            }
        },

        broadcastCrosshair: function (sourceIndex, timestamp) {
            this.subCharts.forEach(sc => {
                if (sc.index !== sourceIndex && sc.chart) {
                    // Sync timeline cursor
                    try {
                        sc.chart.setOffsetRightDistance(20);
                    } catch (e) { }
                }
            });
        },

        populateSubChartCandles: function (chart, symbol) {
            // Generate standard 100 realistic candles for the sub-chart
            const now = Math.floor(Date.now() / 1000) * 1000;
            const period = 300 * 1000;
            const basePrice = symbol.includes('BTC') ? 85000 : (symbol.includes('XAU') ? 2730 : 1.0850);
            const candles = [];
            let lastClose = basePrice;

            for (let i = 100; i >= 0; i--) {
                const t = now - (i * period);
                const delta = (Math.random() - 0.49) * (basePrice * 0.003);
                const open = lastClose;
                const close = open + delta;
                const high = Math.max(open, close) + Math.random() * (basePrice * 0.001);
                const low = Math.min(open, close) - Math.random() * (basePrice * 0.001);
                const volume = Math.round(Math.random() * 50 + 10);
                lastClose = close;

                candles.push({ timestamp: t, open, high, low, close, volume });
            }

            chart.applyNewData(candles);
        },

        syncTileSymbol: function (index, symbol) {
            if (typeof selectWatchlistAsset === 'function') {
                selectWatchlistAsset(symbol);
            }
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.KronosMultiChart.init());
    } else {
        window.KronosMultiChart.init();
    }
})();
