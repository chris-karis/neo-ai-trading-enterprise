import os
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
import pandas as pd
import torch

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from model.kronos import (
    Kronos,
    KronosPredictor,
    KronosTokenizer,
    auto_regressive_inference,
    sample_from_logits,
    top_k_top_p_filtering,
)
from model.module import (
    BinarySphericalQuantizer,
    DifferentiableEntropyFunction,
    FixedEmbedding,
    LayerKVCache,
    MultiHeadAttentionWithRoPE,
    MultiHeadCrossAttentionWithRoPE,
)


def _create_tiny_kronos():
    tokenizer = KronosTokenizer(
        d_in=6,
        d_model=16,
        n_heads=2,
        ff_dim=32,
        n_enc_layers=1,
        n_dec_layers=1,
        ffn_dropout_p=0.1,
        attn_dropout_p=0.1,
        resid_dropout_p=0.1,
        s1_bits=4,
        s2_bits=4,
        beta=0.05,
        gamma0=0.1,
        gamma=0.1,
        zeta=0.1,
        group_size=2,
    )
    model = Kronos(
        s1_bits=4,
        s2_bits=4,
        n_layers=2,
        d_model=16,
        n_heads=2,
        ff_dim=32,
        ffn_dropout_p=0.1,
        attn_dropout_p=0.1,
        resid_dropout_p=0.1,
        token_dropout_p=0.1,
        learn_te=False,
    )
    return tokenizer, model


