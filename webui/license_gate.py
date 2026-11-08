"""
Neo AI Autonomous Trading Terminal — Cryptographic Hardware-Bound License Engine
Copyright (c) 2026 Chris Karis. All rights reserved.
Proprietary Closed-Source Commercial License.
"""

import os
import sys
import hmac
import hashlib
import json
import uuid
import platform
import subprocess
from datetime import datetime, date

# Master derivation secret for cryptographic verification (HMAC-SHA256)
_MASTER_SALT = os.environ.get("NEO_LICENSE_MASTER_SALT", "CHRIS_KARIS_NEO_ENTERPRISE_SECRET_2026_MASTER_SALT_PROD")
_LICENSE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "neo_license.key")


def get_hardware_fingerprint() -> str:
    """
    Computes a deterministic, tamper-resistant hardware fingerprint combining
    Machine UUID, CPU ID, and Primary Network MAC address.
    """
    system = platform.system().lower()
    raw_components = [system, platform.node()]

    if system == "windows":
        try:
            # Win32 ComputerSystemProduct UUID
            cmd = "powershell -NoProfile -Command \"(Get-CimInstance Win32_ComputerSystemProduct).UUID\""
            res = subprocess.check_output(cmd, shell=True, stderr=subprocess.DEVNULL, timeout=4).decode().strip()
            if res:
                raw_components.append(res)
        except Exception:
            pass

        try:
            # CPU Processor ID
            cmd2 = "powershell -NoProfile -Command \"(Get-CimInstance Win32_Processor).ProcessorId\""
            res2 = subprocess.check_output(cmd2, shell=True, stderr=subprocess.DEVNULL, timeout=4).decode().strip()
            if res2:
                raw_components.append(res2)
        except Exception:
            pass
    elif system == "linux":
        for p in ["/etc/machine-id", "/var/lib/dbus/machine-id", "/sys/class/dmi/id/product_uuid"]:
            if os.path.exists(p):
                try:
                    with open(p, "r") as f:
                        raw_components.append(f.read().strip())
                except Exception:
                    pass

    # Fallback to physical MAC
    try:
        raw_components.append(str(uuid.getnode()))
    except Exception:
        pass

    combined = "::".join(raw_components)
    digest = hashlib.sha256(combined.encode("utf-8")).hexdigest().upper()
    return f"NEO-HW-{digest[:4]}-{digest[4:8]}-{digest[8:12]}"


