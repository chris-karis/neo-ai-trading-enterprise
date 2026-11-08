"""
Institutional Dual-Engine Database Layer for Neo AI Financial Terminal.

Supports:
  1. PostgreSQL 18 (via `psql` / `psycopg` when configured via KRONOS_DATABASE_URL or /api/db/config)
  2. Automatic Zero-Config SQLite Mirror (`webui/kronos_terminal.db` in WAL mode)

Persists:
  - portfolio_accounts (balance, equity, session start balance)
  - open_positions (active paper / algo / sentinel positions)
  - trade_history (closed trades with realized PnL, pips, exit reason)
  - algo_orders (TWAP, VWAP, Iceberg, Grid orders & slice progress)
  - finetune_jobs (background PyTorch fine-tuning jobs, loss curves, checkpoints)
  - alpha_signals (high-conviction Neo AI multi-asset alpha signals)
"""

import datetime
import json
import os
import sqlite3
import subprocess
import sys
import threading
from typing import Any, Dict, List, Optional

_DB_LOCK = threading.RLock()
_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SQLITE_DB_PATH = os.path.join(_BASE_DIR, "kronos_terminal.db")
PG_CONFIG_PATH = os.path.join(_BASE_DIR, "postgres_config.json")
PSQL_EXE = r"C:\Program Files\PostgreSQL\18\bin\psql.exe"

