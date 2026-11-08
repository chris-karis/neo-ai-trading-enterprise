/**
 * Neo AI Trading Terminal — Institutional Quant Hub
 * Unified UI Drawer for:
 *  1. Global Multi-Asset Alpha Scanner + 1-Click Execution
 *  2. Walk-Forward Strategy Backtester (Fast & Neural KronosPredictor modes)
 *  3. Leak-Free PyTorch CPU Fine-Tuning Job Manager
 *  4. Live Broker Routing (Deriv WS / Binance HMAC), Telegram/Discord Mobile Alerts & PostgreSQL 18 Sync
 */

(function () {
    window.KronosQuantHub = {
        activeTab: 'alpha',
        pollTimer: null,

        init: function () {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this._mount());
            } else {
                this._mount();
            }
        },

        _mount: function () {
            this._injectTopbarButton();
            this._injectModal();
            try {
                const qhParam = new URLSearchParams(window.location.search).get('quanthub');
                if (qhParam && ['alpha', 'backtest', 'finetune', 'broker_db'].includes(qhParam)) {
                    setTimeout(() => this.openModal(qhParam), 350);
                }
            } catch (e) {}
            console.log('[NeoQuantHub] Quant Hub (Alpha Scanner, Backtester, Fine-Tune Lab, Broker & DB) mounted');
        },

        _injectTopbarButton: function () {
            if (document.getElementById('topbar-quanthub-btn')) return;
            const rightBar = document.querySelector('.tv-topbar-right');
            if (!rightBar) return;

            const btn = document.createElement('button');
            btn.id = 'topbar-quanthub-btn';
            btn.className = 'tv-toolbar-btn';
            btn.title = 'Open Neo Quant Hub (Alpha Scanner, Backtester, CPU Fine-Tune, Live Broker & PostgreSQL 18)';
            btn.style.cssText = 'background: linear-gradient(135deg, rgba(0,245,160,0.16), rgba(56,189,248,0.16)); border: 1px solid #00F5A0; color: #00F5A0; font-weight: 700; gap: 6px; padding: 0 10px; height: 28px; border-radius: 5px; cursor: pointer;';
            btn.innerHTML = '<span>⚡</span><span>Quant Hub</span>';
            btn.onclick = () => this.openModal('alpha');

            const scBtn = document.createElement('a');
            scBtn.id = 'topbar-showcase-btn';
            scBtn.href = '/showcase';
            scBtn.target = '_blank';
            scBtn.className = 'tv-toolbar-btn';
            scBtn.title = 'Open Neo Product Showcase Website & 60-Page Manual';
            scBtn.style.cssText = 'background: rgba(255,79,0,0.14); border: 1px solid #FF4F00; color: #FF4F00; font-weight: 700; gap: 5px; padding: 0 10px; height: 28px; border-radius: 5px; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center;';
            scBtn.innerHTML = '<span>📘</span><span>Showcase & Manual</span>';

            const aiWrapper = document.getElementById('ai-dropdown-wrapper');
            if (aiWrapper && aiWrapper.parentNode === rightBar) {
                rightBar.insertBefore(btn, aiWrapper);
                rightBar.insertBefore(scBtn, aiWrapper);
            } else {
                rightBar.appendChild(btn);
                rightBar.appendChild(scBtn);
            }
        },

        _injectModal: function () {
            if (document.getElementById('quant-hub-modal')) return;
            const overlay = document.createElement('div');
            overlay.id = 'quant-hub-modal';
            overlay.className = 'modal-overlay';
            overlay.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,0.82); backdrop-filter:blur(6px); z-index:9999; align-items:center; justify-content:center; padding:20px;';

            overlay.innerHTML = `
                <div style="background:#080B10; border:1px solid #1E293B; border-radius:10px; width:min(1180px, 96vw); max-height:90vh; display:flex; flex-direction:column; color:#F8FAFC; font-family:var(--font-sans, Inter, sans-serif); box-shadow:0 24px 60px rgba(0,0,0,0.95);">
                    <!-- Header -->
                    <div style="display:flex; align-items:center; justify-content:space-between; padding:14px 20px; border-bottom:1px solid #1E293B; background:#05070A; border-radius:10px 10px 0 0;">
                        <div style="display:flex; align-items:center; gap:10px;">
                            <span style="font-size:1.2rem;">⚡</span>
                            <div>
                                <div style="font-weight:800; font-size:0.98rem; letter-spacing:0.02em; color:#FFFFFF;">NEO INSTITUTIONAL QUANT HUB <span style="background:rgba(255,79,0,0.2); border:1px solid #FF4F00; color:#FF4F00; font-size:0.65rem; padding:2px 6px; border-radius:4px; margin-left:6px;">🔒 DEVELOPER LOCKED • CLOSED-SOURCE LICENSE</span></div>
                                <div style="font-size:0.72rem; color:#94A3B8;">Global Alpha Scanner • Walk-Forward Backtester • Leak-Free CPU Fine-Tuning • Live Broker, Mobile Alerts & PostgreSQL 18</div>
                            </div>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px;">
                            <a href="/showcase#terms" target="_blank" style="background:#111827; border:1px solid #FF4F00; color:#FF4F00; padding:5px 10px; border-radius:6px; font-size:0.73rem; font-weight:700; text-decoration:none;">⚖️ Terms & License</a>
                            <a href="/showcase" target="_blank" style="background:#111827; border:1px solid #38BDF8; color:#38BDF8; padding:5px 10px; border-radius:6px; font-size:0.73rem; font-weight:700; text-decoration:none;">🌐 Showcase Website</a>
                            <a href="/docs/Neo_AI_Trading_Terminal_Complete_Manual.pdf" target="_blank" style="background:#111827; border:1px solid #00F5A0; color:#00F5A0; padding:5px 10px; border-radius:6px; font-size:0.73rem; font-weight:700; text-decoration:none;">📘 60-Page PDF Manual</a>
                            <button onclick="window.KronosQuantHub.closeModal()" style="background:#1E293B; border:1px solid #334155; color:#FFF; width:30px; height:30px; border-radius:6px; cursor:pointer; font-weight:700;">✕</button>
                        </div>
                    </div>

                    <!-- Navigation Tabs -->
                    <div style="display:flex; gap:8px; padding:10px 20px; background:#0A0E14; border-bottom:1px solid #1E293B;">
                        <button id="qh-tab-btn-alpha" onclick="window.KronosQuantHub.switchTab('alpha')" style="padding:7px 14px; border-radius:6px; border:1px solid #00F5A0; background:rgba(0,245,160,0.14); color:#00F5A0; font-weight:700; font-size:0.78rem; cursor:pointer;">🎯 1. Global Alpha Scanner</button>
                        <button id="qh-tab-btn-backtest" onclick="window.KronosQuantHub.switchTab('backtest')" style="padding:7px 14px; border-radius:6px; border:1px solid #334155; background:#111827; color:#E2E8F0; font-weight:600; font-size:0.78rem; cursor:pointer;">📈 2. Walk-Forward Backtester</button>
                        <button id="qh-tab-btn-finetune" onclick="window.KronosQuantHub.switchTab('finetune')" style="padding:7px 14px; border-radius:6px; border:1px solid #334155; background:#111827; color:#E2E8F0; font-weight:600; font-size:0.78rem; cursor:pointer;">🧠 3. CPU Fine-Tuning Lab</button>
                        <button id="qh-tab-btn-broker_db" onclick="window.KronosQuantHub.switchTab('broker_db')" style="padding:7px 14px; border-radius:6px; border:1px solid #334155; background:#111827; color:#E2E8F0; font-weight:600; font-size:0.78rem; cursor:pointer;">🏦 4. Live Broker, Alerts & PostgreSQL 18</button>
                    </div>

                    <!-- Body Content -->
                    <div style="padding:18px 20px; overflow-y:auto; flex:1;">
                        <!-- TAB 1: GLOBAL ALPHA SCANNER -->
                        <div id="qh-panel-alpha" style="display:block;">
                            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; gap:12px; flex-wrap:wrap;">
                                <div style="display:flex; align-items:center; gap:10px;">
                                    <label style="font-size:0.76rem; color:#94A3B8;">Timeframe:</label>
                                    <select id="qh-alpha-tf" style="background:#0F172A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; font-size:0.78rem;">
                                        <option value="5m">5m (Scalp)</option>
                                        <option value="15m" selected>15m (Intraday)</option>
                                        <option value="1h">1h (Swing)</option>
                                        <option value="4h">4h (Macro)</option>
                                    </select>
                                    <label style="font-size:0.76rem; color:#94A3B8;">Account Capital ($):</label>
                                    <input id="qh-alpha-cap" type="number" value="10000" style="background:#0F172A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; width:110px; font-size:0.78rem;">
                                    <button onclick="window.KronosQuantHub.runAlphaScanner()" style="background:#00F5A0; color:#000; border:none; padding:7px 14px; border-radius:5px; font-weight:800; font-size:0.78rem; cursor:pointer;">⚡ Scan 12 Global Assets Now</button>
                                </div>
                                <div id="qh-alpha-status" style="font-size:0.75rem; color:#38BDF8; font-family:var(--font-mono, monospace);">Ready</div>
                            </div>
                            <div style="overflow-x:auto; border:1px solid #1E293B; border-radius:8px;">
                                <table style="width:100%; border-collapse:collapse; font-size:0.76rem; text-align:left;">
                                    <thead>
                                        <tr style="background:#0F172A; color:#94A3B8; border-bottom:1px solid #1E293B;">
                                            <th style="padding:9px 10px;">Symbol</th>
                                            <th style="padding:9px 10px;">Asset Class</th>
                                            <th style="padding:9px 10px;">Direction</th>
                                            <th style="padding:9px 10px;">Confidence</th>
                                            <th style="padding:9px 10px;">P(Up)</th>
                                            <th style="padding:9px 10px;">Entry</th>
                                            <th style="padding:9px 10px;">Stop Loss</th>
                                            <th style="padding:9px 10px;">Take Profit</th>
                                            <th style="padding:9px 10px;">Half-Kelly</th>
                                            <th style="padding:9px 10px;">Recommended Lots</th>
                                            <th style="padding:9px 10px;">Alpha Score</th>
                                            <th style="padding:9px 10px;">1-Click Trade</th>
                                        </tr>
                                    </thead>
                                    <tbody id="qh-alpha-tbody">
                                        <tr><td colspan="12" style="padding:18px; text-align:center; color:#64748B;">Loading multi-asset opportunities...</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <!-- TAB 2: WALK-FORWARD BACKTESTER -->
                        <div id="qh-panel-backtest" style="display:none;">
                            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px; background:#0F172A; padding:12px; border-radius:8px; border:1px solid #1E293B;">
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">SYMBOL</div>
                                    <input id="qh-bt-symbol" type="text" value="BTCUSDT" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; width:100px; font-size:0.78rem; font-weight:700;">
                                </div>
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">INTERVAL</div>
                                    <select id="qh-bt-interval" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; font-size:0.78rem;">
                                        <option value="5m" selected>5m</option>
                                        <option value="15m">15m</option>
                                        <option value="1h">1h</option>
                                    </select>
                                </div>
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">ENGINE MODE</div>
                                    <select id="qh-bt-mode" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; font-size:0.78rem;">
                                        <option value="fast" selected>Fast Quant Composite</option>
                                        <option value="neural">Neural KronosPredictor (CPU KV-Cache)</option>
                                    </select>
                                </div>
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">HORIZON (BARS)</div>
                                    <input id="qh-bt-horizon" type="number" value="6" min="1" max="24" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; width:70px; font-size:0.78rem;">
                                </div>
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">FEES (BPS)</div>
                                    <input id="qh-bt-fee" type="number" value="4" min="0" max="50" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; width:70px; font-size:0.78rem;">
                                </div>
                                <button onclick="window.KronosQuantHub.runBacktest()" style="background:#38BDF8; color:#000; border:none; padding:9px 16px; border-radius:6px; font-weight:800; font-size:0.78rem; cursor:pointer; margin-top:12px;">▶ Run Walk-Forward Backtest</button>
                                <span id="qh-bt-status" style="font-size:0.75rem; color:#00F5A0; margin-top:12px;"></span>
                            </div>

                            <div id="qh-bt-kpis" style="display:grid; grid-template-columns:repeat(7, 1fr); gap:8px; margin-bottom:14px;"></div>
                            <div id="qh-bt-chart" style="width:100%; height:300px; background:#05070A; border:1px solid #1E293B; border-radius:8px;"></div>
                        </div>

                        <!-- TAB 3: CPU FINE-TUNING LAB -->
                        <div id="qh-panel-finetune" style="display:none;">
                            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px; background:#0F172A; padding:12px; border-radius:8px; border:1px solid #1E293B;">
                                <div style="flex:1; min-width:240px;">
                                    <div style="font-size:0.68rem; color:#94A3B8;">CSV DATASET PATH (LEAK-FREE LOOKBACK NORMALIZATION)</div>
                                    <input id="qh-ft-dataset" type="text" value="finetune_csv/data/HK_ali_09988_kline_5min_all.csv" style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; font-size:0.76rem;">
                                </div>
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">EPOCHS</div>
                                    <input id="qh-ft-epochs" type="number" value="2" min="1" max="20" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; width:70px; font-size:0.78rem;">
                                </div>
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">LOOKBACK</div>
                                    <input id="qh-ft-lookback" type="number" value="64" min="32" max="512" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; width:80px; font-size:0.78rem;">
                                </div>
                                <div>
                                    <div style="font-size:0.68rem; color:#94A3B8;">PREDICT WIN</div>
                                    <input id="qh-ft-predwin" type="number" value="16" min="4" max="128" style="background:#05070A; color:#FFF; border:1px solid #334155; padding:6px 10px; border-radius:5px; width:80px; font-size:0.78rem;">
                                </div>
                                <button onclick="window.KronosQuantHub.launchFinetuneJob()" style="background:#00F5A0; color:#000; border:none; padding:9px 16px; border-radius:6px; font-weight:800; font-size:0.78rem; cursor:pointer; margin-top:12px;">🚀 Launch CPU Fine-Tune Job</button>
                                <button onclick="window.KronosQuantHub.loadFinetuneJobs()" style="background:#1E293B; color:#FFF; border:1px solid #334155; padding:9px 12px; border-radius:6px; font-weight:600; font-size:0.76rem; cursor:pointer; margin-top:12px;">↻ Refresh</button>
                            </div>
                            <div style="overflow-x:auto; border:1px solid #1E293B; border-radius:8px;">
                                <table style="width:100%; border-collapse:collapse; font-size:0.75rem; text-align:left;">
                                    <thead>
                                        <tr style="background:#0F172A; color:#94A3B8; border-bottom:1px solid #1E293B;">
                                            <th style="padding:8px 10px;">Job ID</th>
                                            <th style="padding:8px 10px;">Status</th>
                                            <th style="padding:8px 10px;">Epoch</th>
                                            <th style="padding:8px 10px;">Train Loss</th>
                                            <th style="padding:8px 10px;">Val Loss</th>
                                            <th style="padding:8px 10px;">Progress & Checkpoint Path</th>
                                        </tr>
                                    </thead>
                                    <tbody id="qh-ft-tbody"></tbody>
                                </table>
                            </div>
                        </div>

                        <!-- TAB 4: LIVE BROKER, MOBILE ALERTS & POSTGRESQL 18 -->
                        <div id="qh-panel-broker_db" style="display:none;">
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                                <!-- Left Column: PostgreSQL 18 + SQLite WAL Database -->
                                <div style="background:#0F172A; border:1px solid #1E293B; border-radius:8px; padding:14px;">
                                    <div style="font-weight:800; font-size:0.84rem; color:#38BDF8; margin-bottom:8px;">🗄️ DUAL-ENGINE DATABASE (POSTGRESQL 18 + SQLITE WAL)</div>
                                    <div id="qh-db-summary" style="font-size:0.75rem; color:#CBD5E1; line-height:1.6; margin-bottom:12px;">Loading database status...</div>
                                    <div style="border-top:1px solid #1E293B; padding-top:10px; margin-top:8px;">
                                        <div style="font-size:0.72rem; color:#94A3B8; margin-bottom:6px;">Hot-Connect Local PostgreSQL 18 (127.0.0.1:5432 / user: postgres):</div>
                                        <div style="display:flex; gap:8px;">
                                            <input id="qh-pg-password" type="password" placeholder="Enter local postgres password..." style="flex:1; background:#05070A; color:#FFF; border:1px solid #334155; padding:7px 10px; border-radius:5px; font-size:0.76rem;">
                                            <button onclick="window.KronosQuantHub.connectPostgres()" style="background:#38BDF8; color:#000; border:none; padding:7px 14px; border-radius:5px; font-weight:800; font-size:0.76rem; cursor:pointer;">Link PostgreSQL 18</button>
                                        </div>
                                        <div id="qh-pg-msg" style="font-size:0.72rem; color:#00F5A0; margin-top:6px;"></div>
                                    </div>
                                </div>

                                <!-- Right Column: Live Broker Routing & Telegram / Discord Alerts -->
                                <div style="background:#0F172A; border:1px solid #1E293B; border-radius:8px; padding:14px;">
                                    <div style="font-weight:800; font-size:0.84rem; color:#00F5A0; margin-bottom:8px;">🏦 LIVE BROKER EXECUTION & MOBILE TRADE ALERTS</div>
                                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.73rem;">
                                        <div>
                                            <label style="color:#94A3B8;">Execution Mode</label>
                                            <select id="qh-brk-mode" style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px; border-radius:5px; margin-top:3px;">
                                                <option value="paper">Paper Broker + DB Ledger</option>
                                                <option value="deriv_live">Deriv WebSocket (Live/Demo Token)</option>
                                                <option value="binance_testnet">Binance Spot Testnet</option>
                                                <option value="binance_live">Binance Spot Live</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style="color:#94A3B8;">Deriv API Token (R_100 / Synthetics)</label>
                                            <input id="qh-brk-deriv" type="password" placeholder="Deriv API Token..." style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px; border-radius:5px; margin-top:3px;">
                                        </div>
                                        <div>
                                            <label style="color:#94A3B8;">Binance API Key</label>
                                            <input id="qh-brk-bkey" type="password" placeholder="Binance API Key..." style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px; border-radius:5px; margin-top:3px;">
                                        </div>
                                        <div>
                                            <label style="color:#94A3B8;">Binance API Secret</label>
                                            <input id="qh-brk-bsec" type="password" placeholder="Binance Secret..." style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px; border-radius:5px; margin-top:3px;">
                                        </div>
                                        <div>
                                            <label style="color:#94A3B8;">Telegram Bot Token</label>
                                            <input id="qh-brk-tgtoken" type="password" placeholder="123456:ABC-DEF..." style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px; border-radius:5px; margin-top:3px;">
                                        </div>
                                        <div>
                                            <label style="color:#94A3B8;">Telegram Chat ID</label>
                                            <input id="qh-brk-tgchat" type="text" placeholder="e.g. 987654321" style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px; border-radius:5px; margin-top:3px;">
                                        </div>
                                        <div style="grid-column:span 2;">
                                            <label style="color:#94A3B8;">Discord Webhook URL</label>
                                            <input id="qh-brk-discord" type="text" placeholder="https://discord.com/api/webhooks/..." style="width:100%; background:#05070A; color:#FFF; border:1px solid #334155; padding:6px; border-radius:5px; margin-top:3px;">
                                        </div>
                                    </div>
                                    <div style="display:flex; gap:8px; margin-top:10px;">
                                        <button onclick="window.KronosQuantHub.saveBrokerConfig()" style="background:#00F5A0; color:#000; border:none; padding:7px 14px; border-radius:5px; font-weight:800; font-size:0.75rem; cursor:pointer;">💾 Save Broker & Alert Settings</button>
                                        <button onclick="window.KronosQuantHub.sendTestAlert()" style="background:#1E293B; color:#38BDF8; border:1px solid #38BDF8; padding:7px 12px; border-radius:5px; font-weight:700; font-size:0.75rem; cursor:pointer;">📲 Send Test Mobile Alert</button>
                                    </div>
                                    <div id="qh-brk-msg" style="font-size:0.72rem; color:#00F5A0; margin-top:6px;"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
        },

        openModal: function (tabName) {
            this._mount();
            const modal = document.getElementById('quant-hub-modal');
            if (modal) {
                modal.style.display = 'flex';
                this.switchTab(tabName || this.activeTab || 'alpha');
            }
        },

        closeModal: function () {
            const modal = document.getElementById('quant-hub-modal');
            if (modal) modal.style.display = 'none';
            if (this.pollTimer) {
                clearInterval(this.pollTimer);
                this.pollTimer = null;
            }
        },

        switchTab: function (tabName) {
            this.activeTab = tabName;
            ['alpha', 'backtest', 'finetune', 'broker_db'].forEach(t => {
                const panel = document.getElementById(`qh-panel-${t}`);
                const btn = document.getElementById(`qh-tab-btn-${t}`);
                if (panel) panel.style.display = (t === tabName) ? 'block' : 'none';
                if (btn) {
                    if (t === tabName) {
                        btn.style.border = '1px solid #00F5A0';
                        btn.style.background = 'rgba(0,245,160,0.14)';
                        btn.style.color = '#00F5A0';
                    } else {
                        btn.style.border = '1px solid #334155';
                        btn.style.background = '#111827';
                        btn.style.color = '#E2E8F0';
                    }
                }
            });

            if (tabName === 'alpha') this.runAlphaScanner();
            if (tabName === 'backtest') this.runBacktest();
            if (tabName === 'finetune') this.loadFinetuneJobs();
            if (tabName === 'broker_db') this.loadBrokerAndDbStatus();
        },

        runAlphaScanner: async function () {
            const tf = document.getElementById('qh-alpha-tf')?.value || '15m';
            const cap = parseFloat(document.getElementById('qh-alpha-cap')?.value || 10000);
            const statusEl = document.getElementById('qh-alpha-status');
            const tbody = document.getElementById('qh-alpha-tbody');
            if (statusEl) statusEl.textContent = 'Scanning 12 global markets...';

            try {
                const resp = await axios.get(`/api/institutional/alpha-scanner?timeframe=${encodeURIComponent(tf)}&capital=${cap}`);
                const data = resp.data;
                if (!data || !data.opportunities) return;
                if (statusEl) statusEl.textContent = `Scanned ${data.scanned_count} assets | Top Pick: ${data.top_pick?.symbol || 'N/A'} (${data.top_pick?.direction || ''})`;

                tbody.innerHTML = data.opportunities.map(item => {
                    const isBull = item.direction === 'BULLISH';
                    const badgeColor = isBull ? '#00F5A0' : '#FF3366';
                    return `
                        <tr style="border-bottom:1px solid #1E293B;">
                            <td style="padding:8px 10px; font-weight:800; color:#FFF;">${item.symbol}</td>
                            <td style="padding:8px 10px; color:#94A3B8;">${item.category}</td>
                            <td style="padding:8px 10px;"><span style="color:${badgeColor}; font-weight:800;">${item.direction} (${item.side})</span></td>
                            <td style="padding:8px 10px; font-family:monospace; color:#38BDF8; font-weight:700;">${item.confidence}%</td>
                            <td style="padding:8px 10px; font-family:monospace;">${(item.prob_up * 100).toFixed(1)}%</td>
                            <td style="padding:8px 10px; font-family:monospace;">${item.entry_price}</td>
                            <td style="padding:8px 10px; font-family:monospace; color:#FF3366;">${item.stop_loss}</td>
                            <td style="padding:8px 10px; font-family:monospace; color:#00F5A0;">${item.take_profit}</td>
                            <td style="padding:8px 10px; font-family:monospace;">${item.half_kelly_pct}%</td>
                            <td style="padding:8px 10px; font-family:monospace; font-weight:700;">${item.kelly_lots}</td>
                            <td style="padding:8px 10px; font-family:monospace; color:#FBBF24; font-weight:800;">${item.alpha_score}</td>
                            <td style="padding:8px 10px;">
                                <button onclick='window.KronosQuantHub.executeAlphaSetup(${JSON.stringify(item)})' style="background:${badgeColor}; color:#000; border:none; padding:5px 10px; border-radius:4px; font-weight:800; font-size:0.72rem; cursor:pointer;">⚡ Execute ${item.side}</button>
                            </td>
                        </tr>
                    `;
                }).join('');
            } catch (err) {
                if (statusEl) statusEl.textContent = 'Scan error: ' + err.message;
            }
        },

        executeAlphaSetup: async function (item) {
            const statusEl = document.getElementById('qh-alpha-status');
            if (statusEl) statusEl.textContent = `Executing ${item.side} ${item.symbol} (${item.kelly_lots} lots)...`;
            try {
                const resp = await axios.post('/api/institutional/execute-signal', {
                    symbol: item.symbol,
                    side: item.side,
                    lots: item.kelly_lots,
                    entry_price: item.entry_price,
                    stop_loss: item.stop_loss,
                    take_profit: item.take_profit,
                    confidence: item.confidence
                });
                if (resp.data && resp.data.success) {
                    const brkStatus = resp.data.execution?.broker_result?.status || 'FILLED_PAPER';
                    if (statusEl) statusEl.textContent = `✅ Executed ${item.side} ${item.symbol} (${item.kelly_lots} lots) @ ${item.entry_price} | ${brkStatus}`;
                    if (typeof loadPersistedTradingState === 'function') {
                        loadPersistedTradingState();
                    }
                }
            } catch (err) {
                if (statusEl) statusEl.textContent = `Execution failed: ${err.message}`;
            }
        },

        runBacktest: async function () {
            const sym = document.getElementById('qh-bt-symbol')?.value || 'BTCUSDT';
            const interval = document.getElementById('qh-bt-interval')?.value || '5m';
            const mode = document.getElementById('qh-bt-mode')?.value || 'fast';
            const horizon = parseInt(document.getElementById('qh-bt-horizon')?.value || 6, 10);
            const fee = parseFloat(document.getElementById('qh-bt-fee')?.value || 4);
            const statusEl = document.getElementById('qh-bt-status');
            if (statusEl) statusEl.textContent = `Running ${mode.toUpperCase()} walk-forward backtest on ${sym}...`;

            try {
                const resp = await axios.post('/api/institutional/backtest/walk-forward', {
                    symbol: sym,
                    interval: interval,
                    mode: mode,
                    horizon: horizon,
                    fee_bps: fee,
                    slippage_bps: 2.0,
                    initial_capital: 10000
                });
                const data = resp.data;
                if (!data || !data.success) return;
                const m = data.metrics;
                if (statusEl) statusEl.textContent = `Completed (${m.num_trades} trades evaluated)`;

                const kpiEl = document.getElementById('qh-bt-kpis');
                if (kpiEl) {
                    const card = (lbl, val, col) => `
                        <div style="background:#0F172A; border:1px solid #1E293B; border-radius:6px; padding:8px 10px;">
                            <div style="font-size:0.64rem; color:#94A3B8;">${lbl}</div>
                            <div style="font-size:0.9rem; font-weight:800; font-family:monospace; color:${col || '#FFF'}; margin-top:2px;">${val}</div>
                        </div>`;
                    kpiEl.innerHTML = [
                        card('TOTAL RETURN', `${m.total_return_pct}%`, m.total_return_pct >= 0 ? '#00F5A0' : '#FF3366'),
                        card('SHARPE RATIO', m.sharpe_ratio, '#38BDF8'),
                        card('SORTINO RATIO', m.sortino_ratio, '#38BDF8'),
                        card('PROFIT FACTOR', m.profit_factor, '#00F5A0'),
                        card('MAX DRAWDOWN', `${m.max_drawdown_pct}%`, '#FF3366'),
                        card('WIN RATE', `${m.win_rate_pct}%`, '#FBBF24'),
                        card('RANK IC (SPEARMAN)', m.rank_ic, '#A78BFA')
                    ].join('');
                }

                if (typeof Plotly !== 'undefined' && document.getElementById('qh-bt-chart')) {
                    const trace = {
                        x: data.equity_curve.timestamps,
                        y: data.equity_curve.equity,
                        type: 'scatter',
                        mode: 'lines',
                        line: { color: '#00F5A0', width: 2 },
                        fill: 'tozeroy',
                        fillcolor: 'rgba(0,245,160,0.08)',
                        name: 'Equity ($)'
                    };
                    Plotly.newPlot('qh-bt-chart', [trace], {
                        paper_bgcolor: '#05070A',
                        plot_bgcolor: '#05070A',
                        margin: { l: 55, r: 20, t: 25, b: 35 },
                        font: { color: '#94A3B8', size: 11 },
                        xaxis: { gridcolor: '#1E293B' },
                        yaxis: { gridcolor: '#1E293B', title: 'Equity ($)' }
                    }, { responsive: true, displayModeBar: false });
                }
            } catch (err) {
                if (statusEl) statusEl.textContent = 'Backtest error: ' + err.message;
            }
        },

        launchFinetuneJob: async function () {
            const ds = document.getElementById('qh-ft-dataset')?.value || 'finetune_csv/data/HK_ali_09988_kline_5min_all.csv';
            const epochs = parseInt(document.getElementById('qh-ft-epochs')?.value || 2, 10);
            const lookback = parseInt(document.getElementById('qh-ft-lookback')?.value || 64, 10);
            const predwin = parseInt(document.getElementById('qh-ft-predwin')?.value || 16, 10);

            try {
                await axios.post('/api/institutional/finetune/jobs', {
                    dataset: ds,
                    epochs: epochs,
                    lookback_window: lookback,
                    predict_window: predwin
                });
                this.loadFinetuneJobs();
            } catch (err) {
                console.error('[KronosQuantHub] Launch fine-tune error:', err);
            }
        },

        loadFinetuneJobs: async function () {
            try {
                const resp = await axios.get('/api/institutional/finetune/jobs');
                const jobs = resp.data?.jobs || [];
                const tbody = document.getElementById('qh-ft-tbody');
                if (!tbody) return;
                if (jobs.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="6" style="padding:14px; text-align:center; color:#64748B;">No fine-tuning jobs yet. Click Launch above to train on CPU.</td></tr>';
                    return;
                }
                tbody.innerHTML = jobs.map(j => {
                    const col = j.status === 'COMPLETED' ? '#00F5A0' : (j.status === 'RUNNING' ? '#38BDF8' : '#FBBF24');
                    return `
                        <tr style="border-bottom:1px solid #1E293B;">
                            <td style="padding:8px 10px; font-family:monospace; font-weight:700;">${j.id}</td>
                            <td style="padding:8px 10px; color:${col}; font-weight:800;">${j.status}</td>
                            <td style="padding:8px 10px; font-family:monospace;">${j.current_epoch || 0}/${j.epochs}</td>
                            <td style="padding:8px 10px; font-family:monospace;">${j.train_loss ?? '--'}</td>
                            <td style="padding:8px 10px; font-family:monospace;">${j.val_loss ?? '--'}</td>
                            <td style="padding:8px 10px; font-family:monospace; font-size:0.71rem; color:#CBD5E1;">${j.message || j.checkpoint_path || ''}</td>
                        </tr>
                    `;
                }).join('');
            } catch (err) {
                console.error('[KronosQuantHub] Load fine-tune jobs error:', err);
            }
        },

        loadBrokerAndDbStatus: async function () {
            try {
                const [dbResp, brkResp] = await Promise.all([
                    axios.get('/api/db/status'),
                    axios.get('/api/institutional/broker-alerts/config')
                ]);
                const db = dbResp.data;
                const brk = brkResp.data;

                const dbEl = document.getElementById('qh-db-summary');
                if (dbEl && db) {
                    const t = db.tables || {};
                    dbEl.innerHTML = `
                        <div>• <strong>Active Engine:</strong> <span style="color:#00F5A0;">${db.engine}</span></div>
                        <div>• <strong>PostgreSQL 18 Host:</strong> <code>${db.postgres_host}</code> (DB: <code>${db.postgres_database}</code> | Connected: <strong>${db.postgres_connected ? 'YES ✅' : 'Standby (Enter Password Below)'}</strong>)</div>
                        <div>• <strong>SQLite WAL Mirror:</strong> <code>${db.sqlite_path}</code></div>
                        <div style="margin-top:6px; display:flex; gap:10px; flex-wrap:wrap; font-family:monospace; font-size:0.73rem;">
                            <span style="background:#05070A; padding:3px 8px; border-radius:4px; border:1px solid #1E293B;">Open Positions: <strong>${t.open_positions ?? 0}</strong></span>
                            <span style="background:#05070A; padding:3px 8px; border-radius:4px; border:1px solid #1E293B;">Trades: <strong>${t.trade_history ?? 0}</strong></span>
                            <span style="background:#05070A; padding:3px 8px; border-radius:4px; border:1px solid #1E293B;">Algo Orders: <strong>${t.algo_orders ?? 0}</strong></span>
                            <span style="background:#05070A; padding:3px 8px; border-radius:4px; border:1px solid #1E293B;">Fine-Tune Jobs: <strong>${t.finetune_jobs ?? 0}</strong></span>
                            <span style="background:#05070A; padding:3px 8px; border-radius:4px; border:1px solid #1E293B;">Alpha Signals: <strong>${t.alpha_signals ?? 0}</strong></span>
                        </div>
                    `;
                }

                if (brk) {
                    const modeEl = document.getElementById('qh-brk-mode');
                    if (modeEl) modeEl.value = brk.execution_mode || 'paper';
                    const tgChatEl = document.getElementById('qh-brk-tgchat');
                    if (tgChatEl && brk.telegram_chat_id) tgChatEl.value = brk.telegram_chat_id;
                }
            } catch (err) {
                console.error('[KronosQuantHub] Status load error:', err);
            }
        },

        connectPostgres: async function () {
            const pwd = document.getElementById('qh-pg-password')?.value || '';
            const msgEl = document.getElementById('qh-pg-msg');
            if (msgEl) msgEl.textContent = 'Connecting to PostgreSQL 18 on 127.0.0.1:5432...';
            try {
                const resp = await axios.post('/api/db/config', { password: pwd });
                const d = resp.data;
                if (msgEl) {
                    msgEl.style.color = d.postgres_connected ? '#00F5A0' : '#FBBF24';
                    msgEl.textContent = d.postgres_connected
                        ? '✅ Connected to PostgreSQL 18 (kronos_trading) & synced all tables!'
                        : `Notice: ${d.postgres_notice || 'SQLite WAL mirror active'}`;
                }
                this.loadBrokerAndDbStatus();
            } catch (err) {
                if (msgEl) msgEl.textContent = 'Connection error: ' + err.message;
            }
        },

        saveBrokerConfig: async function () {
            const payload = {
                execution_mode: document.getElementById('qh-brk-mode')?.value || 'paper',
                deriv_api_token: document.getElementById('qh-brk-deriv')?.value || undefined,
                binance_api_key: document.getElementById('qh-brk-bkey')?.value || undefined,
                binance_api_secret: document.getElementById('qh-brk-bsec')?.value || undefined,
                telegram_bot_token: document.getElementById('qh-brk-tgtoken')?.value || undefined,
                telegram_chat_id: document.getElementById('qh-brk-tgchat')?.value || undefined,
                discord_webhook_url: document.getElementById('qh-brk-discord')?.value || undefined
            };
            const msgEl = document.getElementById('qh-brk-msg');
            try {
                const resp = await axios.post('/api/institutional/broker-alerts/config', payload);
                if (resp.data?.success && msgEl) {
                    msgEl.textContent = `✅ Saved! Active Mode: ${resp.data.execution_mode.toUpperCase()} | Deriv: ${resp.data.deriv_configured ? 'Ready' : 'Paper'} | Telegram: ${resp.data.telegram_configured ? 'Linked' : 'Off'}`;
                }
            } catch (err) {
                if (msgEl) msgEl.textContent = 'Save error: ' + err.message;
            }
        },

        sendTestAlert: async function () {
            const msgEl = document.getElementById('qh-brk-msg');
            if (msgEl) msgEl.textContent = 'Dispatching mobile alert...';
            try {
                const resp = await axios.post('/api/institutional/alerts/test', { symbol: 'BTCUSDT' });
                const d = resp.data?.alert?.delivery || {};
                if (msgEl) {
                    msgEl.textContent = `📲 Alert logged! Telegram: ${d.telegram} | Discord: ${d.discord}`;
                }
            } catch (err) {
                if (msgEl) msgEl.textContent = 'Alert error: ' + err.message;
            }
        }
    };

    window.KronosQuantHub.init();
})();

window.NeoQuantHub = window.KronosQuantHub;
