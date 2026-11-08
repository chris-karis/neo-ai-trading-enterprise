"""
Neo AI Autonomous Trading Terminal — Automated Database Backup Utility
Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.
"""

import os
import sys
import shutil
import datetime
import subprocess

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKUP_DIR = os.path.join(PROJECT_ROOT, "backups")
SQLITE_DB = os.path.join(PROJECT_ROOT, "webui", "kronos_terminal.db")


def backup_databases():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    print(f"\n[NEO DB BACKUP] Starting database snapshot at {timestamp} ...")

    # 1. Backup SQLite WAL Database
    if os.path.exists(SQLITE_DB):
        sqlite_dst = os.path.join(BACKUP_DIR, f"kronos_sqlite_{timestamp}.db")
        try:
            shutil.copy2(SQLITE_DB, sqlite_dst)
            print(f"  ✓ SQLite mirror backup saved: {sqlite_dst} ({os.path.getsize(sqlite_dst):,} bytes)")
        except Exception as e:
            print(f"  ✗ SQLite backup failed: {e}")
    else:
        print("  - SQLite file not found, skipping.")

    # 2. Backup PostgreSQL if pg_dump is available
    pg_dump_path = r"C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"
    if not os.path.exists(pg_dump_path):
        pg_dump_path = "pg_dump"

    pg_dst = os.path.join(BACKUP_DIR, f"kronos_postgres_{timestamp}.sql")
    pg_cmd = [
        pg_dump_path,
        "-h", os.environ.get("PGHOST", "127.0.0.1"),
        "-p", os.environ.get("PGPORT", "5432"),
        "-U", os.environ.get("PGUSER", "postgres"),
        "-d", os.environ.get("PGDATABASE", "kronos_trading"),
        "-f", pg_dst
    ]
    try:
        env = os.environ.copy()
        res = subprocess.run(pg_cmd, env=env, capture_output=True, text=True, timeout=15)
        if res.returncode == 0 and os.path.exists(pg_dst):
            print(f"  ✓ PostgreSQL 18 snapshot saved: {pg_dst} ({os.path.getsize(pg_dst):,} bytes)")
        else:
            print(f"  - PostgreSQL dump skipped (password or service offline: {res.stderr.strip()[:60]})")
    except Exception as e:
        print(f"  - PostgreSQL pg_dump unavailable: {e}")

    print("[NEO DB BACKUP] Snapshot operation finished.\n")


if __name__ == "__main__":
    backup_databases()
