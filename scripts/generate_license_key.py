"""
Neo AI Autonomous Trading Terminal — Enterprise License Key Generator CLI
Copyright (c) 2026 Chris Karis. All rights reserved.
For Developer & Authorized Administrator Use Only.
"""

import sys
import os
import argparse
from datetime import datetime, timedelta

# Add webui to sys.path to import license engine
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "webui"))
from license_gate import generate_license_key, verify_license_key, get_hardware_fingerprint


def main():
    parser = argparse.ArgumentParser(description="Generate Cryptographically Signed License Keys for Neo AI Terminal")
    parser.add_argument("--hwid", type=str, default="", help="Client Hardware Fingerprint ID (or leave blank for GLOBAL00)")
    parser.add_argument("--tier", type=str, default="ENTERPRISE", choices=["DEVELOPER", "ENTERPRISE", "HEDGE_FUND", "DESK", "TRIAL"], help="License Tier")
    parser.add_argument("--days", type=int, default=365, help="Validity duration in days (default: 365)")
    parser.add_argument("--client", type=str, default="Enterprise Client", help="Client / Institutional Firm Name")
    parser.add_argument("--show-hwid", action="store_true", help="Print this machine's current hardware fingerprint")

    args = parser.parse_args()

    if args.show_hwid:
        hw = get_hardware_fingerprint()
        print(f"\n[NEO HARDWARE IDENTIFIER]")
        print(f"Current Workstation HWID: {hw}\n")
        return

    hwid = args.hwid.strip()
    if not hwid:
        if args.tier in ["HEDGE_FUND", "GLOBAL"]:
            hwid = "NEO-HW-GLOBAL00"
            print("[INFO] No HWID provided. Generating multi-node GLOBAL license.")
        else:
            # Use current local workstation HWID
            hwid = get_hardware_fingerprint()
            print(f"[INFO] Using current workstation HWID: {hwid}")

    exp_date = (datetime.now() + timedelta(days=args.days)).strftime("%Y-%m-%d")

    key = generate_license_key(
        tier=args.tier,
        hardware_id=hwid,
        expiry_date=exp_date,
        client_name=args.client
    )

    # Self-verification check
    ver = verify_license_key(key, hwid, client_name=args.client)

    print("\n" + "=" * 70)
    print("      NEO AI TRADING TERMINAL — CRYPTOGRAPHIC LICENSE KEY")
    print("=" * 70)
    print(f"  Client Name   : {args.client}")
    print(f"  Tier          : {args.tier}")
    print(f"  Hardware ID   : {hwid}")
    print(f"  Valid Until   : {exp_date} ({args.days} days)")
    print(f"  Signature OK  : {ver.get('valid')}")
    print("-" * 70)
    print(f"  LICENSE KEY   : {key}")
    print("=" * 70)
    print("\nTo activate this key on the client terminal:")
    print("  1. Save key into 'webui/neo_license.key'")
    print("  2. Or enter it into the Terminal Security Gate at http://localhost:7070\n")


if __name__ == "__main__":
    main()
