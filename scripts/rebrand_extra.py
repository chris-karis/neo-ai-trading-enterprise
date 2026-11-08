from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

extra_files = [
    ROOT / "webui" / "database.py",
    ROOT / "webui" / "institutional_routes.py",
    ROOT / "webui" / "real_market_engine.py",
    ROOT / "webui" / "market_data.py",
    ROOT / "finetune" / "config.py",
    ROOT / "finetune" / "train_predictor.py",
    ROOT / "finetune" / "train_tokenizer.py",
    ROOT / "finetune_csv" / "config_loader.py",
    ROOT / "finetune_csv" / "finetune_base_model.py",
    ROOT / "examples" / "prediction_example.py",
    ROOT / "examples" / "prediction_wo_vol_example.py",
    ROOT / "examples" / "prediction_batch_example.py",
    ROOT / "examples" / "prediction_cn_markets_day.py",
]

for p in extra_files:
    if not p.exists():
        continue
    txt = p.read_text(encoding="utf-8")
    txt = txt.replace("Kronos Institutional", "Neo Institutional")
    txt = txt.replace("Kronos AI", "Neo AI")
    if p.name == "database.py" and "NeoDatabase = KronosDatabase" not in txt:
        txt += "\nNeoDatabase = KronosDatabase\n"
    p.write_text(txt, encoding="utf-8")
    print(f"[Rebrand Extra] Updated {p.relative_to(ROOT)}")
