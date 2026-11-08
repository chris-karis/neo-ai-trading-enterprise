/**
 * Neo AI Trading Terminal - Depth of Market (DOM) Ladder & Volume Profile (VPVR)
 * Provides 1-click execution at price tiers, real-time depth visualization, POC & Value Area.
 */

(function () {
    window.KronosDOM = {
        isOpen: false,
        pollInterval: null,
        currentSymbol: null,

        init: function () {
            console.log('[KronosDOM] Depth of Market ladder engine initialized');
        },

        toggle: function () {
            this.isOpen = !this.isOpen;
            const drawer = document.getElementById('dom-ladder-drawer');
            const btn = document.getElementById('btn-toggle-dom');
            if (drawer) {
                drawer.style.display = this.isOpen ? 'flex' : 'none';
            }
            if (btn) {
                btn.classList.toggle('active', this.isOpen);
            }

            if (this.isOpen) {
                this.fetchDepth();
                if (!this.pollInterval) {
                    this.pollInterval = setInterval(() => this.fetchDepth(), 2000);
                }
            } else {
                if (this.pollInterval) {
                    clearInterval(this.pollInterval);
                    this.pollInterval = null;
                }
            }
        },

        fetchDepth: async function () {
            const sym = typeof activeSymbol !== 'undefined' ? activeSymbol : 'BTCUSDT';
            this.currentSymbol = sym;

            try {
                const resp = await axios.get(`/api/market/depth/${sym}`);
                if (resp.data && resp.data.success) {
                    this.renderLadder(resp.data);
                }
            } catch (err) { }
        },

        renderLadder: function (data) {
            const tbody = document.getElementById('dom-ladder-tbody');
            if (!tbody) return;

            const spreadEl = document.getElementById('dom-spread-badge');
            if (spreadEl) {
                spreadEl.textContent = `Spread: ${data.spread} (${data.spread_pips} pips)`;
            }

            const maxAskVol = Math.max(...data.asks.map(a => a.size), 1);
            const maxBidVol = Math.max(...data.bids.map(b => b.size), 1);
            const maxVol = Math.max(maxAskVol, maxBidVol);

            let html = '';

            // Asks (Reverse so highest ask is at top, lowest ask near mid)
            const reversedAsks = [...data.asks].reverse();
            reversedAsks.forEach(ask => {
                const barWidth = Math.min(100, Math.round((ask.size / maxVol) * 100));
                html += `
                    <tr class="dom-row dom-ask-row" onclick="window.KronosDOM.executeTierOrder('SELL', ${ask.price})">
                        <td style="color: var(--text-muted); font-size: 10px;">${ask.cum_size}</td>
                        <td style="position: relative; text-align: right; font-weight: 600; color: #f43f5e; padding-right: 6px;">
                            <div style="position: absolute; right: 0; top: 0; bottom: 0; width: ${barWidth}%; background: rgba(244,63,94,0.18); pointer-events: none;"></div>
                            <span style="position: relative; z-index: 1;">${ask.size}</span>
                        </td>
                        <td style="font-weight: 700; color: #f43f5e; font-family: 'JetBrains Mono'; text-align: center; cursor: pointer;" title="Click to Sell Limit">${ask.price}</td>
                        <td></td>
                        <td></td>
                    </tr>
                `;
            });

            // Mid-market price separator with POC tag
            const vp = data.volume_profile || {};
            html += `
                <tr style="background: rgba(255,255,255,0.06); border-top: 1px dashed rgba(255,255,255,0.2); border-bottom: 1px dashed rgba(255,255,255,0.2);">
                    <td colspan="2" style="font-size: 10px; color: #38bdf8; font-weight: 700; padding: 4px;">MID: ${data.mid_price}</td>
                    <td style="text-align: center; font-size: 10px; color: #eab308; font-weight: 700;">POC: ${vp.poc_price || '-'}</td>
                    <td colspan="2" style="font-size: 9px; color: var(--text-muted); text-align: right; padding: 4px;">VAH: ${vp.vah_price || '-'} | VAL: ${vp.val_price || '-'}</td>
                </tr>
            `;

            // Bids
            data.bids.forEach(bid => {
                const barWidth = Math.min(100, Math.round((bid.size / maxVol) * 100));
                html += `
                    <tr class="dom-row dom-bid-row" onclick="window.KronosDOM.executeTierOrder('BUY', ${bid.price})">
                        <td></td>
                        <td></td>
                        <td style="font-weight: 700; color: #10b981; font-family: 'JetBrains Mono'; text-align: center; cursor: pointer;" title="Click to Buy Limit">${bid.price}</td>
                        <td style="position: relative; text-align: left; font-weight: 600; color: #10b981; padding-left: 6px;">
                            <div style="position: absolute; left: 0; top: 0; bottom: 0; width: ${barWidth}%; background: rgba(16,185,129,0.18); pointer-events: none;"></div>
                            <span style="position: relative; z-index: 1;">${bid.size}</span>
                        </td>
                        <td style="color: var(--text-muted); font-size: 10px; text-align: right;">${bid.cum_size}</td>
                    </tr>
                `;
            });

            tbody.innerHTML = html;
        },

        executeTierOrder: function (side, price) {
            const sym = this.currentSymbol || 'BTCUSDT';
            const lots = parseFloat(document.getElementById('order-lots')?.value || 0.1);
            if (typeof simulateOrder === 'function') {
                simulateOrder(side, lots, price);
                if (typeof showTvToast === 'function') {
                    showTvToast('DOM 1-Click Order', `${side} ${lots} lots @ ${price} on ${sym}`, 'success');
                }
            }
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.KronosDOM.init());
    } else {
        window.KronosDOM.init();
    }
})();