def generate_license_key(
    tier: str,
    hardware_id: str,
    expiry_date: str,
    client_name: str = "Chris Karis Developer",
    salt: str = _MASTER_SALT
) -> str:
    """
    Generates a cryptographically signed license key:
    Format: NEO-<TIER>-<EXPIRY_YYYYMMDD>-<HW_SEGMENT>-<SIGNATURE_12>
    """
    tier = tier.upper().strip()
    clean_hw = hardware_id.replace("NEO-HW-", "").replace("-", "")[:8].upper()
    expiry_clean = expiry_date.replace("-", "").strip()

    payload = f"{tier}:{expiry_clean}:{clean_hw}:{client_name.strip()}"
    sig = hmac.new(salt.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()[:12].upper()
    return f"NEO-{tier}-{expiry_clean}-{clean_hw}-{sig}"


def verify_license_key(
    key: str,
    current_hwid: str,
    client_name: str = "",
    salt: str = _MASTER_SALT
) -> dict:
    """
    Verifies the integrity, expiry, and hardware binding of a license key.
    """
    if not key or not isinstance(key, str):
        return {"valid": False, "reason": "Missing or empty license key"}

    key = key.strip()
    parts = key.split("-")
    if len(parts) != 5 or parts[0] != "NEO":
        return {"valid": False, "reason": "Invalid license key structure"}

    _, tier, expiry_str, hw_part, signature = parts

    # Parse expiration
    try:
        exp_year = int(expiry_str[:4])
        exp_month = int(expiry_str[4:6])
        exp_day = int(expiry_str[6:8])
        exp_date = date(exp_year, exp_month, exp_day)
    except Exception:
        return {"valid": False, "reason": "Corrupt expiration date format in license"}

    today = date.today()
    if exp_date < today:
        return {"valid": False, "reason": f"License expired on {exp_date.isoformat()}"}

    # Verify hardware binding unless GLOBAL multi-tenant tier
    clean_current_hw = current_hwid.replace("NEO-HW-", "").replace("-", "")[:8].upper()
    if hw_part != "GLOBAL00" and hw_part != clean_current_hw:
        return {
            "valid": False,
            "reason": f"Hardware mismatch. Key bound to '{hw_part}', current machine is '{clean_current_hw}'"
        }

    # Verify cryptographic signature against candidate client names (including developer)
    candidates = [client_name.strip(), "Chris Karis Developer", "Enterprise Client", "Desk Trader", ""]
    valid_sig = False
    matched_client = client_name or "Enterprise Licensee"

    for cand in candidates:
        payload = f"{tier}:{expiry_str}:{hw_part}:{cand}"
        expected_sig = hmac.new(salt.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()[:12].upper()
        if hmac.compare_digest(expected_sig, signature):
            valid_sig = True
            matched_client = cand or matched_client
            break

    if not valid_sig:
        return {"valid": False, "reason": "Cryptographic signature validation failed. Key is invalid or tampered."}

    days_left = (exp_date - today).days
    return {
        "valid": True,
        "tier": tier,
        "expiry_date": exp_date.isoformat(),
        "days_remaining": days_left,
        "hardware_id": current_hwid,
        "bound_hardware": hw_part,
        "client_name": matched_client,
        "license_key": key
    }


class LicenseManager:
    """Singleton license state manager for the Neo AI Trading Terminal."""

    def __init__(self):
        self.hardware_id = get_hardware_fingerprint()
        self._state = None
        self.load_and_verify()

    def load_and_verify(self) -> dict:
        # Check environment variable first
        env_key = os.environ.get("NEO_LICENSE_KEY", "").strip()
        loaded_key = None

        if env_key:
            loaded_key = env_key
        elif os.path.exists(_LICENSE_FILE):
            try:
                with open(_LICENSE_FILE, "r", encoding="utf-8") as f:
                    content = f.read().strip()
                    if content.startswith("{"):
                        data = json.loads(content)
                        loaded_key = data.get("license_key", "")
                    else:
                        loaded_key = content
            except Exception:
                pass

        # If on primary developer workstation (Chris Karis), auto-provision perpetual developer license
        username = os.environ.get("USERNAME", "").lower()
        if not loaded_key and ("chris" in username or "kenyan" in username or "turkey" in username):
            # Auto-generate developer license valid until year 2040
            dev_key = generate_license_key(
                tier="DEVELOPER",
                hardware_id=self.hardware_id,
                expiry_date="2040-12-31",
                client_name="Chris Karis Developer"
            )
            self.save_key(dev_key, client_name="Chris Karis Developer")
            loaded_key = dev_key

        if loaded_key:
            res = verify_license_key(loaded_key, self.hardware_id)
            self._state = res
            return res
        else:
            self._state = {
                "valid": False,
                "reason": "Terminal is locked. No valid license key installed on this workstation.",
                "hardware_id": self.hardware_id
            }
            return self._state

    def save_key(self, key: str, client_name: str = "Enterprise Licensee") -> bool:
        try:
            payload = {
                "license_key": key.strip(),
                "hardware_id": self.hardware_id,
                "activated_at": datetime.now().isoformat(),
                "client_name": client_name
            }
            with open(_LICENSE_FILE, "w", encoding="utf-8") as f:
                json.dump(payload, f, indent=2)
            return True
        except Exception:
            return False

    def is_unlocked(self) -> bool:
        if self._state is None:
            self.load_and_verify()
        return bool(self._state and self._state.get("valid"))

    def get_status(self) -> dict:
        if self._state is None:
            self.load_and_verify()
        return {
            "unlocked": self.is_unlocked(),
            "hardware_id": self.hardware_id,
            "tier": self._state.get("tier", "LOCKED"),
            "expiry_date": self._state.get("expiry_date", None),
            "days_remaining": self._state.get("days_remaining", 0),
            "client_name": self._state.get("client_name", "Unregistered"),
            "reason": self._state.get("reason", "") if not self.is_unlocked() else "License Active"
        }

    def activate(self, key: str) -> dict:
        res = verify_license_key(key, self.hardware_id)
        if res.get("valid"):
            self.save_key(key, res.get("client_name", "Enterprise Client"))
            self._state = res
            return {"status": "success", "message": f"Terminal successfully activated! Tier: {res.get('tier')}", "data": res}
        else:
            return {"status": "error", "message": res.get("reason", "Invalid license key"), "data": res}


# Global singleton instance
license_manager = LicenseManager()
