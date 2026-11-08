"""
Surgical project-wide rebranding from Kronos -> Neo while preserving:
- Upstream HuggingFace Hub repository IDs (NeoQuasar/Kronos-*)
- Internal file/module/table/CSS identifiers so zero tests or DB tables break
- Supporting both 'neo-*' and 'kronos-*' model keys in /api/load-model
"""

import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def rebrand_app_py():
    p = ROOT / "webui" / "app.py"
    text = p.read_text(encoding="utf-8")

    # Add neo-mini, neo-small, neo-base aliases to AVAILABLE_MODELS while keeping kronos-* keys
    if "'neo-small':" not in text:
        text = text.replace(
            "AVAILABLE_MODELS = {\n    'kronos-mini': {",
            """AVAILABLE_MODELS = {
    'neo-mini': {
        'name': 'Neo-mini',
        'model_id': 'NeoQuasar/Kronos-mini',
        'tokenizer_id': 'NeoQuasar/Kronos-Tokenizer-2k',
        'context_length': 2048,
        'params': '4.1M',
        'description': 'Lightweight Neo model, suitable for high-speed CPU prediction'
    },
    'neo-small': {
        'name': 'Neo-small',
        'model_id': 'NeoQuasar/Kronos-small',
        'tokenizer_id': 'NeoQuasar/Kronos-Tokenizer-base',
        'context_length': 512,
        'params': '24.7M',
        'description': 'Small Neo foundation model, balanced performance and speed'
    },
    'neo-base': {
        'name': 'Neo-base',
        'model_id': 'NeoQuasar/Kronos-base',
        'tokenizer_id': 'NeoQuasar/Kronos-Tokenizer-base',
        'context_length': 512,
        'params': '102.3M',
        'description': 'Base Neo foundation model, provides superior prediction quality'
    },
    'kronos-mini': {""",
        )

    # Update display names inside kronos-* entries as well
    text = text.replace("'name': 'Kronos-mini'", "'name': 'Neo-mini'")
    text = text.replace("'name': 'Kronos-small'", "'name': 'Neo-small'")
    text = text.replace("'name': 'Kronos-base'", "'name': 'Neo-base'")
    text = text.replace("[Kronos Sentinel", "[Neo Sentinel")
    text = text.replace("Kronos Sentinel", "Neo Sentinel")
    text = text.replace("Starting Kronos Web UI", "Starting Neo AI Trading Terminal")
    text = text.replace("Kronos model loaded and available", "Neo model loaded and available")
    text = text.replace("'name': 'Kronos'", "'name': 'Neo'")

    # Add /showcase route if not present
    if "@app.route('/showcase')" not in text:
        showcase_route = """
@app.route('/showcase')
def showcase_website():
    showcase_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'showcase', 'index.html')
    if os.path.exists(showcase_path):
        with open(showcase_path, 'r', encoding='utf-8') as f:
            return f.read()
    return render_template('index.html')
"""
        text = text.replace("@app.route('/')\ndef index():", showcase_route + "\n@app.route('/')\ndef index():")

    p.write_text(text, encoding="utf-8")
    print("[Rebrand] Updated webui/app.py")


def rebrand_index_html():
    p = ROOT / "webui" / "templates" / "index.html"
    text = p.read_text(encoding="utf-8")

    replacements = [
        ("TradingView // KRONOS AI Autonomous Trading Terminal", "TradingView // NEO AI Autonomous Trading Terminal"),
        ('title="KRONOS AI Terminal">K</div>', 'title="NEO AI Terminal">N</div>'),
        ("<span>KRONOS AI ENGINE</span>", "<span>NEO AI ENGINE</span>"),
        ('<span class="btn-text">Kronos AI</span>', '<span class="btn-text">Neo AI</span>'),
        ("Kronos AI Foundation Models & Predictions", "Neo AI Foundation Models & Predictions"),
        ("Run Kronos AI 120-Step Forecast and Place Trade", "Run Neo AI 120-Step Forecast and Place Trade"),
        ("Open Kronos AI Foundation Studio", "Open Neo AI Foundation Studio"),
        ("Kronos Sentinel Autonomous Trading System", "Neo Sentinel Autonomous Trading System"),
        ("Kronos AI Forex Analysis", "Neo AI Market Analysis"),
        ("Kronos AI Models", "Neo AI Models"),
        ("★ Kronos AI 120-Step Autoregressive Horizon", "★ Neo AI 120-Step Autoregressive Horizon"),
        ("★ Kronos Quant Volatility Confidence Fan (±2σ)", "★ Neo Quant Volatility Confidence Fan (±2σ)"),
        ("★ Kronos AI Directional Signals & SL/TP Targets", "★ Neo AI Directional Signals & SL/TP Targets"),
        ("KRONOS AI", "NEO AI"),
        ("Kronos AI", "Neo AI"),
        ("Kronos Sentinel", "Neo Sentinel"),
        ("Kronos Quant", "Neo Quant"),
        ("Kronos Foundation", "Neo Foundation"),
        ("Kronos-mini", "Neo-mini"),
        ("Kronos-small", "Neo-small"),
        ("Kronos-base", "Neo-base"),
    ]
    for old, new in replacements:
        text = text.replace(old, new)

    p.write_text(text, encoding="utf-8")
    print("[Rebrand] Updated webui/templates/index.html")


def rebrand_other_files():
    targets = [
        ROOT / "webui" / "run.py",
        ROOT / "webui" / "start.bat",
        ROOT / "webui" / "start.ps1",
        ROOT / "webui" / "broker_alerts_bridge.py",
        ROOT / "webui" / "static" / "js" / "quant-hub.js",
        ROOT / "webui" / "static" / "js" / "algo-orders.js",
        ROOT / "webui" / "static" / "js" / "quant-risk.js",
        ROOT / "webui" / "static" / "js" / "dom-ladder.js",
        ROOT / "webui" / "static" / "js" / "multi-chart.js",
        ROOT / "webui" / "static" / "js" / "drawing-tools.js",
        ROOT / "README.md",
        ROOT / "pyproject.toml",
    ]
    for path in targets:
        if not path.exists():
            continue
        txt = path.read_text(encoding="utf-8")
        txt = txt.replace("KRONOS INSTITUTIONAL QUANT HUB", "NEO INSTITUTIONAL QUANT HUB")
        txt = txt.replace("KRONOS AI TERMINAL", "NEO AI TERMINAL")
        txt = txt.replace("Kronos AI Trading Terminal", "Neo AI Trading Terminal")
        txt = txt.replace("Kronos AI Financial Terminal", "Neo AI Financial Terminal")
        txt = txt.replace("Kronos Web UI", "Neo AI Trading Terminal")
        txt = txt.replace("Kronos: A Foundation Model", "Neo (Kronos Architecture): A Foundation Model")
        if path.name == "pyproject.toml":
            txt = txt.replace('description = "Kronos:', 'description = "Neo:')
        if path.name == "quant-hub.js":
            if "window.NeoQuantHub = window.KronosQuantHub;" not in txt:
                txt += "\nwindow.NeoQuantHub = window.KronosQuantHub;\n"
        path.write_text(txt, encoding="utf-8")
        print(f"[Rebrand] Updated {path.relative_to(ROOT)}")


if __name__ == "__main__":
    rebrand_app_py()
    rebrand_index_html()
    rebrand_other_files()
    print("[Rebrand] Project-wide Neo rebranding completed successfully.")
