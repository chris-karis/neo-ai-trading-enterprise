"""
Neo AI Autonomous Trading Terminal — Master Client & License Administration Console
Copyright (c) 2026 Chris Karis. All rights reserved.
FOR DEVELOPER & AUTHORIZED ADMINISTRATOR USE ONLY.
"""

import sys
import os
import json
import argparse
import subprocess
from datetime import datetime, timedelta

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOWCASE_DIR = os.path.join(PROJECT_ROOT, "showcase")
REGISTRY_FILE = os.path.join(PROJECT_ROOT, "clients_registry.json")
REVOCATIONS_FILE = os.path.join(SHOWCASE_DIR, "revocations.json")
VERSION_FILE = os.path.join(SHOWCASE_DIR, "version.json")

# Add webui to sys.path
sys.path.insert(0, os.path.join(PROJECT_ROOT, "webui"))
from license_gate import generate_license_key, verify_license_key, get_hardware_fingerprint


def load_registry() -> dict:
    if os.path.exists(REGISTRY_FILE):
        try:
            with open(REGISTRY_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {"clients": []}


def save_registry(reg: dict):
    with open(REGISTRY_FILE, "w", encoding="utf-8") as f:
        json.dump(reg, f, indent=2)


def sync_showcase_to_github():
    """Commits and pushes updated revocations.json or version.json to GitHub Pages global CDN."""
    print("\n[PUSH] Syncing revocation/update registry to GitHub Pages CDN...")
    try:
        subprocess.run(
            ["git", "add", "revocations.json", "version.json"],
            cwd=SHOWCASE_DIR,
            check=True,
            capture_output=True
        )
        subprocess.run(
            ["git", "commit", "-m", "chore(license): update client revocations & version manifest"],
            cwd=SHOWCASE_DIR,
            check=True,
            capture_output=True
        )
        subprocess.run(
            ["git", "push", "origin", "main"],
            cwd=SHOWCASE_DIR,
            check=True,
            capture_output=True
        )
        print("  ✓ Successfully pushed to GitHub Pages! Client devices will sync within seconds.\n")
    except Exception as e:
        print(f"  ✗ Warning: Git push to showcase failed: {e}\n")


def cmd_list(args):
    reg = load_registry()
    clients = reg.get("clients", [])
    print("\n" + "=" * 95)
    print(f"       NEO AI TRADING TERMINAL — ACTIVE CLIENT REGISTRY ({len(clients)} Total)")
    print("=" * 95)
    if not clients:
        print("  No external clients registered yet. Use 'issue' to register a new user.")
    else:
        print(f"{'CLIENT NAME':<24} | {'TIER':<11} | {'EXPIRES':<10} | {'STATUS':<9} | {'HWID':<18}")
        print("-" * 95)
        for c in clients:
            status = "REVOKED" if c.get("revoked") else "ACTIVE"
            print(f"{c.get('name', 'N/A')[:24]:<24} | {c.get('tier', 'N/A'):<11} | {c.get('expiry_date', 'N/A'):<10} | {status:<9} | {c.get('hwid', 'GLOBAL00'):<18}")
    print("=" * 95 + "\n")


def cmd_issue(args):
    client_name = args.client.strip()
    if not client_name:
        print("[ERROR] Please provide client name: --client \"Client Name\"")
        return

    hwid = args.hwid.strip() if args.hwid else "NEO-HW-GLOBAL00"
    exp_date = (datetime.now() + timedelta(days=args.days)).strftime("%Y-%m-%d")

    key = generate_license_key(
        tier=args.tier,
        hardware_id=hwid,
        expiry_date=exp_date,
        client_name=client_name
    )

    reg = load_registry()
    client_record = {
        "id": f"CL-{len(reg['clients']) + 1:03d}",
        "name": client_name,
        "tier": args.tier,
        "hwid": hwid,
        "expiry_date": exp_date,
        "license_key": key,
        "issued_at": datetime.now().isoformat(),
        "currency": "KSh",
        "amount_ksh": args.price,
        "pricing_note": "TBD" if args.price == 0 else f"KSh {args.price:,.2f}",
        "contact": args.contact,
        "revoked": False
    }
    reg["clients"].append(client_record)
    save_registry(reg)

    price_str = "Pricing TBD / Unassigned" if args.price == 0 else f"KSh {args.price:,.2f}"

    print("\n" + "=" * 70)
    print(f"  ✓ NEW LICENSE ISSUED: {client_name}")
    print("=" * 70)
    print(f"  Tier         : {args.tier}")
    print(f"  Hardware ID  : {hwid}")
    print(f"  Valid Until  : {exp_date} ({args.days} days)")
    print(f"  Fee / Price  : {price_str}")
    print(f"  Contact      : {args.contact}")
    print("-" * 70)
    print(f"  LICENSE KEY  : {key}")
    print("=" * 70)
    print("Send this key to the client. They enter it on the terminal lock screen.")
    print("=" * 70 + "\n")


def cmd_revoke(args):
    target = args.key or args.hwid
    if not target:
        print("[ERROR] Must provide --key <LICENSE_KEY> or --hwid <HWID> to revoke.")
        return

    reason = args.reason or "Non-payment or license suspension"

    # 1. Update showcase/revocations.json
    rev_data = {"revoked_keys": [], "revoked_hwids": [], "updated_at": datetime.now().isoformat()}
    if os.path.exists(REVOCATIONS_FILE):
        try:
            with open(REVOCATIONS_FILE, "r", encoding="utf-8") as f:
                rev_data = json.load(f)
        except Exception:
            pass

    if args.key:
        if args.key not in rev_data.setdefault("revoked_keys", []):
            rev_data["revoked_keys"].append(args.key)
    if args.hwid:
        if args.hwid not in rev_data.setdefault("revoked_hwids", []):
            rev_data["revoked_hwids"].append(args.hwid)

    rev_data["updated_at"] = datetime.now().isoformat()
    rev_data["last_revocation_reason"] = reason

    with open(REVOCATIONS_FILE, "w", encoding="utf-8") as f:
        json.dump(rev_data, f, indent=2)

    # 2. Update local registry
    reg = load_registry()
    for c in reg.get("clients", []):
        if c.get("license_key") == args.key or c.get("hwid") == args.hwid:
            c["revoked"] = True
            c["revoke_reason"] = reason
            c["revoked_at"] = datetime.now().isoformat()
    save_registry(reg)

    print(f"\n[REVOKED] ❌ Target '{target}' has been blacklisted!")
    print(f"Reason: {reason}")

    # 3. Push to GitHub Pages CDN immediately
    sync_showcase_to_github()


def cmd_unrevoke(args):
    target = args.key or args.hwid
    if not target:
        print("[ERROR] Must provide --key <LICENSE_KEY> or --hwid <HWID> to un-revoke.")
        return

    if os.path.exists(REVOCATIONS_FILE):
        try:
            with open(REVOCATIONS_FILE, "r", encoding="utf-8") as f:
                rev_data = json.load(f)
            if args.key and args.key in rev_data.get("revoked_keys", []):
                rev_data["revoked_keys"].remove(args.key)
            if args.hwid and args.hwid in rev_data.get("revoked_hwids", []):
                rev_data["revoked_hwids"].remove(args.hwid)
            rev_data["updated_at"] = datetime.now().isoformat()
            with open(REVOCATIONS_FILE, "w", encoding="utf-8") as f:
                json.dump(rev_data, f, indent=2)
        except Exception:
            pass

    reg = load_registry()
    for c in reg.get("clients", []):
        if c.get("license_key") == args.key or c.get("hwid") == args.hwid:
            c["revoked"] = False
    save_registry(reg)

    print(f"\n[UN-REVOKED] ✅ Target '{target}' has been restored and unblocked.")
    sync_showcase_to_github()


def cmd_update(args):
    new_version = args.version.strip()
    if not new_version:
        print("[ERROR] Must provide version: --version 2.1.0")
        return

    v_data = {
        "app_name": "Neo AI Autonomous Trading Terminal",
        "current_version": new_version,
        "latest_version": new_version,
        "release_date": datetime.now().strftime("%Y-%m-%d"),
        "download_url": "https://github.com/chris-karis/neo-ai-trading-enterprise",
        "changelog": [line.strip() for line in args.notes.split(";") if line.strip()]
    }

    with open(VERSION_FILE, "w", encoding="utf-8") as f:
        json.dump(v_data, f, indent=2)

    print(f"\n[OTA UPDATE] Broadcasted Version {new_version} to all global clients!")
    print(f"Release Notes: {v_data['changelog']}")
    sync_showcase_to_github()


def main():
    parser = argparse.ArgumentParser(description="Neo Terminal Enterprise Client Management Console (Chris Karis)")
    subparsers = parser.add_subparsers(dest="command")

    # List command
    subparsers.add_parser("list", help="List all issued client licenses and active status")

    # Issue command
    p_issue = subparsers.add_parser("issue", help="Issue a new signed license key to a client")
    p_issue.add_argument("--client", type=str, required=True, help="Client or hedge fund firm name")
    p_issue.add_argument("--hwid", type=str, default="", help="Client Hardware ID (or blank for GLOBAL00)")
    p_issue.add_argument("--tier", type=str, default="ENTERPRISE", choices=["ENTERPRISE", "HEDGE_FUND", "DESK", "TRIAL"])
    p_issue.add_argument("--days", type=int, default=30, help="License duration in days (e.g. 30 for monthly, 365 for annual)")
    p_issue.add_argument("--price", type=float, default=0.0, help="Agreed fee in KSh (default: 0.0 / TBD)")
    p_issue.add_argument("--contact", type=str, default="", help="Client email or Telegram handle")

    # Revoke command
    p_revoke = subparsers.add_parser("revoke", help="Instantly revoke a client's access (remote kill switch)")
    p_revoke.add_argument("--key", type=str, default="", help="License key to revoke")
    p_revoke.add_argument("--hwid", type=str, default="", help="Hardware ID to revoke")
    p_revoke.add_argument("--reason", type=str, default="Non-payment", help="Reason for revocation")

    # Unrevoke command
    p_unrevoke = subparsers.add_parser("unrevoke", help="Restore access for a previously revoked client")
    p_unrevoke.add_argument("--key", type=str, default="", help="License key to restore")
    p_unrevoke.add_argument("--hwid", type=str, default="", help="Hardware ID to restore")

    # Release update command
    p_update = subparsers.add_parser("update", help="Broadcast an OTA software update to all client terminals")
    p_update.add_argument("--version", type=str, required=True, help="New version tag, e.g., 2.1.0")
    p_update.add_argument("--notes", type=str, default="Performance improvements and bug fixes", help="Semicolon-separated changelog items")

    args = parser.parse_args()
    if args.command == "list":
        cmd_list(args)
    elif args.command == "issue":
        cmd_issue(args)
    elif args.command == "revoke":
        cmd_revoke(args)
    elif args.command == "unrevoke":
        cmd_unrevoke(args)
    elif args.command == "update":
        cmd_update(args)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
