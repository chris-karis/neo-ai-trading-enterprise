/**
 * Neo AI Trading Terminal - Quantitative Risk Management & Monte Carlo Simulation Lab
 * Fractional Kelly Criterion Calculator & Vectorized Monte Carlo Path Visualizer
 */

(function () {
    window.KronosQuantRisk = {
        lastKellyResult: null,
        lastMcResult: null,

        init: function () {
            console.log('[KronosQuantRisk] Quantitative risk lab initialized');
        },

        openModal: function () {
            const modal = document.getElementById('quant-risk-modal');
            if (modal) {
                modal.style.display = 'flex';
                this.calculateKelly();
                this.runMonteCarlo();
            }
        },

        closeModal: function () {
            const modal = document.getElementById('quant-risk-modal');
            if (modal) modal.style.display = 'none';
        },

        calculateKelly: async function () {
            const sym = typeof activeSymbol !== 'undefined' ? activeSymbol : 'EURUSD';
            const wr = parseFloat(document.getElementById('kelly-winrate')?.value || 58) / 100;
            const payoff = parseFloat(document.getElementById('kelly-payoff')?.value || 1.8);
            const cap = parseFloat(document.getElementById('dock-balance')?.textContent?.replace(/[^0-9.]/g, '') || 10000);
            const fraction = parseFloat(document.getElementById('kelly-fraction')?.value || 0.5);

            try {
                const resp = await axios.post('/api/risk/kelly-calculator', {
                    symbol: sym,
                    win_rate: wr,
                    payoff_ratio: payoff,
                    capital: cap,
                    fraction: fraction
                });

                if (resp.data && resp.data.success) {
                    this.lastKellyResult = resp.data;
                    this.renderKellyResults(resp.data);
                }
            } catch (err) {
                console.error('[KronosQuantRisk] Kelly calculation error:', err);
            }
        },

        renderKellyResults: function (data) {
            const fullEl = document.getElementById('kelly-full-val');
            const recEl = document.getElementById('kelly-rec-val');
            const dollarEl = document.getElementById('kelly-dollar-val');
            const lotsEl = document.getElementById('kelly-lots-val');

            if (fullEl) fullEl.textContent = `${data.full_kelly_pct}%`;
            if (recEl) recEl.textContent = `${data.recommended_kelly_pct}%`;
            if (dollarEl) dollarEl.textContent = `$${data.risk_dollar.toLocaleString()}`;
            if (lotsEl) lotsEl.textContent = `${data.recommended_lots} Lots`;
        },

        applyKellyLotsToDock: function () {
            if (!this.lastKellyResult || !this.lastKellyResult.recommended_lots) return;
            const input = document.getElementById('order-lots') || document.getElementById('bt-order-size');
            if (input) {
                input.value = this.lastKellyResult.recommended_lots;
                if (typeof showTvToast === 'function') {
                    showTvToast('Optimal Size Applied', `Set order lot size to ${this.lastKellyResult.recommended_lots} lots (${this.lastKellyResult.recommended_kelly_pct}% Kelly risk)`, 'success');
                }
                this.closeModal();
            }
        },

        runMonteCarlo: async function () {
            const wr = parseFloat(document.getElementById('mc-winrate')?.value || 58) / 100;
            const payoff = parseFloat(document.getElementById('mc-payoff')?.value || 1.8);
            const riskPct = parseFloat(document.getElementById('mc-risk-pct')?.value || 2.0) / 100;
            const numTrades = parseInt(document.getElementById('mc-num-trades')?.value || 100);
            const cap = parseFloat(document.getElementById('dock-balance')?.textContent?.replace(/[^0-9.]/g, '') || 10000);

            const loader = document.getElementById('mc-chart-loader');
            if (loader) loader.style.display = 'block';

            try {
                const resp = await axios.post('/api/risk/monte-carlo', {
                    starting_equity: cap,
                    win_rate: wr,
                    payoff_ratio: payoff,
                    risk_pct: riskPct,
                    num_trades: numTrades,
                    num_sims: 1000
                });

                if (resp.data && resp.data.success) {
                    this.lastMcResult = resp.data;
                    this.renderMonteCarloStats(resp.data.stats);
                    this.renderMonteCarloCanvas(resp.data);
                }
            } catch (err) {
                console.error('[KronosQuantRisk] Monte Carlo error:', err);
            } finally {
                if (loader) loader.style.display = 'none';
            }
        },

        renderMonteCarloStats: function (stats) {
            const medEl = document.getElementById('mc-stat-median');
            const var95El = document.getElementById('mc-stat-var95');
            const var99El = document.getElementById('mc-stat-var99');
            const cvarEl = document.getElementById('mc-stat-cvar95');
            const ddEl = document.getElementById('mc-stat-dd');
            const ruinEl = document.getElementById('mc-stat-ruin');

            if (medEl) medEl.textContent = `$${stats.median_terminal_equity.toLocaleString()}`;
            if (var95El) var95El.textContent = `${stats.var_95_pct >= 0 ? '+' : ''}${stats.var_95_pct}%`;
            if (var99El) var99El.textContent = `${stats.var_99_pct >= 0 ? '+' : ''}${stats.var_99_pct}%`;
            if (cvarEl) cvarEl.textContent = `${stats.cvar_95_pct >= 0 ? '+' : ''}${stats.cvar_95_pct}%`;
            if (ddEl) ddEl.textContent = `${stats.median_max_dd_pct}% (Max: ${stats.worst_max_dd_pct}%)`;
            if (ruinEl) {
                ruinEl.textContent = `${stats.prob_ruin_pct}%`;
                ruinEl.style.color = stats.prob_ruin_pct > 5 ? '#f43f5e' : '#10b981';
            }
        },

        renderMonteCarloCanvas: function (data) {
            const canvas = document.getElementById('mc-cone-canvas');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const w = canvas.width = canvas.parentElement.clientWidth || 600;
            const h = canvas.height = 220;

            ctx.clearRect(0, 0, w, h);

            const p5 = data.percentiles.p5;
            const p25 = data.percentiles.p25;
            const p50 = data.percentiles.p50;
            const p75 = data.percentiles.p75;
            const p95 = data.percentiles.p95;
            const steps = data.steps;
            const n = steps.length;

            const allVals = [...p5, ...p95];
            const minVal = Math.min(...allVals) * 0.95;
            const maxVal = Math.max(...allVals) * 1.05;

            const getX = (i) => (i / (n - 1)) * (w - 60) + 40;
            const getY = (val) => h - 25 - ((val - minVal) / (maxVal - minVal || 1)) * (h - 50);

            // Grid lines
            ctx.strokeStyle = 'rgba(255,255,255,0.06)';
            ctx.lineWidth = 1;
            for (let i = 1; i <= 3; i++) {
                const y = getY(minVal + (maxVal - minVal) * (i / 4));
                ctx.beginPath();
                ctx.moveTo(40, y);
                ctx.lineTo(w - 10, y);
                ctx.stroke();
            }

            // Draw 90% Confidence Band (p5 to p95)
            ctx.beginPath();
            ctx.moveTo(getX(0), getY(p95[0]));
            for (let i = 1; i < n; i++) ctx.lineTo(getX(i), getY(p95[i]));
            for (let i = n - 1; i >= 0; i--) ctx.lineTo(getX(i), getY(p5[i]));
            ctx.closePath();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
            ctx.fill();

            // Draw 50% Interquartile Band (p25 to p75)
            ctx.beginPath();
            ctx.moveTo(getX(0), getY(p75[0]));
            for (let i = 1; i < n; i++) ctx.lineTo(getX(i), getY(p75[i]));
            for (let i = n - 1; i >= 0; i--) ctx.lineTo(getX(i), getY(p25[i]));
            ctx.closePath();
            ctx.fillStyle = 'rgba(0, 245, 160, 0.12)';
            ctx.fill();

            // Draw Sample Trajectories
            if (data.sample_paths) {
                ctx.lineWidth = 0.8;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                data.sample_paths.forEach(path => {
                    ctx.beginPath();
                    ctx.moveTo(getX(0), getY(path[0]));
                    for (let i = 1; i < Math.min(n, path.length); i++) ctx.lineTo(getX(i), getY(path[i]));
                    ctx.stroke();
                });
            }

            // Draw Median Curve (p50)
            ctx.beginPath();
            ctx.moveTo(getX(0), getY(p50[0]));
            for (let i = 1; i < n; i++) ctx.lineTo(getX(i), getY(p50[i]));
            ctx.strokeStyle = '#00F5A0';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Labels
            ctx.fillStyle = 'var(--text-muted)';
            ctx.font = '10px JetBrains Mono';
            ctx.fillText(`$${Math.round(maxVal).toLocaleString()}`, 2, 20);
            ctx.fillText(`$${Math.round(minVal).toLocaleString()}`, 2, h - 10);
            ctx.fillText(`Median: $${Math.round(p50[n - 1]).toLocaleString()}`, w - 120, getY(p50[n - 1]) - 6);
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.KronosQuantRisk.init());
    } else {
        window.KronosQuantRisk.init();
    }
})();
