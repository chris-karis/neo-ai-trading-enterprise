/**
 * Neo AI Trading Terminal - Professional Technical Drawing Overlays & Persistence
 * Integrates Andrews Pitchfork, Enhanced Fibonacci Levels, Ray, Trendlines, Channels
 * with LocalStorage Serialization across page refreshes and symbol changes.
 */

(function () {
    window.KronosDrawings = {
        activeTool: 'crosshair',
        savedKeyPrefix: 'kronos_drawings_',

        init: function () {
            this.registerPitchforkOverlay();
            this.registerDrawingHooks();
            console.log('[KronosDrawings] Drawing engine & persistence initialized');
        },

        registerPitchforkOverlay: function () {
            if (typeof klinecharts === 'undefined' || !klinecharts.registerOverlay) return;

            try {
                klinecharts.registerOverlay({
                    name: 'pitchfork',
                    totalStep: 4,
                    needDefaultPointFigure: true,
                    needDefaultXAxisFigure: false,
                    needDefaultYAxisFigure: false,
                    createPointFigures: function ({ coordinates }) {
                        if (coordinates.length < 2) return [];

                        const p0 = coordinates[0]; // Pivot handle
                        const p1 = coordinates[1]; // Reaction high
                        const figures = [];

                        if (coordinates.length === 2) {
                            figures.push({
                                type: 'line',
                                attrs: { coordinates: [p0, p1] },
                                styles: { style: 'dashed', color: '#38bdf8', size: 1.5 }
                            });
                            return figures;
                        }

                        const p2 = coordinates[2]; // Reaction low
                        // Midpoint between P1 and P2
                        const midX = (p1.x + p2.x) / 2;
                        const midY = (p1.y + p2.y) / 2;

                        // Direction vector from P0 through Midpoint
                        const dx = midX - p0.x;
                        const dy = midY - p0.y;
                        const len = Math.sqrt(dx * dx + dy * dy) || 1;
                        const extendLen = 2000; // Extend across screen
                        const extX = p0.x + (dx / len) * extendLen;
                        const extY = p0.y + (dy / len) * extendLen;

                        // Median Line
                        figures.push({
                            type: 'line',
                            attrs: { coordinates: [p0, { x: extX, y: extY }] },
                            styles: { style: 'solid', color: '#00F5A0', size: 2 }
                        });

                        // Reaction Handle (P1 to P2)
                        figures.push({
                            type: 'line',
                            attrs: { coordinates: [p1, p2] },
                            styles: { style: 'dashed', color: 'rgba(255,255,255,0.4)', size: 1 }
                        });

                        // Upper Prong (Parallel through P1)
                        figures.push({
                            type: 'line',
                            attrs: { coordinates: [p1, { x: p1.x + (dx / len) * extendLen, y: p1.y + (dy / len) * extendLen }] },
                            styles: { style: 'solid', color: '#38BDF8', size: 1.5 }
                        });

                        // Lower Prong (Parallel through P2)
                        figures.push({
                            type: 'line',
                            attrs: { coordinates: [p2, { x: p2.x + (dx / len) * extendLen, y: p2.y + (dy / len) * extendLen }] },
                            styles: { style: 'solid', color: '#FF3366', size: 1.5 }
                        });

                        return figures;
                    }
                });
            } catch (e) {
                console.warn('[KronosDrawings] Overlay registration note:', e);
            }
        },

        registerDrawingHooks: function () {
            if (typeof klineChartInstance === 'undefined' || !klineChartInstance) return;

            try {
                // Subscribe to overlay drawing events
                klineChartInstance.subscribeAction('onDrawEnd', function (data) {
                    if (window.KronosDrawings) {
                        window.KronosDrawings.saveAllDrawings();
                    }
                });
            } catch (e) { }
        },

        setTool: function (tool, btn) {
            this.activeTool = tool;
            document.querySelectorAll('.draw-tool-btn').forEach(b => b.classList.remove('active'));
            if (btn) btn.classList.add('active');

            if (tool === 'crosshair' || tool === 'pointer') {
                return;
            }

            if (typeof klineChartInstance !== 'undefined' && klineChartInstance) {
                const overlayMap = {
                    'trendline': 'segment',
                    'ray': 'rayLine',
                    'horizray': 'horizontalRayLine',
                    'horizline': 'horizontalStraightLine',
                    'fib': 'fibonacciLine',
                    'channel': 'parallelStraightLine',
                    'pitchfork': 'pitchfork',
                    'text': 'simpleAnnotation',
                    'measure': 'priceLine'
                };

                const overlayName = overlayMap[tool] || tool;
                try {
                    let overlayOptions = { name: overlayName };
                    if (tool === 'fib') {
                        overlayOptions.styles = {
                            line: { style: 'solid', size: 1.5, color: '#38BDF8' },
                            text: { color: '#00F5A0', size: 10, family: 'JetBrains Mono' }
                        };
                    }
                    const overlayId = klineChartInstance.createOverlay(overlayOptions);
                    setTimeout(() => this.saveAllDrawings(), 500);
                } catch (e) {
                    console.error('[KronosDrawings] Failed to create overlay:', e);
                }
            }
        },

        saveAllDrawings: function (symbol) {
            const sym = symbol || (typeof activeSymbol !== 'undefined' ? activeSymbol : 'DEFAULT');
            if (typeof klineChartInstance === 'undefined' || !klineChartInstance) return;

            try {
                const overlays = klineChartInstance.getOverlays();
                if (!Array.isArray(overlays)) return;

                // Filter out internal AI overlays
                const userOverlays = overlays.filter(ov => {
                    if (!ov || !ov.name) return false;
                    if (ov.name.includes('ai_') || (typeof klineAiOverlayIds !== 'undefined' && klineAiOverlayIds.has(ov.id))) {
                        return false;
                    }
                    return true;
                }).map(ov => ({
                    id: ov.id,
                    name: ov.name,
                    points: ov.points,
                    styles: ov.styles,
                    lock: ov.lock
                }));

                localStorage.setItem(this.savedKeyPrefix + sym, JSON.stringify(userOverlays));
            } catch (e) {
                console.warn('[KronosDrawings] Save error:', e);
            }
        },

        restoreDrawings: function (symbol) {
            const sym = symbol || (typeof activeSymbol !== 'undefined' ? activeSymbol : 'DEFAULT');
            if (typeof klineChartInstance === 'undefined' || !klineChartInstance) return;

            try {
                const raw = localStorage.getItem(this.savedKeyPrefix + sym);
                if (!raw) return;

                const userOverlays = JSON.parse(raw);
                if (!Array.isArray(userOverlays)) return;

                userOverlays.forEach(ov => {
                    try {
                        klineChartInstance.createOverlay({
                            name: ov.name,
                            points: ov.points,
                            styles: ov.styles,
                            lock: ov.lock
                        });
                    } catch (err) { }
                });
            } catch (e) {
                console.warn('[KronosDrawings] Restore error:', e);
            }
        },

        clearAllDrawings: function (symbol) {
            const sym = symbol || (typeof activeSymbol !== 'undefined' ? activeSymbol : 'DEFAULT');
            if (typeof klineChartInstance !== 'undefined' && klineChartInstance) {
                try {
                    const overlays = klineChartInstance.getOverlays();
                    if (Array.isArray(overlays)) {
                        overlays.forEach(ov => {
                            if (!ov.name.includes('ai_') && !(typeof klineAiOverlayIds !== 'undefined' && klineAiOverlayIds.has(ov.id))) {
                                klineChartInstance.removeOverlay(ov.id);
                            }
                        });
                    }
                } catch (e) {
                    klineChartInstance.removeOverlay();
                }
            }
            localStorage.removeItem(this.savedKeyPrefix + sym);
            if (typeof showTvToast === 'function') {
                showTvToast('Drawings Cleared', `Removed all saved overlays for ${sym}`, 'info');
            }
        }
    };

    // Auto-init on DOMContentLoaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.KronosDrawings.init());
    } else {
        window.KronosDrawings.init();
    }
})();
