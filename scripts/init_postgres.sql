-- ==============================================================================
-- Neo AI Autonomous Trading Terminal — PostgreSQL 18 Production Schema
-- Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.
-- ==============================================================================

-- 1. Portfolio & Trading Account State
CREATE TABLE IF NOT EXISTS portfolio_accounts (
    account_id VARCHAR(64) PRIMARY KEY,
    balance NUMERIC(16, 4) NOT NULL DEFAULT 10000.0000,
    equity NUMERIC(16, 4) NOT NULL DEFAULT 10000.0000,
    session_start_balance NUMERIC(16, 4) NOT NULL DEFAULT 10000.0000,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed default primary institutional account
INSERT INTO portfolio_accounts (account_id, balance, equity, session_start_balance, updated_at)
VALUES ('PRIMARY', 10000.0000, 10000.0000, 10000.0000, CURRENT_TIMESTAMP)
ON CONFLICT (account_id) DO NOTHING;

-- 2. Open Positions (Live + Paper + Broker Sync)
CREATE TABLE IF NOT EXISTS open_positions (
    position_id VARCHAR(64) PRIMARY KEY,
    symbol VARCHAR(32) NOT NULL,
    side VARCHAR(8) NOT NULL CHECK (side IN ('BUY', 'SELL')),
    lots NUMERIC(12, 4) NOT NULL,
    entry_price NUMERIC(16, 6) NOT NULL,
    current_price NUMERIC(16, 6) NOT NULL,
    tp NUMERIC(16, 6) NOT NULL DEFAULT 0.0,
    sl NUMERIC(16, 6) NOT NULL DEFAULT 0.0,
    open_time TIMESTAMPTZ NOT NULL,
    is_ai_trade BOOLEAN NOT NULL DEFAULT FALSE,
    confidence NUMERIC(6, 2) NOT NULL DEFAULT 0.0,
    rr NUMERIC(6, 2) NOT NULL DEFAULT 0.0,
    signal_id VARCHAR(64) DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_open_positions_symbol ON open_positions(symbol);
CREATE INDEX IF NOT EXISTS idx_open_positions_ai ON open_positions(is_ai_trade);

-- 3. Trade History & Realized Audit Log
CREATE TABLE IF NOT EXISTS trade_history (
    trade_id VARCHAR(64) PRIMARY KEY,
    symbol VARCHAR(32) NOT NULL,
    side VARCHAR(8) NOT NULL CHECK (side IN ('BUY', 'SELL')),
    lots NUMERIC(12, 4) NOT NULL,
    entry_price NUMERIC(16, 6) NOT NULL,
    close_price NUMERIC(16, 6) NOT NULL,
    open_time TIMESTAMPTZ NOT NULL,
    close_time TIMESTAMPTZ NOT NULL,
    pips NUMERIC(12, 4) NOT NULL DEFAULT 0.0,
    realized_pnl_usd NUMERIC(16, 4) NOT NULL DEFAULT 0.0,
    exit_reason VARCHAR(64) NOT NULL DEFAULT 'MANUAL',
    is_ai_trade BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_trade_history_symbol ON trade_history(symbol);
CREATE INDEX IF NOT EXISTS idx_trade_history_close_time ON trade_history(close_time DESC);

-- 4. Algorithmic Execution Orders (TWAP / VWAP / Iceberg / Grid)
CREATE TABLE IF NOT EXISTS algo_orders (
    order_id VARCHAR(64) PRIMARY KEY,
    algo_type VARCHAR(32) NOT NULL,
    symbol VARCHAR(32) NOT NULL,
    side VARCHAR(8) NOT NULL CHECK (side IN ('BUY', 'SELL')),
    total_lots NUMERIC(12, 4) NOT NULL,
    filled_lots NUMERIC(12, 4) NOT NULL DEFAULT 0.0,
    avg_price NUMERIC(16, 6) NOT NULL DEFAULT 0.0,
    total_slices INT NOT NULL DEFAULT 1,
    filled_slices INT NOT NULL DEFAULT 0,
    duration_minutes INT NOT NULL DEFAULT 5,
    slice_interval_sec NUMERIC(8, 2) NOT NULL DEFAULT 5.0,
    progress_pct NUMERIC(6, 2) NOT NULL DEFAULT 0.0,
    status VARCHAR(32) NOT NULL DEFAULT 'RUNNING',
    created_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    last_slice_ts NUMERIC(16, 4) NOT NULL DEFAULT 0.0
);

CREATE INDEX IF NOT EXISTS idx_algo_orders_status ON algo_orders(status);

-- 5. PyTorch CPU / GPU Fine-Tuning Jobs Ledger
CREATE TABLE IF NOT EXISTS finetune_jobs (
    job_id VARCHAR(64) PRIMARY KEY,
    dataset VARCHAR(256) NOT NULL,
    base_model VARCHAR(128) NOT NULL,
    epochs INT NOT NULL,
    current_epoch INT NOT NULL DEFAULT 0,
    lookback_window INT NOT NULL,
    predict_window INT NOT NULL,
    train_loss NUMERIC(10, 6) DEFAULT NULL,
    val_loss NUMERIC(10, 6) DEFAULT NULL,
    checkpoint_path TEXT DEFAULT '',
    status VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
    message TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- 6. Quant Hub Global Alpha Scanner Signals
CREATE TABLE IF NOT EXISTS alpha_signals (
    signal_id VARCHAR(64) PRIMARY KEY,
    symbol VARCHAR(32) NOT NULL,
    timeframe VARCHAR(16) NOT NULL,
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('BUY', 'SELL')),
    confidence NUMERIC(6, 2) NOT NULL,
    expected_return_pct NUMERIC(8, 4) NOT NULL,
    prob_up NUMERIC(6, 4) NOT NULL,
    entry_price NUMERIC(16, 6) NOT NULL,
    stop_loss NUMERIC(16, 6) NOT NULL,
    take_profit NUMERIC(16, 6) NOT NULL,
    rr_ratio NUMERIC(8, 2) NOT NULL,
    kelly_lots NUMERIC(10, 4) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_alpha_signals_created ON alpha_signals(created_at DESC);