class TestKronosComplete(unittest.TestCase):
    def test_differentiable_entropy_backward_four_outputs(self):
        z = torch.where(torch.randn(2, 4, 4) >= 0, 1.0, -1.0).requires_grad_(True)
        basis = 2 ** torch.arange(3, -1, -1, dtype=torch.float32)
        H = DifferentiableEntropyFunction.apply(z, basis, 4, 1e-4)
        H.backward()
        self.assertIsNotNone(z.grad)
        self.assertEqual(z.grad.shape, z.shape)

    def test_fixed_embedding_frozen_parameters(self):
        emb = FixedEmbedding(c_in=64, d_model=16)
        self.assertFalse(emb.emb.weight.requires_grad)

    def test_top_k_and_top_p_compose_together(self):
        logits = torch.tensor([[10.0, 9.0, 8.0, 1.0, 0.0]])
        filtered = top_k_top_p_filtering(logits.clone(), top_k=3, top_p=0.5)
        finite_count = int(torch.isfinite(filtered).sum().item())
        self.assertTrue(1 <= finite_count <= 2)

    def test_decode_s2_cross_attention_attends_all_context_keys(self):
        cross_attn = MultiHeadCrossAttentionWithRoPE(d_model=16, n_heads=2, attn_dropout_p=0.0, resid_dropout_p=0.0)
        cross_attn.eval()
        query = torch.randn(1, 1, 16)
        key_prefix = torch.randn(1, 5, 16)
        key_tail_a = torch.randn(1, 5, 16)
        key_tail_b = torch.randn(1, 5, 16)

        k1 = torch.cat([key_prefix, key_tail_a], dim=1)
        k2 = torch.cat([key_prefix, key_tail_b], dim=1)
        out1 = cross_attn(query, k1, k1)
        out2 = cross_attn(query, k2, k2)
        self.assertFalse(torch.allclose(out1, out2))

    def test_kv_cache_incremental_matches_full_sequence_s1_logits(self):
        _, model = _create_tiny_kronos()
        model.eval()
        s1_ids = torch.randint(0, 16, (2, 8))
        s2_ids = torch.randint(0, 16, (2, 8))
        stamp = torch.zeros(2, 8, 5)

        with torch.no_grad():
            full_logits, full_ctx = model.decode_s1(s1_ids, s2_ids, stamp=stamp)

            kv_caches = [LayerKVCache() for _ in range(model.n_layers)]
            _, _ = model.decode_s1(s1_ids[:, :-1], s2_ids[:, :-1], stamp=stamp[:, :-1, :], kv_caches=kv_caches)
            step_logits, step_ctx = model.decode_s1(
                s1_ids[:, -1:], s2_ids[:, -1:], stamp=stamp[:, -1:, :], kv_caches=kv_caches
            )

        self.assertTrue(torch.allclose(full_logits[:, -1:, :], step_logits, atol=1e-5))
        self.assertTrue(torch.allclose(full_ctx[:, -1:, :], step_ctx, atol=1e-5))

    def test_predictor_eval_mode_and_return_distribution(self):
        tokenizer, model = _create_tiny_kronos()
        predictor = KronosPredictor(model, tokenizer, device="cpu", max_context=64)
        self.assertFalse(predictor.model.training)
        self.assertFalse(predictor.tokenizer.training)

        n = 32
        pred_len = 6
        ts = pd.date_range("2025-01-01", periods=n + pred_len, freq="5min")
        df = pd.DataFrame(
            {
                "open": np.linspace(100.0, 105.0, n),
                "high": np.linspace(101.0, 106.0, n),
                "low": np.linspace(99.0, 104.0, n),
                "close": np.linspace(100.5, 105.5, n),
                "volume": np.linspace(1000.0, 1500.0, n),
                "amount": np.linspace(100000.0, 150000.0, n),
            }
        )
        pred_df, dist = predictor.predict(
            df=df,
            x_timestamp=pd.Series(ts[:n]),
            y_timestamp=pd.Series(ts[n:]),
            pred_len=pred_len,
            T=0.8,
            top_p=0.9,
            sample_count=3,
            verbose=False,
            return_distribution=True,
        )
        self.assertEqual(len(pred_df), pred_len)
        self.assertEqual(dist["samples"].shape, (3, pred_len, 6))
        self.assertIn("p10", dist)
        self.assertIn("p50", dist)
        self.assertIn("p90", dist)
        self.assertEqual(len(dist["p50"]), pred_len)

    def test_custom_kline_dataset_no_future_leakage(self):
        sys.path.insert(0, str(ROOT_DIR / "finetune_csv"))
        from finetune_csv.finetune_base_model import CustomKlineDataset

        with tempfile.TemporaryDirectory() as tmpdir:
            csv_a = os.path.join(tmpdir, "a.csv")
            csv_b = os.path.join(tmpdir, "b.csv")
            n = 150
            ts = pd.date_range("2025-01-01", periods=n, freq="5min")
            base_df = pd.DataFrame(
                {
                    "timestamps": ts,
                    "open": np.linspace(10.0, 20.0, n),
                    "high": np.linspace(11.0, 21.0, n),
                    "low": np.linspace(9.0, 19.0, n),
                    "close": np.linspace(10.5, 20.5, n),
                    "volume": np.ones(n) * 100.0,
                    "amount": np.ones(n) * 1000.0,
                }
            )
            base_df.to_csv(csv_a, index=False)

            spiked_df = base_df.copy()
            spiked_df.loc[50:, ["open", "high", "low", "close"]] *= 1000.0
            spiked_df.to_csv(csv_b, index=False)

            ds_a = CustomKlineDataset(
                csv_a, data_type="val", lookback_window=40, predict_window=10, train_ratio=0.0, val_ratio=1.0, test_ratio=0.0
            )
            ds_b = CustomKlineDataset(
                csv_b, data_type="val", lookback_window=40, predict_window=10, train_ratio=0.0, val_ratio=1.0, test_ratio=0.0
            )

            x_a, _ = ds_a[0]
            x_b, _ = ds_b[0]
            self.assertTrue(torch.allclose(x_a[:40], x_b[:40], atol=1e-5))

    def test_webui_and_institutional_endpoints(self):
        from webui.app import app

        client = app.test_client()

        # 1. Home page & static JS assets
        r_home = client.get("/")
        self.assertEqual(r_home.status_code, 200)
        for js_file in (
            "drawing-tools.js",
            "multi-chart.js",
            "dom-ladder.js",
            "algo-orders.js",
            "quant-risk.js",
            "quant-hub.js",
            "indicators.worker.js",
        ):
            r_js = client.get(f"/static/js/{js_file}")
            self.assertEqual(r_js.status_code, 200)

        # 2. Data files & load-data
        r_files = client.get("/api/data-files")
        self.assertEqual(r_files.status_code, 200)
        files_list = r_files.get_json()
        self.assertTrue(isinstance(files_list, list) and len(files_list) >= 1)

        r_load = client.post("/api/load-data", json={"file_path": files_list[0]["path"]})
        self.assertEqual(r_load.status_code, 200)
        self.assertTrue(r_load.get_json()["success"])

        # 3. Market catalog & live candles across asset classes
        r_cat = client.get("/api/market/catalog")
        self.assertEqual(r_cat.status_code, 200)
        cat_data = r_cat.get_json()
        self.assertTrue(cat_data["success"])
        self.assertIn("forex_majors", cat_data["catalog"])
        self.assertIn("synthetics_deriv", cat_data["catalog"])

        for sym in ("R_100", "EURUSD", "GOLD", "600519"):
            r_klines = client.get(f"/api/live/binance-klines?symbol={sym}&interval=5m&limit=60")
            self.assertEqual(r_klines.status_code, 200)
            kd = r_klines.get_json()
            self.assertTrue(kd["success"])
            self.assertGreaterEqual(len(kd["candles"]), 30)

        # 4. Kelly Criterion & Monte Carlo Risk Lab
        r_kelly = client.post(
            "/api/risk/kelly-calculator",
            json={"symbol": "BTCUSDT", "win_rate": 0.58, "payoff_ratio": 1.8, "capital": 10000, "fraction": 0.5},
        )
        self.assertEqual(r_kelly.status_code, 200)
        kelly_json = r_kelly.get_json()
        self.assertTrue(kelly_json["success"])
        self.assertGreater(kelly_json["full_kelly_pct"], 0)
        self.assertIn("risk_dollar", kelly_json)

        r_mc = client.post(
            "/api/risk/monte-carlo",
            json={
                "starting_equity": 10000,
                "win_rate": 0.58,
                "payoff_ratio": 1.8,
                "risk_pct": 0.02,
                "num_trades": 50,
                "num_sims": 200,
            },
        )
        self.assertEqual(r_mc.status_code, 200)
        mc_json = r_mc.get_json()
        self.assertTrue(mc_json["success"])
        self.assertIn("percentiles", mc_json)
        self.assertIn("stats", mc_json)
        self.assertEqual(len(mc_json["percentiles"]["p50"]), 51)

        # 5. DOM Ladder
        r_dom = client.get("/api/market/depth/EURUSD")
        self.assertEqual(r_dom.status_code, 200)
        dom_json = r_dom.get_json()
        self.assertTrue(dom_json["success"])
        self.assertGreater(len(dom_json["bids"]), 0)
        self.assertIn("cum_size", dom_json["bids"][0])
        self.assertIn("volume_profile", dom_json)

        # 6. Algorithmic Orders lifecycle & Portfolio routing
        r_algo_post = client.post(
            "/api/orders/algo",
            json={"symbol": "BTCUSDT", "side": "BUY", "algo_type": "TWAP", "total_lots": 1.2, "duration_min": 10, "slices": 4},
        )
        self.assertEqual(r_algo_post.status_code, 200)
        order_id = r_algo_post.get_json()["order"]["order_id"]

        r_algo_get = client.get("/api/orders/algo")
        self.assertEqual(r_algo_get.status_code, 200)
        self.assertTrue(any(o["order_id"] == order_id for o in r_algo_get.get_json()["active_orders"]))

        # Verify algo slice routed into portfolio state
        r_state = client.get("/api/trading/state")
        self.assertEqual(r_state.status_code, 200)
        state_json = r_state.get_json()
        self.assertTrue(any(p.get("symbol") == "BTCUSDT" for p in state_json.get("positions", [])))

        r_algo_cancel = client.post("/api/orders/algo/cancel", json={"order_id": order_id})
        self.assertEqual(r_algo_cancel.status_code, 200)
        self.assertTrue(r_algo_cancel.get_json()["success"])

        # 7. Walk-forward Backtest & Finetune Jobs
        r_bt = client.post(
            "/api/institutional/backtest/walk-forward",
            json={"symbol": "R_100", "interval": "5m", "initial_capital": 10000, "fee_bps": 5, "slippage_bps": 2, "horizon": 4},
        )
        self.assertEqual(r_bt.status_code, 200)
        bt_json = r_bt.get_json()
        self.assertTrue(bt_json["success"])
        self.assertIn("sharpe_ratio", bt_json["metrics"])
        self.assertIn("profit_factor", bt_json["metrics"])

        r_ft = client.post("/api/institutional/finetune/jobs", json={"epochs": 1, "lookback_window": 32, "predict_window": 8})
        self.assertEqual(r_ft.status_code, 200)
        ft_job = r_ft.get_json()["job"]
        self.assertTrue(ft_job["leak_free_normalization"])
        self.assertIn(ft_job["status"], ("QUEUED", "RUNNING", "COMPLETED"))

        # 8. Database Engine Status & Global Multi-Asset Alpha Scanner
        r_db = client.get("/api/db/status")
        self.assertEqual(r_db.status_code, 200)
        db_json = r_db.get_json()
        self.assertTrue(db_json["success"])
        self.assertIn("tables", db_json)
        self.assertGreaterEqual(db_json["tables"]["algo_orders"], 1)

        r_scan = client.get("/api/institutional/alpha-scanner?timeframe=15m")
        self.assertEqual(r_scan.status_code, 200)
        scan_json = r_scan.get_json()
        self.assertTrue(scan_json["success"])
        self.assertGreaterEqual(scan_json["scanned_count"], 10)
        self.assertGreater(len(scan_json["top_opportunities"]), 0)
        top_opp = scan_json["top_opportunities"][0]
        self.assertIn("alpha_score", top_opp)
        self.assertIn("kelly_lots", top_opp)
        self.assertIn("stop_loss", top_opp)
        self.assertIn("take_profit", top_opp)

        # 9. Broker & Mobile Alerts Bridge + 1-Click Alpha Signal Execution
        r_brk = client.get("/api/institutional/broker-alerts/config")
        self.assertEqual(r_brk.status_code, 200)
        self.assertTrue(r_brk.get_json()["success"])

        r_alt = client.post("/api/institutional/alerts/test", json={"symbol": "BTCUSDT"})
        self.assertEqual(r_alt.status_code, 200)
        self.assertTrue(r_alt.get_json()["success"])

        r_exec = client.post(
            "/api/institutional/execute-signal",
            json={
                "symbol": top_opp["symbol"],
                "side": top_opp["side"],
                "lots": top_opp["kelly_lots"],
                "entry_price": top_opp["entry_price"],
                "stop_loss": top_opp["stop_loss"],
                "take_profit": top_opp["take_profit"],
                "confidence": top_opp["confidence"],
            },
        )
        self.assertEqual(r_exec.status_code, 200)
        exec_json = r_exec.get_json()
        self.assertTrue(exec_json["success"])
        self.assertEqual(exec_json["position"]["symbol"], top_opp["symbol"])

        # 10. Neo Rebranding, Showcase Website & 60-Page PDF/DOCX Documentation
        from model.neo import Neo, NeoPredictor, NeoTokenizer
        self.assertIs(Neo, Kronos)
        self.assertIs(NeoTokenizer, KronosTokenizer)
        self.assertIs(NeoPredictor, KronosPredictor)

        r_showcase = client.get("/showcase")
        self.assertEqual(r_showcase.status_code, 200)
        self.assertIn(b"NEO TERMINAL", r_showcase.data)

        r_pdf = client.get("/docs/Neo_AI_Trading_Terminal_Complete_Manual.pdf")
        self.assertEqual(r_pdf.status_code, 200)
        self.assertGreater(len(r_pdf.data), 500000)

        r_docx = client.get("/docs/Neo_AI_Trading_Terminal_Complete_Manual.docx")
        self.assertEqual(r_docx.status_code, 200)
        self.assertGreater(len(r_docx.data), 10000)


if __name__ == "__main__":
    unittest.main(verbosity=2)
