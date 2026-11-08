"""
Neo AI Autonomous Trading Terminal — Developer Admin Dashboard & Client Management
Copyright (c) 2026 Chris Karis. All rights reserved.
Proprietary Closed-Source License.
"""

import os
import sys
import json
import time
import subprocess
import urllib.parse
from datetime import datetime, timedelta
from typing import Dict, Any, List
from flask import Blueprint, render_template, request, jsonify, session, redirect

admin_bp = Blueprint("admin_bp", __name__)

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOWCASE_DIR = os.path.join(PROJECT_ROOT, "showcase")
REGISTRY_FILE = os.path.join(PROJECT_ROOT, "clients_registry.json")
REVOCATIONS_FILE = os.path.join(SHOWCASE_DIR, "revocations.json")
VERSION_FILE = os.path.join(SHOWCASE_DIR, "version.json")

# Import license engine & database
sys.path.insert(0, os.path.join(PROJECT_ROOT, "webui"))
from license_gate import generate_license_key, verify_license_key, get_hardware_fingerprint, license_manager
from database import db_engine
from broker_alerts_bridge import broker_bridge
from fortpesa_engine import fortpesa_engine

ADMIN_KEY = os.environ.get("NEO_ADMIN_KEY", "neo-admin-chris-2026")


def _load_registry() -> dict:
    if os.path.exists(REGISTRY_FILE):
        try:
            with open(REGISTRY_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {"clients": []}


def _save_registry(reg: dict):
    with open(REGISTRY_FILE, "w", encoding="utf-8") as f:
        json.dump(reg, f, indent=2)


def _sync_showcase_to_github() -> Dict[str, Any]:
    """Pushes updated revocations.json or version.json to GitHub Pages global CDN."""
    try:
        subprocess.run(
            ["git", "add", "revocations.json", "version.json"],
            cwd=SHOWCASE_DIR,
            check=True,
            capture_output=True,
            timeout=15
        )
        subprocess.run(
            ["git", "commit", "-m", "chore(admin): update revocations/version via developer dashboard"],
            cwd=SHOWCASE_DIR,
            check=True,
            capture_output=True,
            timeout=15
        )
        res = subprocess.run(
            ["git", "push", "origin", "main"],
            cwd=SHOWCASE_DIR,
            check=True,
            capture_output=True,
            text=True,
            timeout=20
        )
        return {"success": True, "output": res.stdout.strip()}
    except Exception as e:
        return {"success": False, "error": str(e)}


NEO_ADMIN_USER = os.environ.get("NEO_ADMIN_USER", "chris")
NEO_ADMIN_PASS = os.environ.get("NEO_ADMIN_CONSOLE_PASS", os.environ.get("NEO_ADMIN_PASS", "Kenyan@7178"))


@admin_bp.before_request
def check_admin_security():
    """Restricts all /admin and /api/admin/* endpoints to authorized developers only."""
    path = request.path

    # Public authentication routes
    if path in ("/admin/login", "/api/admin/auth/login", "/api/admin/auth/logout"):
        return None

    # Enforce developer session
    if not session.get("is_admin"):
        if path.startswith("/api/admin"):
            return jsonify({
                "error": "ADMIN_FORBIDDEN",
                "message": "Access restricted. Developer Admin authentication required."
            }), 401
        target_path = request.full_path if request.query_string else request.path
        return redirect(f"/admin/login?next={urllib.parse.quote(target_path)}")

    return None


@admin_bp.route("/admin/login")
def admin_login_page():
    """Serves the dedicated Developer Admin Login page."""
    if session.get("is_admin"):
        next_url = request.args.get("next") or "/admin"
        return redirect(next_url)
    return render_template("admin_login.html")


@admin_bp.route("/api/admin/auth/login", methods=["POST"])
def api_admin_login():
    """Authenticates master developer credentials."""
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", "")).strip()

    valid_users = [NEO_ADMIN_USER.lower(), "admin", "chris"]
    if username.lower() in valid_users and password == NEO_ADMIN_PASS:
        session["is_admin"] = True
        session["admin_user"] = username
        session.permanent = True
        return jsonify({
            "success": True,
            "username": username,
            "redirect": "/admin"
        })

    return jsonify({
        "success": False,
        "error": "Access denied. Invalid developer credentials."
    }), 401


@admin_bp.route("/api/admin/auth/logout", methods=["POST"])
def api_admin_logout():
    """Clears developer session."""
    session.pop("is_admin", None)
    session.pop("admin_user", None)
    return jsonify({
        "success": True,
        "redirect": "/admin/login"
    })


@admin_bp.route("/api/admin/auth/me")
def api_admin_me():
    """Checks current developer session status."""
    return jsonify({
        "is_admin": bool(session.get("is_admin")),
        "admin_user": session.get("admin_user")
    })


@admin_bp.route("/admin")
def admin_dashboard_page():
    """Serves the master Developer Admin Dashboard."""
    hwid = get_hardware_fingerprint()
    return render_template("admin.html", current_hwid=hwid)


@admin_bp.route("/api/admin/overview", methods=["GET"])
def get_admin_overview():
    """Returns high-level platform health, client totals, revenue in KSh, and database stats."""
    reg = _load_registry()
    clients = reg.get("clients", [])
    active_clients = [c for c in clients if not c.get("revoked")]
    revoked_clients = [c for c in clients if c.get("revoked")]
    total_revenue_ksh = sum(float(c.get("amount_ksh", c.get("amount_usd", 0.0))) for c in clients)

    # Database stats
    db_stats = db_engine.get_status() if db_engine else {}

    # Version info
    ver_info = {}
    if os.path.exists(VERSION_FILE):
        try:
            with open(VERSION_FILE, "r", encoding="utf-8") as f:
                ver_info = json.load(f)
        except Exception:
            pass

    # Revocations info
    rev_info = {"revoked_keys": [], "revoked_hwids": []}
    if os.path.exists(REVOCATIONS_FILE):
        try:
            with open(REVOCATIONS_FILE, "r", encoding="utf-8") as f:
                rev_info = json.load(f)
        except Exception:
            pass

    return jsonify({
        "success": True,
        "timestamp": datetime.now().isoformat(),
        "summary": {
            "total_clients": len(clients),
            "active_clients": len(active_clients),
            "revoked_clients": len(revoked_clients),
            "currency": "KSh",
            "total_revenue_ksh": total_revenue_ksh,
            "pricing_status": reg.get("pricing_status", "TBD"),
            "current_version": ver_info.get("current_version", "2.0.0"),
            "latest_version": ver_info.get("latest_version", "2.0.0"),
            "developer_hwid": get_hardware_fingerprint(),
            "license_status": license_manager.get_status() if license_manager else {}
        },
        "database": db_stats,
        "revocation_counts": {
            "revoked_keys": len(rev_info.get("revoked_keys", [])),
            "revoked_hwids": len(rev_info.get("revoked_hwids", []))
        }
    })


@admin_bp.route("/api/admin/clients", methods=["GET"])
def get_clients_list():
    """Lists all registered clients, license keys, and status."""
    reg = _load_registry()
    clients = reg.get("clients", [])
    # Sort newest first
    clients_sorted = sorted(clients, key=lambda x: x.get("issued_at", ""), reverse=True)
    return jsonify({"success": True, "clients": clients_sorted})


@admin_bp.route("/api/admin/clients/issue", methods=["POST"])
def issue_client_license():
    """Generates and registers a new cryptographically signed client license."""
    data = request.get_json(silent=True) or {}
    client_name = data.get("client_name", "").strip()
    if not client_name:
        return jsonify({"success": False, "error": "Client name is required."}), 400

    tier = data.get("tier", "ENTERPRISE").upper().strip()
    days = int(data.get("days", 30))
    hwid = data.get("hwid", "").strip() or "NEO-HW-GLOBAL00"
    price = float(data.get("price", 0.0))
    contact = data.get("contact", "").strip()

    exp_date = (datetime.now() + timedelta(days=days)).strftime("%Y-%m-%d")

    key = generate_license_key(
        tier=tier,
        hardware_id=hwid,
        expiry_date=exp_date,
        client_name=client_name
    )

    reg = _load_registry()
    client_id = f"CL-{len(reg['clients']) + 1:03d}"
    record = {
        "id": client_id,
        "name": client_name,
        "tier": tier,
        "hwid": hwid,
        "expiry_date": exp_date,
        "license_key": key,
        "issued_at": datetime.now().isoformat(),
        "currency": "KSh",
        "amount_ksh": price,
        "pricing_status": "Custom / TBD" if price == 0 else f"KSh {price:,.2f}",
        "contact": contact,
        "revoked": False
    }
    reg["clients"].append(record)
    _save_registry(reg)

    return jsonify({
        "success": True,
        "message": f"License successfully generated for {client_name}!",
        "client": record
    })


@admin_bp.route("/api/admin/clients/revoke", methods=["POST"])
def revoke_client_license():
    """Instantly revokes a client's key or HWID and syncs to GitHub Pages CDN."""
    data = request.get_json(silent=True) or {}
    key = data.get("license_key", "").strip()
    hwid = data.get("hwid", "").strip()
    reason = data.get("reason", "Non-payment or license suspension").strip()

    if not key and not hwid:
        return jsonify({"success": False, "error": "Must provide license_key or hwid."}), 400

    # 1. Update showcase/revocations.json
    rev_data = {"revoked_keys": [], "revoked_hwids": [], "updated_at": datetime.now().isoformat()}
    if os.path.exists(REVOCATIONS_FILE):
        try:
            with open(REVOCATIONS_FILE, "r", encoding="utf-8") as f:
                rev_data = json.load(f)
        except Exception:
            pass

    if key and key not in rev_data.setdefault("revoked_keys", []):
        rev_data["revoked_keys"].append(key)
    if hwid and hwid not in rev_data.setdefault("revoked_hwids", []):
        rev_data["revoked_hwids"].append(hwid)

    rev_data["updated_at"] = datetime.now().isoformat()
    rev_data["last_revocation_reason"] = reason

    with open(REVOCATIONS_FILE, "w", encoding="utf-8") as f:
        json.dump(rev_data, f, indent=2)

    # 2. Update registry
    reg = _load_registry()
    for c in reg.get("clients", []):
        if (key and c.get("license_key") == key) or (hwid and c.get("hwid") == hwid):
            c["revoked"] = True
            c["revoke_reason"] = reason
            c["revoked_at"] = datetime.now().isoformat()
    _save_registry(reg)

    # 3. Push to GitHub Pages CDN
    sync_res = _sync_showcase_to_github()

    return jsonify({
        "success": True,
        "message": f"Target revoked successfully! Push status: {sync_res.get('success')}",
        "sync_result": sync_res
    })


@admin_bp.route("/api/admin/clients/unrevoke", methods=["POST"])
def unrevoke_client_license():
    """Restores a client's access and syncs to GitHub Pages CDN."""
    data = request.get_json(silent=True) or {}
    key = data.get("license_key", "").strip()
    hwid = data.get("hwid", "").strip()

    if os.path.exists(REVOCATIONS_FILE):
        try:
            with open(REVOCATIONS_FILE, "r", encoding="utf-8") as f:
                rev_data = json.load(f)
            if key and key in rev_data.get("revoked_keys", []):
                rev_data["revoked_keys"].remove(key)
            if hwid and hwid in rev_data.get("revoked_hwids", []):
                rev_data["revoked_hwids"].remove(hwid)
            rev_data["updated_at"] = datetime.now().isoformat()
            with open(REVOCATIONS_FILE, "w", encoding="utf-8") as f:
                json.dump(rev_data, f, indent=2)
        except Exception:
            pass

    reg = _load_registry()
    for c in reg.get("clients", []):
        if (key and c.get("license_key") == key) or (hwid and c.get("hwid") == hwid):
            c["revoked"] = False
            c.pop("revoke_reason", None)
    _save_registry(reg)

    sync_res = _sync_showcase_to_github()

    return jsonify({
        "success": True,
        "message": f"Client access restored! Push status: {sync_res.get('success')}",
        "sync_result": sync_res
    })


@admin_bp.route("/api/admin/ota/broadcast", methods=["POST"])
def broadcast_ota_update():
    """Broadcasts a new software or model weights release to all global terminals."""
    data = request.get_json(silent=True) or {}
    version = data.get("version", "").strip()
    notes = data.get("notes", "")

    if not version:
        return jsonify({"success": False, "error": "Version string is required."}), 400

    changelog_lines = [line.strip() for line in notes.split("\n") if line.strip()]
    if not changelog_lines:
        changelog_lines = ["General performance improvements, model weight updates and security hardening."]

    v_data = {
        "app_name": "Neo AI Autonomous Trading Terminal",
        "current_version": version,
        "latest_version": version,
        "release_date": datetime.now().strftime("%Y-%m-%d"),
        "download_url": "https://github.com/chris-karis/neo-ai-trading-enterprise",
        "changelog": changelog_lines
    }

    with open(VERSION_FILE, "w", encoding="utf-8") as f:
        json.dump(v_data, f, indent=2)

    sync_res = _sync_showcase_to_github()

    return jsonify({
        "success": True,
        "message": f"Version {version} broadcasted globally! Push status: {sync_res.get('success')}",
        "version_data": v_data
    })


@admin_bp.route("/api/admin/backup-database", methods=["POST"])
def trigger_database_backup():
    """Triggers an instantaneous snapshot of SQLite WAL and PostgreSQL 18 databases."""
    backup_script = os.path.join(PROJECT_ROOT, "scripts", "backup_db.py")
    try:
        res = subprocess.run(
            [sys.executable, backup_script],
            check=True,
            capture_output=True,
            text=True,
            timeout=30
        )
        return jsonify({"success": True, "output": res.stdout.strip()})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


# ==============================================================================
# FORTPESA M-PESA KENYA PAYMENT GATEWAY ENDPOINTS
# ==============================================================================

@admin_bp.route("/api/admin/fortpesa/status", methods=["GET"])
def get_fortpesa_status():
    """Returns Fortpesa connection status and credentials masking."""
    return jsonify({
        "success": True,
        "status": fortpesa_engine.get_status()
    })


@admin_bp.route("/api/admin/fortpesa/config", methods=["POST"])
def save_fortpesa_config():
    """Saves Fortpesa API credentials and Settlement Bank Account to disk."""
    data = request.get_json(silent=True) or {}
    api_key = data.get("api_key", "").strip()
    channel_id = str(data.get("channel_id", "")).strip()
    bank_account = str(data.get("bank_account", "")).strip()
    bank_name = str(data.get("bank_name", "")).strip()
    webhook_secret = data.get("webhook_secret", "").strip()

    result = fortpesa_engine.save_config(
        api_key=api_key,
        channel_id=channel_id,
        bank_account=bank_account,
        bank_name=bank_name,
        webhook_secret=webhook_secret
    )
    return jsonify(result)


@admin_bp.route("/api/admin/fortpesa/stk-push", methods=["POST"])
def trigger_fortpesa_stk_push():
    """Initiates an M-Pesa STK Push prompt to a client's phone via Fortpesa."""
    data = request.get_json(silent=True) or {}
    phone = data.get("phone", "").strip()
    amount_ksh = data.get("amount_ksh", 0)
    account_reference = data.get("account_reference", "NEO-LIC").strip()
    client_name = data.get("client_name", "").strip()

    if not phone:
        return jsonify({"success": False, "error": "Client phone number is required (e.g. 0712345678)."}), 400

    try:
        amt = float(amount_ksh)
    except (ValueError, TypeError):
        return jsonify({"success": False, "error": "Invalid amount in KSh."}), 400

    if amt < 1:
        return jsonify({"success": False, "error": "Amount must be at least 1 KSh."}), 400

    result = fortpesa_engine.initiate_stk_push(
        phone=phone,
        amount_ksh=amt,
        account_reference=account_reference,
        client_name=client_name
    )

    if result.get("success"):
        return jsonify(result)
    return jsonify(result), 400