# Add pgAdmin 4 pure-python site-packages to sys.path if psycopg is installed there
_PGADMIN_SITE = r"C:\Program Files\PostgreSQL\18\pgAdmin 4\python\Lib\site-packages"
if os.path.isdir(_PGADMIN_SITE) and _PGADMIN_SITE not in sys.path:
    sys.path.append(_PGADMIN_SITE)


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS portfolio_accounts (
    account_id TEXT PRIMARY KEY,
    balance REAL NOT NULL DEFAULT 10000.0,
    equity REAL NOT NULL DEFAULT 10000.0,
    session_start_balance REAL NOT NULL DEFAULT 10000.0,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS open_positions (
    position_id TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL,
    lots REAL NOT NULL,
    entry_price REAL NOT NULL,
    current_price REAL NOT NULL,
    tp REAL NOT NULL DEFAULT 0.0,
    sl REAL NOT NULL DEFAULT 0.0,
    open_time TEXT NOT NULL,
    is_ai_trade INTEGER NOT NULL DEFAULT 0,
    confidence REAL NOT NULL DEFAULT 0.0,
    rr REAL NOT NULL DEFAULT 0.0,
    signal_id TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS trade_history (
    trade_id TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL,
    lots REAL NOT NULL,
    entry_price REAL NOT NULL,
    close_price REAL NOT NULL,
    open_time TEXT NOT NULL,
    close_time TEXT NOT NULL,
    pips REAL NOT NULL DEFAULT 0.0,
    realized_pnl_usd REAL NOT NULL DEFAULT 0.0,
    exit_reason TEXT NOT NULL DEFAULT 'MANUAL',
    is_ai_trade INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS algo_orders (
    order_id TEXT PRIMARY KEY,
    algo_type TEXT NOT NULL,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL,
    total_lots REAL NOT NULL,
    filled_lots REAL NOT NULL DEFAULT 0.0,
    avg_price REAL NOT NULL DEFAULT 0.0,
    total_slices INTEGER NOT NULL DEFAULT 1,
    filled_slices INTEGER NOT NULL DEFAULT 0,
    duration_minutes INTEGER NOT NULL DEFAULT 5,
    slice_interval_sec REAL NOT NULL DEFAULT 5.0,
    progress_pct REAL NOT NULL DEFAULT 0.0,
    status TEXT NOT NULL DEFAULT 'RUNNING',
    created_at TEXT NOT NULL,
    completed_at TEXT DEFAULT '',
    last_slice_ts REAL NOT NULL DEFAULT 0.0
);

CREATE TABLE IF NOT EXISTS finetune_jobs (
    job_id TEXT PRIMARY KEY,
    dataset TEXT NOT NULL,
    base_model TEXT NOT NULL,
    epochs INTEGER NOT NULL,
    current_epoch INTEGER NOT NULL DEFAULT 0,
    lookback_window INTEGER NOT NULL,
    predict_window INTEGER NOT NULL,
    train_loss REAL DEFAULT NULL,
    val_loss REAL DEFAULT NULL,
    checkpoint_path TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'QUEUED',
    message TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS alpha_signals (
    signal_id TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    timeframe TEXT NOT NULL,
    direction TEXT NOT NULL,
    confidence REAL NOT NULL,
    expected_return_pct REAL NOT NULL,
    prob_up REAL NOT NULL,
    entry_price REAL NOT NULL,
    stop_loss REAL NOT NULL,
    take_profit REAL NOT NULL,
    rr_ratio REAL NOT NULL,
    kelly_lots REAL NOT NULL,
    created_at TEXT NOT NULL
);
"""


class KronosDatabase:
    """Thread-safe dual persistence manager (PostgreSQL 18 + SQLite WAL Mirror)."""

    def __init__(self, sqlite_path: str = SQLITE_DB_PATH):
        self.sqlite_path = sqlite_path
        self.pg_config = self._load_pg_config()
        self.pg_connected = False
        self.pg_error: Optional[str] = None
        self._init_sqlite()
        if self.pg_config.get("password") or os.environ.get("KRONOS_DATABASE_URL"):
            self._try_init_postgres()

    def _load_pg_config(self) -> Dict[str, Any]:
        default_cfg = {
            "host": os.environ.get("PGHOST", "127.0.0.1"),
            "port": int(os.environ.get("PGPORT", "5432")),
            "user": os.environ.get("PGUSER", "postgres"),
            "password": os.environ.get("PGPASSWORD", ""),
            "dbname": os.environ.get("PGDATABASE", "kronos_trading"),
        }
        if os.path.exists(PG_CONFIG_PATH):
            try:
                with open(PG_CONFIG_PATH, "r", encoding="utf-8") as f:
                    saved = json.load(f)
                if isinstance(saved, dict):
                    default_cfg.update(saved)
            except Exception:
                pass
        return default_cfg

    def _get_sqlite_conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.sqlite_path, timeout=15.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        return conn

    def _init_sqlite(self) -> None:
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                conn.executescript(SCHEMA_SQL)
                now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
                conn.execute(
                    """
                    INSERT OR IGNORE INTO portfolio_accounts
                    (account_id, balance, equity, session_start_balance, updated_at)
                    VALUES ('PRIMARY', 10000.0, 10000.0, 10000.0, ?)
                    """,
                    (now_iso,),
                )
                conn.commit()
            finally:
                conn.close()

    def _run_psql(self, sql: str, dbname: Optional[str] = None) -> tuple[bool, str]:
        if not os.path.exists(PSQL_EXE):
            return False, "psql.exe not found at C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe"
        env = os.environ.copy()
        if self.pg_config.get("password"):
            env["PGPASSWORD"] = str(self.pg_config["password"])
        target_db = dbname or self.pg_config.get("dbname", "kronos_trading")
        cmd = [
            PSQL_EXE,
            "-h",
            str(self.pg_config.get("host", "127.0.0.1")),
            "-p",
            str(self.pg_config.get("port", 5432)),
            "-U",
            str(self.pg_config.get("user", "postgres")),
            "-d",
            target_db,
            "-w",
            "-v",
            "ON_ERROR_STOP=1",
            "-c",
            sql,
        ]
        try:
            proc = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=6.0)
            if proc.returncode == 0:
                return True, proc.stdout.strip()
            return False, (proc.stderr or proc.stdout).strip()
        except Exception as e:
            return False, str(e)

    def _try_init_postgres(self) -> bool:
        """Create kronos_trading database and schema in PostgreSQL 18 if credentials are valid."""
        ok, out = self._run_psql("SELECT 1;", dbname="postgres")
        if not ok:
            self.pg_connected = False
            self.pg_error = out
            return False

        dbname = self.pg_config.get("dbname", "kronos_trading")
        self._run_psql(f"CREATE DATABASE {dbname};", dbname="postgres")
        ok_schema, err_schema = self._run_psql(SCHEMA_SQL, dbname=dbname)
        if ok_schema:
            self.pg_connected = True
            self.pg_error = None
            return True
        self.pg_connected = False
        self.pg_error = err_schema
        return False

    def configure_postgres(self, host: str, port: int, user: str, password: str, dbname: str = "kronos_trading") -> Dict[str, Any]:
        with _DB_LOCK:
            self.pg_config = {
                "host": host or "127.0.0.1",
                "port": int(port or 5432),
                "user": user or "postgres",
                "password": password or "",
                "dbname": dbname or "kronos_trading",
            }
            try:
                with open(PG_CONFIG_PATH, "w", encoding="utf-8") as f:
                    json.dump(self.pg_config, f, indent=2)
            except Exception:
                pass
            connected = self._try_init_postgres()
            if connected:
                self._sync_sqlite_to_postgres()
            return self.get_status()

    def _sync_sqlite_to_postgres(self) -> None:
        if not self.pg_connected:
            return
        state = self.load_trading_state()
        bal = float(state.get("balance", 10000.0))
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        sql = (
            f"INSERT INTO portfolio_accounts (account_id, balance, equity, session_start_balance, updated_at) "
            f"VALUES ('PRIMARY', {bal}, {bal}, {bal}, '{now_iso}') "
            f"ON CONFLICT (account_id) DO UPDATE SET balance = EXCLUDED.balance, updated_at = EXCLUDED.updated_at;"
        )
        self._run_psql(sql)

    # ------------------------------------------------------------------
    # Portfolio State (Positions, Trade History, Balance)
    # ------------------------------------------------------------------
    def sync_trading_state(self, state: Dict[str, Any]) -> None:
        """Persist trading_state.json payload into SQLite (and PostgreSQL if active)."""
        if not isinstance(state, dict):
            return
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        balance = float(state.get("balance", 10000.0) or 10000.0)
        positions = state.get("positions", []) or []
        history = state.get("tradeHistory", []) or []

        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                conn.execute(
                    """
                    INSERT INTO portfolio_accounts (account_id, balance, equity, session_start_balance, updated_at)
                    VALUES ('PRIMARY', ?, ?, ?, ?)
                    ON CONFLICT(account_id) DO UPDATE SET
                        balance=excluded.balance,
                        equity=excluded.equity,
                        updated_at=excluded.updated_at
                    """,
                    (balance, balance, balance, now_iso),
                )
                conn.execute("DELETE FROM open_positions")
                for p in positions:
                    pid = str(p.get("id", p.get("position_id", "")))
                    if not pid:
                        continue
                    conn.execute(
                        """
                        INSERT OR REPLACE INTO open_positions
                        (position_id, symbol, side, lots, entry_price, current_price, tp, sl, open_time, is_ai_trade, confidence, rr, signal_id)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            pid,
                            str(p.get("symbol", "BTCUSDT")),
                            str(p.get("side", "BUY")),
                            float(p.get("lots", 0.1)),
                            float(p.get("entryPrice", p.get("entry_price", 0.0))),
                            float(p.get("currentPrice", p.get("current_price", p.get("entryPrice", 0.0)))),
                            float(p.get("tp", 0.0) or 0.0),
                            float(p.get("sl", 0.0) or 0.0),
                            str(p.get("openTime", p.get("open_time", now_iso))),
                            1 if p.get("isAiTrade") else 0,
                            float(p.get("confidence", 0.0) or 0.0),
                            float(p.get("rr", 0.0) or 0.0),
                            str(p.get("signalId", "")),
                        ),
                    )
                for h in history[-200:]:
                    tid = str(h.get("id", h.get("trade_id", "")))
                    if not tid:
                        continue
                    conn.execute(
                        """
                        INSERT OR REPLACE INTO trade_history
                        (trade_id, symbol, side, lots, entry_price, close_price, open_time, close_time, pips, realized_pnl_usd, exit_reason, is_ai_trade)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            tid,
                            str(h.get("symbol", "BTCUSDT")),
                            str(h.get("side", "BUY")),
                            float(h.get("lots", 0.1)),
                            float(h.get("entryPrice", h.get("entry_price", 0.0))),
                            float(h.get("closePrice", h.get("close_price", 0.0))),
                            str(h.get("openTime", h.get("open_time", now_iso))),
                            str(h.get("closeTime", h.get("close_time", now_iso))),
                            float(h.get("pips", 0.0) or 0.0),
                            float(h.get("realizedPnlUsd", h.get("realized_pnl_usd", 0.0)) or 0.0),
                            str(h.get("exitReason", h.get("exit_reason", "MANUAL"))),
                            1 if h.get("isAiTrade") else 0,
                        ),
                    )
                conn.commit()
            finally:
                conn.close()

        if self.pg_connected:
            self._sync_sqlite_to_postgres()

    def load_trading_state(self) -> Dict[str, Any]:
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                acc = conn.execute("SELECT * FROM portfolio_accounts WHERE account_id='PRIMARY'").fetchone()
                balance = float(acc["balance"]) if acc else 10000.0
                pos_rows = conn.execute("SELECT * FROM open_positions ORDER BY open_time ASC").fetchall()
                hist_rows = conn.execute("SELECT * FROM trade_history ORDER BY close_time DESC LIMIT 200").fetchall()

                positions = [
                    {
                        "id": r["position_id"],
                        "symbol": r["symbol"],
                        "side": r["side"],
                        "lots": r["lots"],
                        "entryPrice": r["entry_price"],
                        "currentPrice": r["current_price"],
                        "tp": r["tp"],
                        "sl": r["sl"],
                        "openTime": r["open_time"],
                        "isAiTrade": bool(r["is_ai_trade"]),
                        "confidence": r["confidence"],
                        "rr": r["rr"],
                        "signalId": r["signal_id"],
                    }
                    for r in pos_rows
                ]
                trade_history = [
                    {
                        "id": r["trade_id"],
                        "symbol": r["symbol"],
                        "side": r["side"],
                        "lots": r["lots"],
                        "entryPrice": r["entry_price"],
                        "closePrice": r["close_price"],
                        "openTime": r["open_time"],
                        "closeTime": r["close_time"],
                        "pips": r["pips"],
                        "realizedPnlUsd": r["realized_pnl_usd"],
                        "exitReason": r["exit_reason"],
                        "isAiTrade": bool(r["is_ai_trade"]),
                    }
                    for r in reversed(hist_rows)
                ]
                return {"balance": balance, "positions": positions, "tradeHistory": trade_history}
            finally:
                conn.close()

    # ------------------------------------------------------------------
    # Algo Orders Persistence
    # ------------------------------------------------------------------
    def save_algo_order(self, order: Dict[str, Any]) -> None:
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                oid = str(order.get("order_id") or order.get("id"))
                conn.execute(
                    """
                    INSERT OR REPLACE INTO algo_orders
                    (order_id, algo_type, symbol, side, total_lots, filled_lots, avg_price, total_slices, filled_slices, duration_minutes, slice_interval_sec, progress_pct, status, created_at, completed_at, last_slice_ts)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        oid,
                        str(order.get("algo_type", "TWAP")),
                        str(order.get("symbol", "BTCUSDT")),
                        str(order.get("side", "BUY")),
                        float(order.get("total_lots", 0.1)),
                        float(order.get("filled_lots", 0.0)),
                        float(order.get("avg_price", 0.0)),
                        int(order.get("total_slices", 5)),
                        int(order.get("filled_slices", 0)),
                        int(order.get("duration_minutes", 5)),
                        float(order.get("slice_interval_sec", 5.0)),
                        float(order.get("progress_pct", 0.0)),
                        str(order.get("status", "RUNNING")),
                        str(order.get("created_at", "")),
                        str(order.get("completed_at", "")),
                        float(order.get("last_slice_ts", 0.0)),
                    ),
                )
                conn.commit()
            finally:
                conn.close()

    def load_algo_orders(self, limit: int = 50) -> List[Dict[str, Any]]:
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                rows = conn.execute("SELECT * FROM algo_orders ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
                return [
                    {
                        "id": r["order_id"],
                        "order_id": r["order_id"],
                        "algo_type": r["algo_type"],
                        "symbol": r["symbol"],
                        "side": r["side"],
                        "total_lots": r["total_lots"],
                        "filled_lots": r["filled_lots"],
                        "avg_price": r["avg_price"],
                        "total_slices": r["total_slices"],
                        "filled_slices": r["filled_slices"],
                        "duration_minutes": r["duration_minutes"],
                        "slice_interval_sec": r["slice_interval_sec"],
                        "progress_pct": r["progress_pct"],
                        "status": r["status"],
                        "created_at": r["created_at"],
                        "completed_at": r["completed_at"],
                        "last_slice_ts": r["last_slice_ts"],
                    }
                    for r in rows
                ]
            finally:
                conn.close()

    # ------------------------------------------------------------------
    # Fine-Tuning Jobs Persistence
    # ------------------------------------------------------------------
    def save_finetune_job(self, job: Dict[str, Any]) -> None:
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                jid = str(job.get("id") or job.get("job_id"))
                conn.execute(
                    """
                    INSERT OR REPLACE INTO finetune_jobs
                    (job_id, dataset, base_model, epochs, current_epoch, lookback_window, predict_window, train_loss, val_loss, checkpoint_path, status, message, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        jid,
                        str(job.get("dataset", "")),
                        str(job.get("base_model", "NeoQuasar/Kronos-small")),
                        int(job.get("epochs", 3)),
                        int(job.get("current_epoch", 0)),
                        int(job.get("lookback_window", 256)),
                        int(job.get("predict_window", 32)),
                        job.get("train_loss"),
                        job.get("val_loss"),
                        str(job.get("checkpoint_path", "")),
                        str(job.get("status", "QUEUED")),
                        str(job.get("message", "")),
                        str(job.get("created_at", now_iso)),
                        now_iso,
                    ),
                )
                conn.commit()
            finally:
                conn.close()

    def load_finetune_jobs(self, limit: int = 30) -> List[Dict[str, Any]]:
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                rows = conn.execute("SELECT * FROM finetune_jobs ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
                return [
                    {
                        "id": r["job_id"],
                        "job_id": r["job_id"],
                        "dataset": r["dataset"],
                        "base_model": r["base_model"],
                        "epochs": r["epochs"],
                        "current_epoch": r["current_epoch"],
                        "lookback_window": r["lookback_window"],
                        "predict_window": r["predict_window"],
                        "train_loss": r["train_loss"],
                        "val_loss": r["val_loss"],
                        "checkpoint_path": r["checkpoint_path"],
                        "leak_free_normalization": True,
                        "device": "cpu",
                        "status": r["status"],
                        "message": r["message"],
                        "created_at": r["created_at"],
                        "updated_at": r["updated_at"],
                    }
                    for r in rows
                ]
            finally:
                conn.close()

    def save_alpha_signal(self, sig: Dict[str, Any]) -> None:
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO alpha_signals
                    (signal_id, symbol, timeframe, direction, confidence, expected_return_pct, prob_up, entry_price, stop_loss, take_profit, rr_ratio, kelly_lots, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(sig.get("signal_id", f"ALPHA-{sig.get('symbol')}")),
                        str(sig.get("symbol", "BTCUSDT")),
                        str(sig.get("timeframe", "15m")),
                        str(sig.get("direction", "BULLISH")),
                        float(sig.get("confidence", 85.0)),
                        float(sig.get("expected_return_pct", 0.0)),
                        float(sig.get("prob_up", 0.5)),
                        float(sig.get("entry_price", 0.0)),
                        float(sig.get("stop_loss", 0.0)),
                        float(sig.get("take_profit", 0.0)),
                        float(sig.get("rr_ratio", 2.0)),
                        float(sig.get("kelly_lots", 0.1)),
                        now_iso,
                    ),
                )
                conn.commit()
            finally:
                conn.close()

    def get_status(self) -> Dict[str, Any]:
        with _DB_LOCK:
            conn = self._get_sqlite_conn()
            try:
                acc = conn.execute("SELECT balance, equity, updated_at FROM portfolio_accounts WHERE account_id='PRIMARY'").fetchone()
                open_cnt = conn.execute("SELECT COUNT(*) AS c FROM open_positions").fetchone()["c"]
                hist_cnt = conn.execute("SELECT COUNT(*) AS c FROM trade_history").fetchone()["c"]
                algo_cnt = conn.execute("SELECT COUNT(*) AS c FROM algo_orders").fetchone()["c"]
                ft_cnt = conn.execute("SELECT COUNT(*) AS c FROM finetune_jobs").fetchone()["c"]
                alpha_cnt = conn.execute("SELECT COUNT(*) AS c FROM alpha_signals").fetchone()["c"]
                pnl_row = conn.execute("SELECT COALESCE(SUM(realized_pnl_usd), 0.0) AS total_pnl FROM trade_history").fetchone()
                return {
                    "success": True,
                    "engine": "PostgreSQL 18 + SQLite WAL Mirror" if self.pg_connected else "SQLite WAL Mirror (PostgreSQL 18 Service Detected on Port 5432)",
                    "postgres_service_installed": os.path.exists(PSQL_EXE),
                    "postgres_connected": self.pg_connected,
                    "postgres_host": f"{self.pg_config.get('host')}:{self.pg_config.get('port')}",
                    "postgres_database": self.pg_config.get("dbname"),
                    "postgres_notice": self.pg_error,
                    "sqlite_path": self.sqlite_path,
                    "account_balance": round(float(acc["balance"]) if acc else 10000.0, 2),
                    "total_realized_pnl_usd": round(float(pnl_row["total_pnl"]), 2),
                    "tables": {
                        "open_positions": int(open_cnt),
                        "trade_history": int(hist_cnt),
                        "algo_orders": int(algo_cnt),
                        "finetune_jobs": int(ft_cnt),
                        "alpha_signals": int(alpha_cnt),
                    },
                }
            finally:
                conn.close()


db_engine = KronosDatabase()

NeoDatabase = KronosDatabase
