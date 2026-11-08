/**
 * Neo AI Trading Terminal - Institutional Algorithmic Order Management
 * Supports TWAP, VWAP, Grid Trading, and Iceberg execution engines.
 */

(function () {
    window.KronosAlgoOrders = {
        activeOrders: [],
        pollInterval: null,

        init: function () {
            this.bindEvents();
            this.startPolling();
            console.log('[KronosAlgoOrders] Algorithmic order engine initialized');
        },

        bindEvents: function () {
            const typeSelect = document.getElementById('order-type-select');
            if (typeSelect) {
                typeSelect.addEventListener('change', (e) => this.onOrderTypeChange(e.target.value));
            }
        },

        onOrderTypeChange: function (type) {
            const algoParamsContainer = document.getElementById('algo-params-container');
            if (!algoParamsContainer) return;

            if (['TWAP', 'VWAP', 'GRID', 'ICEBERG'].includes(type)) {
                algoParamsContainer.style.display = 'block';
                this.renderAlgoInputs(type);
            } else {
                algoParamsContainer.style.display = 'none';
            }
        },

        renderAlgoInputs: function (type) {
            const container = document.getElementById('algo-params-container');
            if (!container) return;

            let html = '';
            if (type === 'TWAP') {
                html = `
                    <div style="background: rgba(56,189,248,0.06); border: 1px solid rgba(56,189,248,0.25); border-radius: 6px; padding: 10px; margin-top: 8px;">
                        <div style="font-size: 11px; font-weight: 700; color: #38bdf8; margin-bottom: 8px;">⏱️ TWAP Execution Slicing</div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <div>
                                <label style="font-size: 10px; color: var(--text-muted); display: block;">Duration (Mins)</label>
                                <input type="number" id="algo-twap-duration" value="15" min="1" max="240" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                            </div>
                            <div>
                                <label style="font-size: 10px; color: var(--text-muted); display: block;">Tranches (Slices)</label>
                                <input type="number" id="algo-twap-slices" value="5" min="2" max="50" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                            </div>
                        </div>
                        <div style="margin-top: 6px; font-size: 10px; color: var(--text-muted);">
                            <label><input type="checkbox" id="algo-twap-jitter" checked> Anti-Detection Random Jitter (±15%)</label>
                        </div>
                    </div>
                `;
            } else if (type === 'VWAP') {
                html = `
                    <div style="background: rgba(0,245,160,0.06); border: 1px solid rgba(0,245,160,0.25); border-radius: 6px; padding: 10px; margin-top: 8px;">
                        <div style="font-size: 11px; font-weight: 700; color: #00f5a0; margin-bottom: 8px;">📊 VWAP Volume-Weighted Distribution</div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <div>
                                <label style="font-size: 10px; color: var(--text-muted); display: block;">Horizon (Mins)</label>
                                <input type="number" id="algo-vwap-duration" value="30" min="5" max="360" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                            </div>
                            <div>
                                <label style="font-size: 10px; color: var(--text-muted); display: block;">Slices</label>
                                <input type="number" id="algo-vwap-slices" value="6" min="3" max="30" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                            </div>
                        </div>
                        <div style="margin-top: 6px; font-size: 10px; color: #8b949e;">U-shaped intraday volume profile weighting automatically applied.</div>
                    </div>
                `;
            } else if (type === 'GRID') {
                html = `
                    <div style="background: rgba(168,85,247,0.06); border: 1px solid rgba(168,85,247,0.25); border-radius: 6px; padding: 10px; margin-top: 8px;">
                        <div style="font-size: 11px; font-weight: 700; color: #a855f7; margin-bottom: 8px;">🕸️ Grid Trading Matrix</div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <div>
                                <label style="font-size: 10px; color: var(--text-muted); display: block;">Lower Price</label>
                                <input type="number" step="any" id="algo-grid-lower" placeholder="Auto -2%" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                            </div>
                            <div>
                                <label style="font-size: 10px; color: var(--text-muted); display: block;">Upper Price</label>
                                <input type="number" step="any" id="algo-grid-upper" placeholder="Auto +2%" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                            </div>
                        </div>
                        <div style="margin-top: 6px;">
                            <label style="font-size: 10px; color: var(--text-muted); display: block;">Grid Levels (Tiers)</label>
                            <input type="number" id="algo-grid-levels" value="6" min="3" max="20" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                        </div>
                    </div>
                `;
            } else if (type === 'ICEBERG') {
                html = `
                    <div style="background: rgba(244,63,94,0.06); border: 1px solid rgba(244,63,94,0.25); border-radius: 6px; padding: 10px; margin-top: 8px;">
                        <div style="font-size: 11px; font-weight: 700; color: #f43f5e; margin-bottom: 8px;">🧊 Iceberg Masked Liquidity</div>
                        <div>
                            <label style="font-size: 10px; color: var(--text-muted); display: block;">Peak Visible Size (Lots in Book)</label>
                            <input type="number" step="any" id="algo-iceberg-display" value="0.2" class="lot-input" style="width: 100%; height: 28px; font-size: 11px;">
                        </div>
                        <div style="margin-top: 6px; font-size: 10px; color: #8b949e;">Only peak size is shown to market depth; refills upon fill.</div>
                    </div>
                `;
            }
            container.innerHTML = html;
        },

        submitAlgoOrder: async function (side) {
            const sym = typeof activeSymbol !== 'undefined' ? activeSymbol : 'BTCUSDT';
            const lotsEl = document.getElementById('order-lots') || document.getElementById('bt-order-size');
            const totalLots = lotsEl ? parseFloat(lotsEl.value) || 1.0 : 1.0;
            const typeSelect = document.getElementById('order-type-select');
            const algoType = typeSelect ? typeSelect.value : 'TWAP';

            const payload = {
                symbol: sym,
                side: side,
                algo_type: algoType,
                total_lots: totalLots
            };

            if (algoType === 'TWAP') {
                const dur = document.getElementById('algo-twap-duration');
                const sl = document.getElementById('algo-twap-slices');
                payload.duration_min = dur ? parseInt(dur.value) : 15;
                payload.slices = sl ? parseInt(sl.value) : 5;
            } else if (algoType === 'VWAP') {
                const dur = document.getElementById('algo-vwap-duration');
                const sl = document.getElementById('algo-vwap-slices');
                payload.duration_min = dur ? parseInt(dur.value) : 30;
                payload.slices = sl ? parseInt(sl.value) : 6;
            } else if (algoType === 'GRID') {
                const low = document.getElementById('algo-grid-lower');
                const up = document.getElementById('algo-grid-upper');
                const lvl = document.getElementById('algo-grid-levels');
                if (low && low.value) payload.grid_lower = parseFloat(low.value);
                if (up && up.value) payload.grid_upper = parseFloat(up.value);
                payload.grid_levels = lvl ? parseInt(lvl.value) : 6;
            } else if (algoType === 'ICEBERG') {
                const disp = document.getElementById('algo-iceberg-display');
                payload.display_lots = disp ? parseFloat(disp.value) : totalLots / 5;
            }

            try {
                const resp = await axios.post('/api/orders/algo', payload);
                if (resp.data && resp.data.success) {
                    if (typeof showTvToast === 'function') {
                        showTvToast('Algo Order Submitted', `${algoType} ${side} ${totalLots} lots on ${sym}`, 'success');
                    }
                    this.fetchAlgoOrders();
                    if (typeof switchTradingDockTab === 'function') {
                        switchTradingDockTab('algo');
                    }
                } else {
                    if (typeof showTvToast === 'function') {
                        showTvToast('Algo Order Error', resp.data.error || 'Failed', 'danger');
                    }
                }
            } catch (err) {
                console.error('[KronosAlgoOrders] Error submitting:', err);
                if (typeof showTvToast === 'function') {
                    showTvToast('Execution Error', err.message, 'danger');
                }
            }
        },

        startPolling: function () {
            this.fetchAlgoOrders();
            this.pollInterval = setInterval(() => this.fetchAlgoOrders(), 3000);
        },

        fetchAlgoOrders: async function () {
            try {
                const resp = await axios.get('/api/orders/algo');
                if (resp.data && resp.data.success) {
                    this.activeOrders = resp.data.active_orders || [];
                    this.renderAlgoDock(resp.data.active_orders, resp.data.history_orders);
                }
            } catch (err) { }
        },

        cancelOrder: async function (orderId) {
            try {
                const resp = await axios.post('/api/orders/algo/cancel', { order_id: orderId });
                if (resp.data && resp.data.success) {
                    if (typeof showTvToast === 'function') {
                        showTvToast('Algo Order Canceled', `Order ${orderId} halted`, 'info');
                    }
                    this.fetchAlgoOrders();
                }
            } catch (err) { }
        },

        renderAlgoDock: function (active, history) {
            const tbody = document.getElementById('dock-algo-tbody');
            if (!tbody) return;

            const badgeCount = document.getElementById('dock-algo-count');
            if (badgeCount) badgeCount.textContent = (active || []).length;

            if ((!active || active.length === 0) && (!history || history.length === 0)) {
                tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 25px;">No algorithmic orders active. Select TWAP, VWAP, Grid or Iceberg in Order Panel.</td></tr>';
                return;
            }

            let html = '';
            (active || []).forEach(o => {
                const sideColor = o.side === 'BUY' ? '#10b981' : '#f43f5e';
                html += `
                    <tr>
                        <td style="font-weight: 600; color: #fff;">${o.symbol}</td>
                        <td style="color: ${sideColor}; font-weight: 700;">${o.side}</td>
                        <td><span style="background: rgba(56,189,248,0.15); color: #38bdf8; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700;">${o.algo_type}</span></td>
                        <td>${o.filled_lots} / ${o.total_lots} Lots</td>
                        <td>$${o.avg_price ? o.avg_price.toLocaleString() : '-'}</td>
                        <td>
                            <div style="background: rgba(255,255,255,0.08); border-radius: 3px; height: 6px; width: 80px; overflow: hidden; display: inline-block; vertical-align: middle; margin-right: 6px;">
                                <div style="background: #38bdf8; height: 100%; width: ${o.progress_pct}%;"></div>
                            </div>
                            <span style="font-size: 10px; color: var(--text-muted);">${o.progress_pct}%</span>
                        </td>
                        <td><span style="color: #38bdf8; font-weight: 600;">ACTIVE</span></td>
                        <td><button onclick="window.KronosAlgoOrders.cancelOrder('${o.order_id}')" style="background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.3); color: #f43f5e; padding: 2px 8px; border-radius: 4px; font-size: 10px; cursor: pointer;">Cancel</button></td>
                    </tr>
                `;
            });

            (history || []).slice(0, 5).forEach(o => {
                const sideColor = o.side === 'BUY' ? '#10b981' : '#f43f5e';
                const statusColor = o.status === 'COMPLETED' ? '#10b981' : '#8b949e';
                html += `
                    <tr style="opacity: 0.65;">
                        <td style="color: var(--text-muted);">${o.symbol}</td>
                        <td style="color: ${sideColor};">${o.side}</td>
                        <td><span style="background: rgba(255,255,255,0.06); color: var(--text-muted); padding: 2px 6px; border-radius: 4px; font-size: 10px;">${o.algo_type}</span></td>
                        <td>${o.filled_lots} / ${o.total_lots} Lots</td>
                        <td>$${o.avg_price ? o.avg_price.toLocaleString() : '-'}</td>
                        <td><span style="font-size: 10px; color: var(--text-muted);">${o.progress_pct}%</span></td>
                        <td><span style="color: ${statusColor}; font-weight: 600;">${o.status}</span></td>
                        <td>-</td>
                    </tr>
                `;
            });

            tbody.innerHTML = html;
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.KronosAlgoOrders.init());
    } else {
        window.KronosAlgoOrders.init();
    }
})();
