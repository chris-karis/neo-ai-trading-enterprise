# MASTER SOFTWARE LICENSE AND SERVICE LEVEL AGREEMENT (EULA & SLA)
**Product**: Neo AI Autonomous Trading Terminal & Foundation Model  
**Proprietor & Licensor**: Chris Karis ("Licensor")  
**Effective Date**: 2026-11-08  
**Classification**: Proprietary Institutional Commercial Software  

---

## 1. GRANT OF CLOSED-SOURCE PROPRIETARY LICENSE
1.1 **Commercial License Grant**: Subject to payment of applicable enterprise fees and continuous compliance with this Agreement, Licensor grants to Licensee a non-exclusive, non-transferable, revocable license to install and execute the Neo AI Trading Terminal solely for internal institutional quantitative research and proprietary trading operations.  
1.2 **Hardware-Locked Workstations**: Each license key (`NEO-XXXX-XXXX-XXXX`) is cryptographically tied to the unique Hardware Fingerprint (`HWID`) of the authorized host machine or designated cluster node. Unauthorized execution on non-licensed hardware constitutes willful infringement of Licensor's intellectual property.  
1.3 **Source Code Sealing & Reverse Engineering Prohibition**: Licensee shall not decompile, disassemble, reverse engineer, extract weights, or reproduce the neural BSQ tokenization routines, autoregressive inference algorithms, or execution heuristics.

---

## 2. SERVICE LEVEL AGREEMENT (SLA) & AVAILABILITY
2.1 **Core Server Availability**: Licensor warrants that the local and containerized WebUI execution engine shall achieve 99.9% uptime, excluding scheduled broker maintenance and third-party WebSocket outages (Binance, Deriv, MT5).  
2.2 **High-Speed Database Persistence**: The dual-engine architecture guarantees zero-loss transaction journaling through SQLite Write-Ahead Logging (WAL) and synchronous PostgreSQL 18 ACID mirroring.  
2.3 **Model Checkpoints & Weights Updates**: Enterprise tier subscribers receive quarterly fine-tuned neural checkpoint updates covering newly emerged market volatility regimes and macro liquidity shifts.

---

## 3. RISK ALLOCATION & TRADING DISCLAIMER
3.1 **Autonomous Bot Operation**: Licensee acknowledges that financial markets carry inherent financial risks. Algorithmic orders, TWAP/VWAP slices, and Sentinel autopilot signals are probabilistic outputs based on autoregressive historical sequence modeling.  
3.2 **Emergency Kill Switch Obligation**: Licensee's designated risk officer is obligated to monitor real-time exposure and utilize the provided Master Emergency Kill Switch (`POST /api/emergency-stop`) during unforeseen black-swan events or extreme systemic illiquidity.  
3.3 **Limitation of Liability**: IN NO EVENT SHALL CHRIS KARIS OR ANY AFFILIATED CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES (INCLUDING LOSS OF CAPITAL, TRADING LOSSES, OR LOST PROFITS) ARISING FROM SOFTWARE EXECUTION OR BROKER SLIPPAGE.

---

## 4. SUPPORT TIERS & ESCALATION MATRIX

| Tier | Deployment | Support Response Time | Model Updates | Kill Switch & DB Sync |
| :--- | :--- | :--- | :--- | :--- |
| **Solo Desk Trader** | 1 Workstation (`HWID`) | 24 Business Hours | Semi-Annual | Included |
| **Enterprise Prop Desk** | Up to 10 Nodes (`HWID`) | 4 Business Hours | Quarterly | Included + Deriv/Binance Dedicated Bridge |
| **Institutional Hedge Fund** | Unlimited Cluster (`GLOBAL00`) | 1 Hour Dedicated (Telegram/Discord) | Monthly + Custom Fine-Tuning | Full PostgreSQL 18 Multi-Region + On-Premise Audit |

---

## 5. GOVERNING LAW & JURISDICTION
This Agreement shall be governed by and construed under international commercial intellectual property law. Any disputes arising hereunder shall be subject to confidential binding arbitration.

**Signed on behalf of Licensor:**  
*Chris Karis, Lead Quantitative Developer & Systems Architect*  
*Neo AI Autonomous Trading Enterprise*
