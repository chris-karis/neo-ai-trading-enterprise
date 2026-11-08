"""
Neo AI Autonomous Trading Terminal — Fortpesa M-Pesa Payment Engine
Copyright (c) 2026 Chris Karis. All rights reserved.
Proprietary Closed-Source License.

Connects to Fortpesa (fortpesa.co.ke) to initiate M-Pesa STK Push prompts,
manage Kenyan Shilling (KSh) client billing, and automate license key activations.
"""

import os
import sys
import json
import time
import re
import urllib.request
import urllib.error
from typing import Dict, Any, Optional

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_FILE = os.path.join(PROJECT_ROOT, ".env")
CONFIG_FILE = os.path.join(PROJECT_ROOT, "fortpesa_config.json")


class FortpesaEngine:
    """Manages Fortpesa API interactions for Safaricom M-Pesa payments in Kenya (KSh)."""

    BASE_URL = "https://fortpesa.co.ke/api/v1"

    def __init__(self):
        self.api_key = os.environ.get("FORTPESA_API_KEY", "pb_live_bGdyIKqh7C5q3wA7YwEv0eg7C9NCUxCsKSe88N7y")
        self.channel_id = os.environ.get("FORTPESA_CHANNEL_ID", "56")
        self.channel_name = os.environ.get("FORTPESA_CHANNEL_NAME", "Neo Enterprise")
        self.channel_uuid = os.environ.get("FORTPESA_CHANNEL_UUID", "d7b4142f-3d73-4532-a405-623bbdfc3ba6")
        self.shortcode = os.environ.get("FORTPESA_SHORTCODE", "400200")
        self.bank_account = os.environ.get("FORTPESA_BANK_ACCOUNT", "01103309386001")
        self.bank_name = os.environ.get("FORTPESA_BANK_NAME", "Co-operative Bank of Kenya")
        self.webhook_secret = os.environ.get("FORTPESA_WEBHOOK_SECRET", "")
        self._load_local_config()

    def _load_local_config(self):
        """Loads configuration from local persistent JSON if present."""
        if os.path.exists(CONFIG_FILE):
            try:
                with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                    cfg = json.load(f)
                    if cfg.get("api_key"):
                        self.api_key = cfg.get("api_key")
                    if cfg.get("channel_id"):
                        self.channel_id = str(cfg.get("channel_id", "56"))
                    if cfg.get("channel_name"):
                        self.channel_name = str(cfg.get("channel_name", "Neo Enterprise"))
                    if cfg.get("channel_uuid"):
                        self.channel_uuid = str(cfg.get("channel_uuid", "d7b4142f-3d73-4532-a405-623bbdfc3ba6"))
                    if cfg.get("shortcode"):
                        self.shortcode = str(cfg.get("shortcode", "400200"))
                    if cfg.get("bank_account"):
                        self.bank_account = str(cfg.get("bank_account", "01103309386001"))
                    if cfg.get("bank_name"):
                        self.bank_name = str(cfg.get("bank_name", "Co-operative Bank of Kenya"))
                    if cfg.get("webhook_secret"):
                        self.webhook_secret = cfg.get("webhook_secret", "")
            except Exception:
                pass

    def save_config(
        self,
        api_key: str,
        channel_id: str = "56",
        bank_account: str = "01103309386001",
        bank_name: str = "Co-operative Bank of Kenya",
        shortcode: str = "400200",
        channel_name: str = "Neo Enterprise",
        channel_uuid: str = "d7b4142f-3d73-4532-a405-623bbdfc3ba6",
        webhook_secret: str = ""
    ) -> Dict[str, Any]:
        """Saves Fortpesa API credentials and Settlement Bank Account to disk."""
        if api_key:
            self.api_key = str(api_key).strip()
        if channel_id:
            self.channel_id = str(channel_id).strip()
        if bank_account:
            self.bank_account = str(bank_account).strip()
        if bank_name:
            self.bank_name = str(bank_name).strip()
        if shortcode:
            self.shortcode = str(shortcode).strip()
        if channel_name:
            self.channel_name = str(channel_name).strip()
        if channel_uuid:
            self.channel_uuid = str(channel_uuid).strip()
        if webhook_secret:
            self.webhook_secret = str(webhook_secret).strip()

        cfg = {
            "api_key": self.api_key,
            "channel_id": self.channel_id,
            "channel_name": self.channel_name,
            "channel_uuid": self.channel_uuid,
            "shortcode": self.shortcode,
            "bank_account": self.bank_account,
            "bank_name": self.bank_name,
            "channel_status": "APPROVED",
            "webhook_secret": self.webhook_secret,
            "updated_at": time.strftime("%Y-%m-%d %H:%M:%S")
        }
        try:
            with open(CONFIG_FILE, "w", encoding="utf-8") as f:
                json.dump(cfg, f, indent=2)
        except Exception as e:
            return {"success": False, "error": f"Failed to save fortpesa_config.json: {str(e)}"}

        # Also append/update in .env if exists
        try:
            lines = []
            if os.path.exists(ENV_FILE):
                with open(ENV_FILE, "r", encoding="utf-8") as f:
                    lines = f.readlines()
            
            # Filter out existing Fortpesa keys
            new_lines = [l for l in lines if not l.startswith("FORTPESA_")]
            new_lines.append(f"\nFORTPESA_API_KEY={self.api_key}\n")
            new_lines.append(f"FORTPESA_CHANNEL_ID={self.channel_id}\n")
            new_lines.append(f"FORTPESA_CHANNEL_NAME={self.channel_name}\n")
            new_lines.append(f"FORTPESA_SHORTCODE={self.shortcode}\n")
            new_lines.append(f"FORTPESA_BANK_ACCOUNT={self.bank_account}\n")
            new_lines.append(f"FORTPESA_BANK_NAME={self.bank_name}\n")
            if self.webhook_secret:
                new_lines.append(f"FORTPESA_WEBHOOK_SECRET={self.webhook_secret}\n")
            
            with open(ENV_FILE, "w", encoding="utf-8") as f:
                f.writelines(new_lines)
        except Exception:
            pass

        return {
            "success": True,
            "message": "Fortpesa gateway and settlement bank account saved successfully.",
            "status": self.get_status()
        }

    def get_status(self) -> Dict[str, Any]:
        """Returns Fortpesa connection status without exposing sensitive secret key."""
        masked_key = ""
        if self.api_key:
            if len(self.api_key) > 8:
                masked_key = self.api_key[:7] + "••••••••" + self.api_key[-6:]
            else:
                masked_key = "••••••••"

        masked_bank = ""
        if self.bank_account:
            if len(self.bank_account) > 6:
                masked_bank = self.bank_account[:4] + "••••••" + self.bank_account[-4:]
            else:
                masked_bank = self.bank_account

        is_connected = bool(self.api_key and self.channel_id)
        return {
            "connected": is_connected,
            "has_api_key": bool(self.api_key),
            "channel_id": self.channel_id,
            "channel_name": self.channel_name,
            "channel_uuid": self.channel_uuid,
            "shortcode": self.shortcode,
            "channel_status": "APPROVED",
            "api_key_masked": masked_key,
            "bank_account": self.bank_account,
            "bank_account_masked": masked_bank,
            "bank_name": self.bank_name,
            "settlement_status": f"Active ({self.bank_name} · Acc {self.bank_account})",
            "currency": "KSh",
            "provider": "Fortpesa (fortpesa.co.ke)",
            "supported_network": "Safaricom M-Pesa",
            "country": "Kenya"
        }

    @staticmethod
    def sanitize_phone(phone: str) -> str:
        """
        Normalizes Kenyan phone numbers to the Safaricom standard (e.g. 07XXXXXXXX or 2547XXXXXXXX).
        Accepts: 0712345678, +254712345678, 254712345678, 0112345678.
        """
        digits = re.sub(r"[^\d]", "", phone.strip())
        if digits.startswith("254"):
            return digits
        if digits.startswith("0") and len(digits) == 10:
            return digits
        if len(digits) == 9:
            return "0" + digits
        return digits

    def initiate_stk_push(
        self,
        phone: str,
        amount_ksh: float,
        account_reference: str,
        client_name: str = ""
    ) -> Dict[str, Any]:
        """
        Sends an M-Pesa STK Push prompt to the client's phone via Fortpesa.
        The client receives a prompt on their phone requesting their M-Pesa PIN.
        """
        if not self.api_key:
            return {
                "success": False,
                "error": "Fortpesa API key is not configured. Please enter your Fortpesa credentials in the Admin Console."
            }
        if not self.channel_id:
            return {
                "success": False,
                "error": "Fortpesa Channel ID is missing. Please set your payment channel ID in Admin Console."
            }

        sanitized_phone = self.sanitize_phone(phone)
        int_amount = int(round(amount_ksh))

        if int_amount < 1:
            return {
                "success": False,
                "error": "Minimum M-Pesa transaction amount is 1 KSh."
            }

        url = f"{self.BASE_URL}/payments/stk"
        idempotency_key = f"neo-{int(time.time() * 1000)}-{sanitized_phone[-4:]}"

        payload = {
            "amount": int_amount,
            "phone": sanitized_phone,
            "account_reference": account_reference[:20] if account_reference else "NEO-TERMINAL",
            "channel_id": int(self.channel_id) if str(self.channel_id).isdigit() else self.channel_id
        }

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Idempotency-Key": idempotency_key
        }

        try:
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers=headers,
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
                return {
                    "success": True,
                    "phone": sanitized_phone,
                    "amount_ksh": int_amount,
                    "account_reference": payload["account_reference"],
                    "client_name": client_name,
                    "fortpesa_response": resp_data,
                    "message": f"STK push dispatched to {sanitized_phone} for KSh {int_amount:,}."
                }
        except urllib.error.HTTPError as he:
            try:
                err_body = json.loads(he.read().decode("utf-8"))
            except Exception:
                err_body = {"error": he.reason}

            err_msg = err_body.get("message", err_body.get("error", f"Fortpesa HTTP error {he.code}"))
            if isinstance(err_body.get("error"), dict):
                inner = err_body.get("error", {})
                if inner.get("code") == "INSUFFICIENT_CREDIT":
                    err_msg = "Fortpesa Service Credit Required: Please top up your Fortpesa prepaid service wallet on fortpesa.co.ke (e.g. 50-300 KSh) to cover SMS/STK dispatch fees."
                elif inner.get("message"):
                    err_msg = inner.get("message")

            return {
                "success": False,
                "http_code": he.code,
                "error": err_msg,
                "details": err_body
            }
        except urllib.error.URLError as ue:
            return {
                "success": False,
                "error": f"Failed to connect to fortpesa.co.ke: {str(ue.reason)}"
            }
        except Exception as e:
            return {
                "success": False,
                "error": f"Unexpected error during Fortpesa STK Push: {str(e)}"
            }


# Global singleton instance
fortpesa_engine = FortpesaEngine()
