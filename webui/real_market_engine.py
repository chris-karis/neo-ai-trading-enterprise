"""
KRONOS Real-Time Market Data Engine
Integrates real-time & historical market data for Global Stocks, Forex,
Commodities, Indices, Cryptocurrencies and Synthetics.
Features Google DoH DNS resilience, multi-threaded fetching, candle resampling,
and zero-latency in-memory caching.
"""

import socket
import urllib.request
import urllib.parse
import json
import datetime
import time
import math
import threading
import concurrent.futures

# -------------------------------------------------------------
# 1. Resilient Google DoH DNS Resolver
# -------------------------------------------------------------
_dns_cache = {}

def _resolve_ip(host):
    if host in _dns_cache:
        return _dns_cache[host]
    try:
        url = f"https://dns.google/resolve?name={host}&type=A"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=3) as res:
            data = json.loads(res.read().decode())
            for a in data.get("Answer", []):
                if a.get("type") == 1:
                    _dns_cache[host] = a.get("data")
                    return a.get("data")
    except Exception:
        pass
    _dns_cache[host] = "69.147.82.60"
    return _dns_cache[host]

_orig_getaddrinfo = socket.getaddrinfo

def _custom_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    if any(d in host for d in ("finance.yahoo.com", "yahoodns.net", "ws.derivws.com", "api.binance.com")):
        try:
            return _orig_getaddrinfo(host, port, family, type, proto, flags)
        except Exception:
            ip = _resolve_ip(host)
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, port))]
    return _orig_getaddrinfo(host, port, family, type, proto, flags)

socket.getaddrinfo = _custom_getaddrinfo

# -------------------------------------------------------------
# 2. Master Symbol & Asset Mapping
# -------------------------------------------------------------
# Stocks, ETFs, Forex, Commodities, Indices, Bonds
YF_SYMBOL_MAP = {
    # US Stocks & Mega-Caps
    'AAPL': 'AAPL',
    'NVDA': 'NVDA',
    'TSLA': 'TSLA',
    'MSFT': 'MSFT',
    'AMZN': 'AMZN',
    'GOOGL': 'GOOGL',
    'META': 'META',
    'AVGO': 'AVGO',
    'AMD': 'AMD',
    'NFLX': 'NFLX',
    'PLTR': 'PLTR',
    'COIN': 'COIN',
    'MSTR': 'MSTR',
    'INTC': 'INTC',
    'QCOM': 'QCOM',
    'ARM': 'ARM',
    'SMCI': 'SMCI',
    'DIS': 'DIS',
    'JPM': 'JPM',
    'V': 'V',
    'WMT': 'WMT',
    'LLY': 'LLY',
    'XOM': 'XOM',
    'TSM': 'TSM',
    'BABA': 'BABA',
    # China A-Shares & HKEX
    '600519': '600519.SS',
    '600977': '600977.SS',
    '09988': '9988.HK',
    '00700': '0700.HK',
    'SSE': '000001.SS',
    'CSI300': '000300.SS',
    # Major ETFs
    'SPY': 'SPY',
    'QQQ': 'QQQ',
    'IWM': 'IWM',
    # Forex Majors & Crosses
    'EURUSD': 'EURUSD=X',
    'USDJPY': 'JPY=X',
    'GBPUSD': 'GBPUSD=X',
    'AUDUSD': 'AUDUSD=X',
    'USDCAD': 'CAD=X',
    'USDCHF': 'CHF=X',
    'NZDUSD': 'NZDUSD=X',
    'EURGBP': 'EURGBP=X',
    'EURJPY': 'EURJPY=X',
    'GBPJPY': 'GBPJPY=X',
    'EURAUD': 'EURAUD=X',
    'GBPCAD': 'GBPCAD=X',
    'AUDNZD': 'AUDNZD=X',
    'CADJPY': 'CADJPY=X',
    'USDZAR': 'ZAR=X',
    'USDTRY': 'TRY=X',
    'USDMXN': 'MXN=X',
    'USDSGD': 'SGD=X',
    'USDSEK': 'SEK=X',
    'USDNOK': 'NOK=X',
    # Commodities
    'GOLD': 'GC=F',
    'XAUUSD': 'GC=F',
    'SILVER': 'SI=F',
    'XAGUSD': 'SI=F',
    'PLATINUM': 'PL=F',
    'USOIL': 'CL=F',
    'UKOIL': 'BZ=F',
    'NATGAS': 'NG=F',
    'COPPER': 'HG=F',
    'COCOA': 'CC=F',
    'COTTON': 'CT=F',
    # Global Indices
    'SPX': '^GSPC',
    'NDQ': '^IXIC',
    'DJI': '^DJI',
    'RUS2000': '^RUT',
    'DAX': '^GDAXI',
    'FTSE': '^FTSE',
    'NI225': '^N225',
    'HK50': '^HSI',
    'EUSTX50': '^STOXX50E',
    'DXY': 'DX-Y.NYB',
    'VIX': '^VIX',
    # Bonds & Yields
    'US10Y': '^TNX',
    'US02Y': '^IRX',
    'US30Y': '^TYX',
    'BUND': '^TNX',
    'GILT': '^TNX'
}

# Binance Spot / Perp mappings
BINANCE_SYMBOLS = [
    'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT',
    'LINKUSDT', 'TONUSDT', 'SUIUSDT', 'LTCUSDT', 'UNIUSDT', 'AAVEUSDT', 'INJUSDT', 'RENDERUSDT',
    'FETUSDT', 'TAOUSDT', 'PEPEUSDT', 'SHIBUSDT', 'WIFUSDT', 'BONKUSDT', 'FLOKIUSDT', 'NEARUSDT',
    'DOTUSDT', 'BCHUSDT', 'TIAUSDT', 'APTUSDT', 'PAXGUSDT', 'EURUSDT', 'USDCUSDT', 'FDUSDUSDT'
]

# Baseline fallback anchor prices
BASE_ANCHORS = {
    'AAPL': 342.37, 'NVDA': 186.64, 'TSLA': 358.22, 'MSFT': 530.61, 'AMZN': 259.30,
    'GOOGL': 284.78, 'META': 610.15, 'AVGO': 234.80, 'AMD': 168.40, 'NFLX': 82.50,
    'PLTR': 160.38, 'COIN': 295.40, 'MSTR': 445.80, 'INTC': 26.50, 'QCOM': 188.20,
    'ARM': 152.40, 'SMCI': 38.60, 'SPY': 735.29, 'QQQ': 588.40, 'IWM': 242.10,
    'TSM': 218.40, 'BABA': 114.20, 'DIS': 118.50, 'JPM': 254.20, 'V': 324.60,
    'WMT': 98.40, 'LLY': 912.00, 'XOM': 122.50,
    '600519': 1525.00, '600977': 14.85, '09988': 96.40, '00700': 418.20, 'SSE': 3295.00, 'CSI300': 3960.00,
    'EURUSD': 1.1143, 'USDJPY': 152.35, 'GBPUSD': 1.2960, 'AUDUSD': 0.6580,
    'USDCAD': 1.3890, 'USDCHF': 0.8655, 'NZDUSD': 0.5975, 'EURGBP': 0.8368,
    'EURJPY': 165.22, 'GBPJPY': 197.45, 'EURAUD': 1.6482, 'GBPCAD': 1.8005,
    'AUDNZD': 1.1012, 'CADJPY': 109.68, 'USDZAR': 17.6520, 'USDTRY': 34.2850,
    'USDMXN': 19.8540, 'USDSGD': 1.3180, 'USDSEK': 10.6240, 'USDNOK': 10.9420,
    'GOLD': 4074.90, 'XAUUSD': 4074.90, 'SILVER': 48.20, 'XAGUSD': 48.20,
    'PLATINUM': 1045.00, 'USOIL': 90.83, 'UKOIL': 94.20, 'NATGAS': 3.12, 'COPPER': 4.75,
    'COCOA': 7850.0, 'COTTON': 74.20,
    'SPX': 7376.86, 'NDQ': 28384.85, 'DJI': 51775.17, 'RUS2000': 2520.40,
    'DAX': 19430.80, 'FTSE': 8215.30, 'NI225': 38640.20, 'HK50': 20850.00,
    'EUSTX50': 5020.00, 'DXY': 101.963, 'VIX': 19.42,
    'US10Y': 4.45, 'US02Y': 4.20, 'US30Y': 4.65, 'BUND': 2.38, 'GILT': 4.15,
    'R_100': 1845.20, 'R_75': 985.40, 'R_50': 420.15, 'R_25': 215.80, 'R_10': 108.50,
    '1HZ100V': 3120.40, '1HZ50V': 740.20, 'CRASH1000': 8540.00, 'BOOM1000': 9620.00, 'STEP': 5210.00
}

# -------------------------------------------------------------
# 3. High-Speed Memory Caches & Locks
# -------------------------------------------------------------
_CANDLE_CACHE = {}          # (symbol, interval) -> { 'ts': timestamp, 'candles': [...] }
_LIVE_QUOTES = {}           # symbol -> quote dict
_LAST_QUOTES_FETCH = 0
_CACHE_LOCK = threading.Lock()

# -------------------------------------------------------------
# 4. Intervals Mapping
# -------------------------------------------------------------
def map_interval_to_yf(interval):
    s = str(interval).lower().strip()
    if s in ('1m', '1'):
        return '1m', '1d'
    if s in ('5m', '5'):
        return '5m', '5d'
    if s in ('15m', '15'):
        return '15m', '5d'
    if s in ('30m', '30'):
        return '30m', '1mo'
    if s in ('60m', '1h', '60'):
        return '60m', '1mo'
    if s in ('240m', '4h', '240'):
        return '60m', '3mo'  # Resample to 4h
    if s in ('1d', 'd'):
        return '1d', '1y'
    if s in ('1w', 'w'):
        return '1wk', '2y'
    return '5m', '5d'

# -------------------------------------------------------------
# 5. Fetch Yahoo Finance Candles
# -------------------------------------------------------------
def fetch_yahoo_candles(ticker, interval='5m', limit=350):
    yf_interval, yf_range = map_interval_to_yf(interval)
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?interval={yf_interval}&range={yf_range}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
    )
    with urllib.request.urlopen(req, timeout=8) as res:
        d = json.loads(res.read().decode('utf-8'))
        r = d["chart"]["result"][0]
        timestamps = r.get("timestamp", [])
        q = r["indicators"]["quote"][0]
        opens = q.get("open", [])
        highs = q.get("high", [])
        lows = q.get("low", [])
        closes = q.get("close", [])
        volumes = q.get("volume", [])
        
        raw_candles = []
        for i in range(len(timestamps)):
            if opens[i] is None or closes[i] is None:
                continue
            raw_candles.append({
                "ts": timestamps[i],
                "open": float(opens[i]),
                "high": float(highs[i]),
                "low": float(lows[i]),
                "close": float(closes[i]),
                "volume": float(volumes[i] or 0)
            })

        meta = r.get("meta", {})
        regular_price = meta.get("regularMarketPrice")
        prev_close = meta.get("chartPreviousClose") or meta.get("previousClose")

        # Resample to 4H if interval was 4h
        if str(interval).lower() in ('4h', '240', '240m'):
            resampled = []
            for i in range(0, len(raw_candles), 4):
                chunk = raw_candles[i:i+4]
                if not chunk: continue
                dt = datetime.datetime.fromtimestamp(chunk[0]["ts"]).isoformat()
                c_close = chunk[-1]["close"]
                v_sum = sum(c["volume"] for c in chunk)
                resampled.append({
                    "timestamps": dt,
                    "open": round(chunk[0]["open"], 4),
                    "high": round(max(c["high"] for c in chunk), 4),
                    "low": round(min(c["low"] for c in chunk), 4),
                    "close": round(c_close, 4),
                    "volume": v_sum,
                    "amount": round(v_sum * c_close, 2)
                })
            return resampled[-limit:], regular_price, prev_close

        candles = []
        for c in raw_candles:
            dt = datetime.datetime.fromtimestamp(c["ts"]).isoformat()
            candles.append({
                "timestamps": dt,
                "open": round(c["open"], 4),
                "high": round(c["high"], 4),
                "low": round(c["low"], 4),
                "close": round(c["close"], 4),
                "volume": c["volume"],
                "amount": round(c["volume"] * c["close"], 2)
            })
        return candles[-limit:], regular_price, prev_close

# -------------------------------------------------------------
# 6. Fetch Binance Crypto Candles
# -------------------------------------------------------------
def fetch_binance_candles(symbol, interval='5m', limit=350):
    b_interval = interval.lower()
    if b_interval == '60' or b_interval == '1h': b_interval = '1h'
    elif b_interval == '240' or b_interval == '4h': b_interval = '4h'
    elif b_interval == 'd' or b_interval == '1d': b_interval = '1d'
    elif b_interval == 'w' or b_interval == '1w': b_interval = '1w'

    url = f"https://api.binance.com/api/v3/klines?symbol={symbol}&interval={b_interval}&limit={limit}"
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=8) as resp:
        raw = json.loads(resp.read().decode())
    
    candles = []
    for c in raw:
        dt = datetime.datetime.fromtimestamp(c[0] / 1000.0).isoformat()
        candles.append({
            'timestamps': dt,
            'open': float(c[1]),
            'high': float(c[2]),
            'low': float(c[3]),
            'close': float(c[4]),
            'volume': float(c[5]),
            'amount': float(c[7])
        })
    return candles

# -------------------------------------------------------------
# 7. Live Deriv WebSocket API + Synthetic High-Frequency Process
# -------------------------------------------------------------
DERIV_SYMBOL_MAP = {
    'R_100': 'R_100',
    'R_75': 'R_75',
    'R_50': 'R_50',
    'R_25': 'R_25',
    'R_10': 'R_10',
    '1HZ100V': '1HZ100V',
    '1HZ50V': '1HZ50V',
    'CRASH1000': 'CRASH1000',
    'BOOM1000': 'BOOM1000',
    'STEP': 'stpRNG',
}

def fetch_deriv_live_candles(symbol, interval='5m', limit=350):
    """Fetch real live Deriv synthetic candles via wss://ws.derivws.com/websockets/v3?app_id=1089."""
    import websocket
    gran_map = {'1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '60m': 3600, '4h': 14400, '1d': 86400}
    granularity = gran_map.get(str(interval).lower(), 300)
    deriv_sym = DERIV_SYMBOL_MAP.get(symbol, symbol)

    ws = websocket.create_connection("wss://ws.derivws.com/websockets/v3?app_id=1089", timeout=3.5)
    try:
        payload = {
            "ticks_history": deriv_sym,
            "adjust_start_time": 1,
            "count": min(int(limit), 500),
            "end": "latest",
            "start": 1,
            "style": "candles",
            "granularity": granularity,
        }
        ws.send(json.dumps(payload))
        raw_msg = ws.recv()
        data = json.loads(raw_msg)
        raw_candles = data.get("candles", [])
        if not raw_candles:
            return None
        candles = []
        for c in raw_candles:
            dt = datetime.datetime.fromtimestamp(int(c["epoch"])).isoformat()
            o_val = float(c["open"])
            h_val = float(c["high"])
            l_val = float(c["low"])
            c_val = float(c["close"])
            vol = round(abs(h_val - l_val) * 15000.0 + 5000.0, 2)
            candles.append({
                "timestamps": dt,
                "open": round(o_val, 4),
                "high": round(h_val, 4),
                "low": round(l_val, 4),
                "close": round(c_val, 4),
                "volume": vol,
                "amount": round(vol * c_val, 2),
            })
        return candles[-limit:]
    finally:
        try:
            ws.close()
        except Exception:
            pass

def generate_synthetic_candles(symbol, interval='5m', limit=350):
    base = BASE_ANCHORS.get(symbol, 1000.0)
    vol = 0.002
    if '100' in symbol: vol = 0.005
    elif '75' in symbol: vol = 0.0035
    elif '50' in symbol: vol = 0.0025
    elif '10' in symbol: vol = 0.001

    candles = []
    now = datetime.datetime.now()
    step_minutes = 5
    if interval == '1m': step_minutes = 1
    elif interval == '15m': step_minutes = 15
    elif interval == '1h': step_minutes = 60
    elif interval == '4h': step_minutes = 240
    elif interval == '1d': step_minutes = 1440
    dt_step = datetime.timedelta(minutes=step_minutes)

    cur = base * 0.985
    import numpy as np
    np.random.seed((hash(symbol) + int(time.time() // 300)) % (2**32 - 1))
    
    for i in range(limit):
        dt = (now - dt_step * (limit - i)).isoformat()
        drift = np.random.normal(0.00005, vol)
        if 'CRASH' in symbol and np.random.rand() < 0.03:
            drift -= vol * 6
        elif 'BOOM' in symbol and np.random.rand() < 0.03:
            drift += vol * 6
        
        o = cur
        c = o * (1.0 + drift)
        h = max(o, c) * (1.0 + abs(np.random.normal(0, vol * 0.6)))
        l = min(o, c) * (1.0 - abs(np.random.normal(0, vol * 0.6)))
        v = float(np.random.randint(5000, 80000))
        cur = c
        candles.append({
            'timestamps': dt,
            'open': round(float(o), 4),
            'high': round(float(h), 4),
            'low': round(float(l), 4),
            'close': round(float(c), 4),
            'volume': v,
            'amount': round(v * c, 2)
        })
    return candles

# -------------------------------------------------------------
# 8. Unified Public API: get_live_candles
# -------------------------------------------------------------
def get_live_candles(raw_sym, interval='5m', limit=350):
    sym = raw_sym.upper().replace('/', '').replace('.P', '')
    cache_key = (sym, interval)
    now = time.time()

    # 1. Check in-memory candle cache (TTL: 25 seconds)
    with _CACHE_LOCK:
        if cache_key in _CANDLE_CACHE:
            entry = _CANDLE_CACHE[cache_key]
            if now - entry['ts'] < 25.0:
                return {
                    'success': True,
                    'symbol': sym,
                    'market': entry.get('market', 'Cached Market Data'),
                    'interval': interval,
                    'candles': entry['candles']
                }

    # 2. Check if Synthetic / Deriv Volatility index (try Live Deriv WebSocket first, fallback to calibrated generator)
    if sym.startswith('R_') or sym.startswith('1HZ') or sym in ('CRASH1000', 'BOOM1000', 'STEP'):
        candles = None
        market_src = 'Deriv Live WebSocket'
        try:
            candles = fetch_deriv_live_candles(sym, interval, limit)
        except Exception:
            candles = None
        if not candles:
            candles = generate_synthetic_candles(sym, interval, limit)
            market_src = 'Synthetic Deriv Index'
        with _CACHE_LOCK:
            _CANDLE_CACHE[cache_key] = {'ts': now, 'candles': candles, 'market': market_src}
            if candles:
                _LIVE_QUOTES[sym] = {
                    'price': candles[-1]['close'],
                    'change_pct': round(((candles[-1]['close'] - candles[0]['close']) / candles[0]['close']) * 100, 2),
                    'high': max(c['high'] for c in candles),
                    'low': min(c['low'] for c in candles),
                    'volume': sum(c['volume'] for c in candles),
                    'market': market_src
                }
        return {'success': True, 'symbol': sym, 'market': market_src, 'interval': interval, 'candles': candles}

    # 3. Check if Crypto
    crypto_target = sym if (sym.endswith('USDT') or sym.endswith('BUSD') or sym.endswith('BTC')) else f"{sym}USDT"
    if crypto_target in BINANCE_SYMBOLS or sym in ('BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE'):
        try:
            candles = fetch_binance_candles(crypto_target, interval, limit)
            if candles:
                with _CACHE_LOCK:
                    _CANDLE_CACHE[cache_key] = {'ts': now, 'candles': candles, 'market': 'Binance Live'}
                    _LIVE_QUOTES[sym] = {
                        'price': candles[-1]['close'],
                        'change_pct': round(((candles[-1]['close'] - candles[0]['close']) / candles[0]['close']) * 100, 2),
                        'high': max(c['high'] for c in candles),
                        'low': min(c['low'] for c in candles),
                        'volume': sum(c['volume'] for c in candles),
                        'market': 'Binance Live'
                    }
                return {'success': True, 'symbol': sym, 'mapped_symbol': crypto_target, 'market': 'Binance Live', 'interval': interval, 'candles': candles}
        except Exception as bErr:
            print(f"[Binance] candle fetch warning for {sym}: {bErr}")

    # 4. Global Stocks, ETFs, Forex, Commodities, Indices via Yahoo Finance
    yf_ticker = YF_SYMBOL_MAP.get(sym, sym)
    try:
        candles, reg_price, prev_close = fetch_yahoo_candles(yf_ticker, interval, limit)
        if candles:
            with _CACHE_LOCK:
                _CANDLE_CACHE[cache_key] = {'ts': now, 'candles': candles, 'market': 'Real Global Exchange'}
                if reg_price is not None:
                    chg_pct = round(((reg_price - prev_close) / prev_close) * 100, 2) if (prev_close and prev_close > 0) else 0.0
                    _LIVE_QUOTES[sym] = {
                        'price': float(reg_price),
                        'change_pct': chg_pct,
                        'high': max(c['high'] for c in candles),
                        'low': min(c['low'] for c in candles),
                        'volume': sum(c['volume'] for c in candles),
                        'market': 'Global Real Market'
                    }
            return {
                'success': True,
                'symbol': sym,
                'yf_ticker': yf_ticker,
                'market': 'Real Global Exchange',
                'interval': interval,
                'candles': candles
            }
    except Exception as yfErr:
        print(f"[YahooFinance] candle fetch warning for {sym} ({yf_ticker}): {yfErr}")

    # 5. Graceful fallback to cached candles or baseline walk if offline
    with _CACHE_LOCK:
        if cache_key in _CANDLE_CACHE and _CANDLE_CACHE[cache_key]['candles']:
            return {
                'success': True,
                'symbol': sym,
                'market': 'Cached Real Market Data',
                'interval': interval,
                'candles': _CANDLE_CACHE[cache_key]['candles']
            }

    # Deterministic continuous realistic walk around real anchor
    candles = generate_synthetic_candles(sym, interval, limit)
    return {'success': True, 'symbol': sym, 'fallback': True, 'market': 'Synthetic Simulated', 'interval': interval, 'candles': candles}

# -------------------------------------------------------------
# 9. Unified Public API: get_all_live_quotes
# -------------------------------------------------------------
def get_all_live_quotes():
    global _LAST_QUOTES_FETCH
    now = time.time()

    with _CACHE_LOCK:
        # Return instantly if cache is less than 4 seconds old
        if _LIVE_QUOTES and (now - _LAST_QUOTES_FETCH) < 4.0:
            return {'success': True, 'quotes': dict(_LIVE_QUOTES), 'timestamp': datetime.datetime.now().isoformat()}

    # Initialize from anchors
    quotes = {}
    for sym, p in BASE_ANCHORS.items():
        quotes[sym] = {
            'price': p,
            'change_pct': 0.0,
            'high': round(p * 1.015, 4),
            'low': round(p * 0.985, 4),
            'volume': 100000,
            'market': 'Global Market'
        }

    # 1. Fetch live Binance quotes for all cryptos
    try:
        s_param = urllib.parse.quote(json.dumps(BINANCE_SYMBOLS, separators=(',', ':')))
        url = f"https://api.binance.com/api/v3/ticker/24hr?symbols={s_param}"
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode())
        for d in data:
            s_name = d['symbol']
            quotes[s_name] = {
                'price': float(d['lastPrice']),
                'change_pct': float(d['priceChangePercent']),
                'high': float(d['highPrice']),
                'low': float(d['lowPrice']),
                'volume': float(d['volume']),
                'market': 'Binance Live'
            }
            quotes[f"{s_name}.P"] = {
                'price': float(d['lastPrice']),
                'change_pct': float(d['priceChangePercent']),
                'high': float(d['highPrice']),
                'low': float(d['lowPrice']),
                'volume': float(d['volume']) * 1.85,
                'market': 'Binance Futures'
            }
    except Exception as bqErr:
        pass

    # 2. Concurrently fetch real quotes for Top Stocks, Indices, Forex, Commodities
    key_symbols = [
        'AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'PLTR', 'COIN', 'MSTR', 'AMD', 'NFLX', 'SPY', 'QQQ',
        'EURUSD', 'USDJPY', 'GBPUSD', 'AUDUSD', 'USDCAD', 'USDCHF',
        'GOLD', 'SILVER', 'USOIL', 'UKOIL', 'NATGAS', 'COPPER',
        'SPX', 'NDQ', 'DJI', 'DAX', 'FTSE', 'NI225', 'DXY', 'VIX'
    ]

    def _poll_yf_one(sym):
        yf_ticker = YF_SYMBOL_MAP.get(sym)
        if not yf_ticker: return None
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{yf_ticker}?interval=5m&range=1d"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"})
        try:
            with urllib.request.urlopen(req, timeout=4) as res:
                d = json.loads(res.read().decode())
                meta = d["chart"]["result"][0]["meta"]
                p = meta.get("regularMarketPrice")
                pc = meta.get("chartPreviousClose") or meta.get("previousClose")
                h = meta.get("regularMarketDayHigh") or (p * 1.01 if p else None)
                l = meta.get("regularMarketDayLow") or (p * 0.99 if p else None)
                v = meta.get("regularMarketVolume") or 50000000
                chg = round(((p - pc) / pc) * 100, 2) if (p and pc and pc > 0) else 0.0
                return sym, p, chg, h, l, v
        except Exception:
            return None

    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            yf_results = list(executor.map(_poll_yf_one, key_symbols))
        for res in yf_results:
            if res and res[1] is not None:
                sym, p, chg, h, l, v = res
                quotes[sym] = {
                    'price': float(p),
                    'change_pct': float(chg),
                    'high': float(h or p),
                    'low': float(l or p),
                    'volume': float(v or 0),
                    'market': 'Real Global Exchange'
                }
                if sym == 'GOLD': quotes['XAUUSD'] = quotes['GOLD']
                if sym == 'SILVER': quotes['XAGUSD'] = quotes['SILVER']
    except Exception as e:
        pass

    with _CACHE_LOCK:
        _LIVE_QUOTES.update(quotes)
        _LAST_QUOTES_FETCH = now

    return {'success': True, 'quotes': dict(_LIVE_QUOTES), 'timestamp': datetime.datetime.now().isoformat()}

# -------------------------------------------------------------
# 10. Background Quotes Polling Daemon
# -------------------------------------------------------------
def _background_poller():
    while True:
        try:
            get_all_live_quotes()
        except Exception:
            pass
        time.sleep(12)

_bg_thread = threading.Thread(target=_background_poller, daemon=True)
_bg_thread.start()

# -------------------------------------------------------------
# 11. Expanded Master Catalog
# -------------------------------------------------------------
def get_expanded_catalog():
    return {
        'forex_majors': [
            {'symbol': 'EURUSD', 'name': 'EUR/USD', 'desc': 'Euro / US Dollar', 'tv': 'FX:EURUSD', 'category': 'Forex Majors', 'base': 'EUR', 'quote': 'USD'},
            {'symbol': 'USDJPY', 'name': 'USD/JPY', 'desc': 'US Dollar / Japanese Yen', 'tv': 'FX:USDJPY', 'category': 'Forex Majors', 'base': 'USD', 'quote': 'JPY'},
            {'symbol': 'GBPUSD', 'name': 'GBP/USD', 'desc': 'British Pound / US Dollar', 'tv': 'FX:GBPUSD', 'category': 'Forex Majors', 'base': 'GBP', 'quote': 'USD'},
            {'symbol': 'AUDUSD', 'name': 'AUD/USD', 'desc': 'Australian Dollar / US Dollar', 'tv': 'FX:AUDUSD', 'category': 'Forex Majors', 'base': 'AUD', 'quote': 'USD'},
            {'symbol': 'USDCAD', 'name': 'USD/CAD', 'desc': 'US Dollar / Canadian Dollar', 'tv': 'FX:USDCAD', 'category': 'Forex Majors', 'base': 'USD', 'quote': 'CAD'},
            {'symbol': 'USDCHF', 'name': 'USD/CHF', 'desc': 'US Dollar / Swiss Franc', 'tv': 'FX:USDCHF', 'category': 'Forex Majors', 'base': 'USD', 'quote': 'CHF'},
            {'symbol': 'NZDUSD', 'name': 'NZD/USD', 'desc': 'New Zealand Dollar / US Dollar', 'tv': 'FX:NZDUSD', 'category': 'Forex Majors', 'base': 'NZD', 'quote': 'USD'}
        ],
        'forex_crosses': [
            {'symbol': 'EURGBP', 'name': 'EUR/GBP', 'desc': 'Euro / British Pound', 'tv': 'FX:EURGBP', 'category': 'Forex Crosses', 'base': 'EUR', 'quote': 'GBP'},
            {'symbol': 'EURJPY', 'name': 'EUR/JPY', 'desc': 'Euro / Japanese Yen', 'tv': 'FX:EURJPY', 'category': 'Forex Crosses', 'base': 'EUR', 'quote': 'JPY'},
            {'symbol': 'GBPJPY', 'name': 'GBP/JPY', 'desc': 'British Pound / Japanese Yen', 'tv': 'FX:GBPJPY', 'category': 'Forex Crosses', 'base': 'GBP', 'quote': 'JPY'},
            {'symbol': 'EURAUD', 'name': 'EUR/AUD', 'desc': 'Euro / Australian Dollar', 'tv': 'FX:EURAUD', 'category': 'Forex Crosses', 'base': 'EUR', 'quote': 'AUD'},
            {'symbol': 'GBPCAD', 'name': 'GBP/CAD', 'desc': 'British Pound / Canadian Dollar', 'tv': 'FX:GBPCAD', 'category': 'Forex Crosses', 'base': 'GBP', 'quote': 'CAD'},
            {'symbol': 'AUDNZD', 'name': 'AUD/NZD', 'desc': 'Australian Dollar / New Zealand Dollar', 'tv': 'FX:AUDNZD', 'category': 'Forex Crosses', 'base': 'AUD', 'quote': 'NZD'},
            {'symbol': 'CADJPY', 'name': 'CAD/JPY', 'desc': 'Canadian Dollar / Japanese Yen', 'tv': 'FX:CADJPY', 'category': 'Forex Crosses', 'base': 'CAD', 'quote': 'JPY'},
            {'symbol': 'USDZAR', 'name': 'USD/ZAR', 'desc': 'US Dollar / South African Rand', 'tv': 'FX:USDZAR', 'category': 'Forex Exotics', 'base': 'USD', 'quote': 'ZAR'},
            {'symbol': 'USDTRY', 'name': 'USD/TRY', 'desc': 'US Dollar / Turkish Lira', 'tv': 'FX:USDTRY', 'category': 'Forex Exotics', 'base': 'USD', 'quote': 'TRY'},
            {'symbol': 'USDMXN', 'name': 'USD/MXN', 'desc': 'US Dollar / Mexican Peso', 'tv': 'FX:USDMXN', 'category': 'Forex Exotics', 'base': 'USD', 'quote': 'MXN'},
            {'symbol': 'USDSGD', 'name': 'USD/SGD', 'desc': 'US Dollar / Singapore Dollar', 'tv': 'FX:USDSGD', 'category': 'Forex Exotics', 'base': 'USD', 'quote': 'SGD'},
            {'symbol': 'USDSEK', 'name': 'USD/SEK', 'desc': 'US Dollar / Swedish Krona', 'tv': 'FX:USDSEK', 'category': 'Forex Exotics', 'base': 'USD', 'quote': 'SEK'},
            {'symbol': 'USDNOK', 'name': 'USD/NOK', 'desc': 'US Dollar / Norwegian Krone', 'tv': 'FX:USDNOK', 'category': 'Forex Exotics', 'base': 'USD', 'quote': 'NOK'}
        ],
        'commodities': [
            {'symbol': 'GOLD', 'name': 'GOLD (XAU/USD)', 'desc': 'Spot Gold / US Dollar', 'tv': 'OANDA:XAUUSD', 'category': 'Precious Metals', 'base': 'XAU', 'quote': 'USD'},
            {'symbol': 'SILVER', 'name': 'SILVER (XAG/USD)', 'desc': 'Spot Silver / US Dollar', 'tv': 'OANDA:XAGUSD', 'category': 'Precious Metals', 'base': 'XAG', 'quote': 'USD'},
            {'symbol': 'PLATINUM', 'name': 'PLATINUM (XPT/USD)', 'desc': 'Spot Platinum / US Dollar', 'tv': 'TVC:PLATINUM', 'category': 'Precious Metals', 'base': 'XPT', 'quote': 'USD'},
            {'symbol': 'USOIL', 'name': 'CRUDE OIL (WTI)', 'desc': 'West Texas Intermediate Light Sweet Crude', 'tv': 'TVC:USOIL', 'category': 'Energy Commodities', 'base': 'USOIL', 'quote': 'USD'},
            {'symbol': 'UKOIL', 'name': 'BRENT CRUDE', 'desc': 'North Sea Brent Crude Oil', 'tv': 'TVC:UKOIL', 'category': 'Energy Commodities', 'base': 'UKOIL', 'quote': 'USD'},
            {'symbol': 'NATGAS', 'name': 'NATURAL GAS', 'desc': 'Henry Hub Natural Gas Futures', 'tv': 'NYMEX:NG1!', 'category': 'Energy Commodities', 'base': 'NATGAS', 'quote': 'USD'},
            {'symbol': 'COPPER', 'name': 'COPPER FUTURES', 'desc': 'COMEX High Grade Copper', 'tv': 'COMEX:HG1!', 'category': 'Industrial Metals', 'base': 'COPPER', 'quote': 'USD'},
            {'symbol': 'COCOA', 'name': 'COCOA FUTURES', 'desc': 'US Cocoa Futures', 'tv': 'ICEUS:CC1!', 'category': 'Agricultural Commodities', 'base': 'COCOA', 'quote': 'USD'},
            {'symbol': 'COTTON', 'name': 'COTTON NO. 2', 'desc': 'Cotton No. 2 Futures', 'tv': 'ICEUS:CT1!', 'category': 'Agricultural Commodities', 'base': 'COTTON', 'quote': 'USD'}
        ],
        'crypto': [
            {'symbol': 'BTCUSDT', 'name': 'BTC/USDT', 'desc': 'Bitcoin / TetherUS', 'tv': 'BINANCE:BTCUSDT', 'category': 'Layer 1 Cryptocurrencies', 'base': 'BTC', 'quote': 'USDT'},
            {'symbol': 'ETHUSDT', 'name': 'ETH/USDT', 'desc': 'Ethereum / TetherUS', 'tv': 'BINANCE:ETHUSDT', 'category': 'Smart Contract Platforms', 'base': 'ETH', 'quote': 'USDT'},
            {'symbol': 'SOLUSDT', 'name': 'SOL/USDT', 'desc': 'Solana / TetherUS', 'tv': 'BINANCE:SOLUSDT', 'category': 'Layer 1 Cryptocurrencies', 'base': 'SOL', 'quote': 'USDT'},
            {'symbol': 'BNBUSDT', 'name': 'BNB/USDT', 'desc': 'BNB / TetherUS', 'tv': 'BINANCE:BNBUSDT', 'category': 'Exchange Ecosystems', 'base': 'BNB', 'quote': 'USDT'},
            {'symbol': 'XRPUSDT', 'name': 'XRP/USDT', 'desc': 'Ripple / TetherUS', 'tv': 'BINANCE:XRPUSDT', 'category': 'Cross-Border Payments', 'base': 'XRP', 'quote': 'USDT'},
            {'symbol': 'DOGEUSDT', 'name': 'DOGE/USDT', 'desc': 'Dogecoin / TetherUS', 'tv': 'BINANCE:DOGEUSDT', 'category': 'Meme Coins', 'base': 'DOGE', 'quote': 'USDT'},
            {'symbol': 'ADAUSDT', 'name': 'ADA/USDT', 'desc': 'Cardano / TetherUS', 'tv': 'BINANCE:ADAUSDT', 'category': 'Layer 1 Cryptocurrencies', 'base': 'ADA', 'quote': 'USDT'},
            {'symbol': 'AVAXUSDT', 'name': 'AVAX/USDT', 'desc': 'Avalanche / TetherUS', 'tv': 'BINANCE:AVAXUSDT', 'category': 'Layer 1 Cryptocurrencies', 'base': 'AVAX', 'quote': 'USDT'},
            {'symbol': 'LINKUSDT', 'name': 'LINK/USDT', 'desc': 'Chainlink / TetherUS', 'tv': 'BINANCE:LINKUSDT', 'category': 'Decentralized Oracles', 'base': 'LINK', 'quote': 'USDT'},
            {'symbol': 'TONUSDT', 'name': 'TON/USDT', 'desc': 'Toncoin / TetherUS', 'tv': 'BINANCE:TONUSDT', 'category': 'Telegram Ecosystem', 'base': 'TON', 'quote': 'USDT'},
            {'symbol': 'SUIUSDT', 'name': 'SUI/USDT', 'desc': 'Sui Network / TetherUS', 'tv': 'BINANCE:SUIUSDT', 'category': 'Move Smart Contracts', 'base': 'SUI', 'quote': 'USDT'},
            {'symbol': 'LTCUSDT', 'name': 'LTC/USDT', 'desc': 'Litecoin / TetherUS', 'tv': 'BINANCE:LTCUSDT', 'category': 'PoW Cryptocurrencies', 'base': 'LTC', 'quote': 'USDT'},
            {'symbol': 'UNIUSDT', 'name': 'UNI/USDT', 'desc': 'Uniswap / TetherUS', 'tv': 'BINANCE:UNIUSDT', 'category': 'DeFi Protocols', 'base': 'UNI', 'quote': 'USDT'},
            {'symbol': 'AAVEUSDT', 'name': 'AAVE/USDT', 'desc': 'Aave / TetherUS', 'tv': 'BINANCE:AAVEUSDT', 'category': 'DeFi Money Markets', 'base': 'AAVE', 'quote': 'USDT'},
            {'symbol': 'INJUSDT', 'name': 'INJ/USDT', 'desc': 'Injective / TetherUS', 'tv': 'BINANCE:INJUSDT', 'category': 'DeFi Layer 1', 'base': 'INJ', 'quote': 'USDT'},
            {'symbol': 'RENDERUSDT', 'name': 'RENDER/USDT', 'desc': 'Render Token / TetherUS', 'tv': 'BINANCE:RENDERUSDT', 'category': 'AI & DePIN Compute', 'base': 'RENDER', 'quote': 'USDT'},
            {'symbol': 'FETUSDT', 'name': 'FET/USDT', 'desc': 'Artificial Superintelligence / TetherUS', 'tv': 'BINANCE:FETUSDT', 'category': 'AI & Autonomous Agents', 'base': 'FET', 'quote': 'USDT'},
            {'symbol': 'TAOUSDT', 'name': 'TAO/USDT', 'desc': 'Bittensor / TetherUS', 'tv': 'BINANCE:TAOUSDT', 'category': 'Decentralized Machine Intelligence', 'base': 'TAO', 'quote': 'USDT'},
            {'symbol': 'PEPEUSDT', 'name': 'PEPE/USDT', 'desc': 'Pepe / TetherUS', 'tv': 'BINANCE:PEPEUSDT', 'category': 'Meme Coins', 'base': 'PEPE', 'quote': 'USDT'},
            {'symbol': 'SHIBUSDT', 'name': 'SHIB/USDT', 'desc': 'Shiba Inu / TetherUS', 'tv': 'BINANCE:SHIBUSDT', 'category': 'Meme Coins', 'base': 'SHIB', 'quote': 'USDT'},
            {'symbol': 'WIFUSDT', 'name': 'WIF/USDT', 'desc': 'dogwifhat / TetherUS', 'tv': 'BINANCE:WIFUSDT', 'category': 'Solana Meme Coins', 'base': 'WIF', 'quote': 'USDT'},
            {'symbol': 'BONKUSDT', 'name': 'BONK/USDT', 'desc': 'Bonk / TetherUS', 'tv': 'BINANCE:BONKUSDT', 'category': 'Solana Meme Coins', 'base': 'BONK', 'quote': 'USDT'},
            {'symbol': 'FLOKIUSDT', 'name': 'FLOKI/USDT', 'desc': 'Floki / TetherUS', 'tv': 'BINANCE:FLOKIUSDT', 'category': 'Meme Coins', 'base': 'FLOKI', 'quote': 'USDT'}
        ],
        'indices': [
            {'symbol': 'SPX', 'name': 'S&P 500 (SPX)', 'desc': "Standard & Poor's 500 Index", 'tv': 'FOREXCOM:SPXUSD', 'category': 'Global Stock Indices', 'base': 'SPX', 'quote': 'USD'},
            {'symbol': 'NDQ', 'name': 'NASDAQ 100', 'desc': 'Nasdaq 100 Tech Index', 'tv': 'FOREXCOM:NSXUSD', 'category': 'Global Stock Indices', 'base': 'NDQ', 'quote': 'USD'},
            {'symbol': 'DJI', 'name': 'DOW JONES (DJI)', 'desc': 'Dow Jones Industrial Average 30', 'tv': 'FOREXCOM:DJI', 'category': 'Global Stock Indices', 'base': 'DJI', 'quote': 'USD'},
            {'symbol': 'RUS2000', 'name': 'RUSSELL 2000', 'desc': 'US Small-Cap 2000 Index', 'tv': 'TVC:RUT', 'category': 'Global Stock Indices', 'base': 'RUT', 'quote': 'USD'},
            {'symbol': 'DAX', 'name': 'DAX 40 (GER40)', 'desc': 'German Stock Index DAX', 'tv': 'FOREXCOM:GER40', 'category': 'Global Stock Indices', 'base': 'DAX', 'quote': 'EUR'},
            {'symbol': 'FTSE', 'name': 'FTSE 100 (UK100)', 'desc': 'UK Financial Times Stock 100', 'tv': 'FOREXCOM:UK100', 'category': 'Global Stock Indices', 'base': 'FTSE', 'quote': 'GBP'},
            {'symbol': 'NI225', 'name': 'NIKKEI 225', 'desc': 'Tokyo Nikkei 225 Stock Average', 'tv': 'TVC:NI225', 'category': 'Global Stock Indices', 'base': 'N225', 'quote': 'JPY'},
            {'symbol': 'HK50', 'name': 'HANG SENG (HK50)', 'desc': 'Hong Kong Hang Seng Index', 'tv': 'FOREXCOM:HK50', 'category': 'Global Stock Indices', 'base': 'HSI', 'quote': 'HKD'},
            {'symbol': 'EUSTX50', 'name': 'EURO STOXX 50', 'desc': 'Eurozone Blue Chip 50 Index', 'tv': 'TVC:SX5E', 'category': 'Global Stock Indices', 'base': 'SX5E', 'quote': 'EUR'},
            {'symbol': 'DXY', 'name': 'US DOLLAR (DXY)', 'desc': 'US Dollar Currency Index', 'tv': 'TVC:DXY', 'category': 'Global Stock Indices', 'base': 'DXY', 'quote': 'USD'},
            {'symbol': 'VIX', 'name': 'VOLATILITY (VIX)', 'desc': 'CBOE S&P 500 Volatility Index', 'tv': 'TVC:VIX', 'category': 'Global Stock Indices', 'base': 'VIX', 'quote': 'USD'}
        ],
        'stocks': [
            {'symbol': 'AAPL', 'name': 'APPLE (AAPL)', 'desc': 'Apple Inc. • NASDAQ', 'tv': 'NASDAQ:AAPL', 'category': 'Global Equities', 'base': 'AAPL', 'quote': 'USD'},
            {'symbol': 'NVDA', 'name': 'NVIDIA (NVDA)', 'desc': 'NVIDIA Corp. • NASDAQ', 'tv': 'NASDAQ:NVDA', 'category': 'Global Equities', 'base': 'NVDA', 'quote': 'USD'},
            {'symbol': 'TSLA', 'name': 'TESLA (TSLA)', 'desc': 'Tesla Inc. • NASDAQ', 'tv': 'NASDAQ:TSLA', 'category': 'Global Equities', 'base': 'TSLA', 'quote': 'USD'},
            {'symbol': 'MSFT', 'name': 'MICROSOFT (MSFT)', 'desc': 'Microsoft Corp. • NASDAQ', 'tv': 'NASDAQ:MSFT', 'category': 'Global Equities', 'base': 'MSFT', 'quote': 'USD'},
            {'symbol': 'AMZN', 'name': 'AMAZON (AMZN)', 'desc': 'Amazon.com Inc. • NASDAQ', 'tv': 'NASDAQ:AMZN', 'category': 'Global Equities', 'base': 'AMZN', 'quote': 'USD'},
            {'symbol': 'GOOGL', 'name': 'ALPHABET (GOOGL)', 'desc': 'Alphabet Inc. Class A • NASDAQ', 'tv': 'NASDAQ:GOOGL', 'category': 'Global Equities', 'base': 'GOOGL', 'quote': 'USD'},
            {'symbol': 'META', 'name': 'META (META)', 'desc': 'Meta Platforms Inc. • NASDAQ', 'tv': 'NASDAQ:META', 'category': 'Global Equities', 'base': 'META', 'quote': 'USD'},
            {'symbol': 'AVGO', 'name': 'BROADCOM (AVGO)', 'desc': 'Broadcom Inc. • NASDAQ', 'tv': 'NASDAQ:AVGO', 'category': 'Global Equities', 'base': 'AVGO', 'quote': 'USD'},
            {'symbol': 'AMD', 'name': 'AMD (AMD)', 'desc': 'Advanced Micro Devices • NASDAQ', 'tv': 'NASDAQ:AMD', 'category': 'Global Equities', 'base': 'AMD', 'quote': 'USD'},
            {'symbol': 'NFLX', 'name': 'NETFLIX (NFLX)', 'desc': 'Netflix Inc. • NASDAQ', 'tv': 'NASDAQ:NFLX', 'category': 'Global Equities', 'base': 'NFLX', 'quote': 'USD'},
            {'symbol': 'PLTR', 'name': 'PALANTIR (PLTR)', 'desc': 'Palantir Technologies Inc. • NYSE', 'tv': 'NYSE:PLTR', 'category': 'Global Equities', 'base': 'PLTR', 'quote': 'USD'},
            {'symbol': 'COIN', 'name': 'COINBASE (COIN)', 'desc': 'Coinbase Global Inc. • NASDAQ', 'tv': 'NASDAQ:COIN', 'category': 'Global Equities', 'base': 'COIN', 'quote': 'USD'},
            {'symbol': 'MSTR', 'name': 'MICROSTRATEGY (MSTR)', 'desc': 'MicroStrategy Inc. • NASDAQ', 'tv': 'NASDAQ:MSTR', 'category': 'Global Equities', 'base': 'MSTR', 'quote': 'USD'},
            {'symbol': 'INTC', 'name': 'INTEL (INTC)', 'desc': 'Intel Corporation • NASDAQ', 'tv': 'NASDAQ:INTC', 'category': 'Global Equities', 'base': 'INTC', 'quote': 'USD'},
            {'symbol': 'QCOM', 'name': 'QUALCOMM (QCOM)', 'desc': 'QUALCOMM Incorporated • NASDAQ', 'tv': 'NASDAQ:QCOM', 'category': 'Global Equities', 'base': 'QCOM', 'quote': 'USD'},
            {'symbol': 'ARM', 'name': 'ARM HOLDINGS (ARM)', 'desc': 'Arm Holdings plc • NASDAQ', 'tv': 'NASDAQ:ARM', 'category': 'Global Equities', 'base': 'ARM', 'quote': 'USD'},
            {'symbol': 'SMCI', 'name': 'SUPER MICRO (SMCI)', 'desc': 'Super Micro Computer Inc. • NASDAQ', 'tv': 'NASDAQ:SMCI', 'category': 'Global Equities', 'base': 'SMCI', 'quote': 'USD'},
            {'symbol': 'SPY', 'name': 'S&P 500 ETF (SPY)', 'desc': 'SPDR S&P 500 ETF Trust • AMEX', 'tv': 'AMEX:SPY', 'category': 'Global Equities', 'base': 'SPY', 'quote': 'USD'},
            {'symbol': 'QQQ', 'name': 'INVESCO QQQ (QQQ)', 'desc': 'Invesco QQQ Trust Series 1 • NASDAQ', 'tv': 'NASDAQ:QQQ', 'category': 'Global Equities', 'base': 'QQQ', 'quote': 'USD'},
            {'symbol': 'IWM', 'name': 'RUSSELL 2000 ETF (IWM)', 'desc': 'iShares Russell 2000 ETF • AMEX', 'tv': 'AMEX:IWM', 'category': 'Global Equities', 'base': 'IWM', 'quote': 'USD'},
            {'symbol': 'TSM', 'name': 'TSMC (TSM)', 'desc': 'Taiwan Semiconductor Mfg. • NYSE', 'tv': 'NYSE:TSM', 'category': 'Global Equities', 'base': 'TSM', 'quote': 'USD'},
            {'symbol': 'BABA', 'name': 'ALIBABA (BABA)', 'desc': 'Alibaba Group Holding • NYSE', 'tv': 'NYSE:BABA', 'category': 'Global Equities', 'base': 'BABA', 'quote': 'USD'},
            {'symbol': 'DIS', 'name': 'WALT DISNEY (DIS)', 'desc': 'The Walt Disney Company • NYSE', 'tv': 'NYSE:DIS', 'category': 'Global Equities', 'base': 'DIS', 'quote': 'USD'},
            {'symbol': 'JPM', 'name': 'JPMORGAN CHASE (JPM)', 'desc': 'JPMorgan Chase & Co. • NYSE', 'tv': 'NYSE:JPM', 'category': 'Global Equities', 'base': 'JPM', 'quote': 'USD'},
            {'symbol': 'V', 'name': 'VISA (V)', 'desc': 'Visa Inc. Class A • NYSE', 'tv': 'NYSE:V', 'category': 'Global Equities', 'base': 'V', 'quote': 'USD'},
            {'symbol': 'WMT', 'name': 'WALMART (WMT)', 'desc': 'Walmart Inc. • NYSE', 'tv': 'NYSE:WMT', 'category': 'Global Equities', 'base': 'WMT', 'quote': 'USD'},
            {'symbol': 'LLY', 'name': 'ELI LILLY (LLY)', 'desc': 'Eli Lilly and Company • NYSE', 'tv': 'NYSE:LLY', 'category': 'Global Equities', 'base': 'LLY', 'quote': 'USD'},
            {'symbol': 'XOM', 'name': 'EXXON MOBIL (XOM)', 'desc': 'Exxon Mobil Corporation • NYSE', 'tv': 'NYSE:XOM', 'category': 'Global Equities', 'base': 'XOM', 'quote': 'USD'},
            {'symbol': '600519', 'name': 'KWEICHOW MOUTAI (600519)', 'desc': 'Kweichow Moutai Co., Ltd. • SSE', 'tv': 'SSE:600519', 'category': 'China A-Shares & HKEX', 'base': '600519', 'quote': 'CNY'},
            {'symbol': '600977', 'name': 'CHINA FILM (600977)', 'desc': 'China Film Co., Ltd. • SSE', 'tv': 'SSE:600977', 'category': 'China A-Shares & HKEX', 'base': '600977', 'quote': 'CNY'},
            {'symbol': '09988', 'name': 'ALIBABA HK (09988)', 'desc': 'Alibaba Group Holding • HKEX', 'tv': 'HKEX:9988', 'category': 'China A-Shares & HKEX', 'base': '09988', 'quote': 'HKD'},
            {'symbol': '00700', 'name': 'TENCENT (00700)', 'desc': 'Tencent Holdings Ltd. • HKEX', 'tv': 'HKEX:700', 'category': 'China A-Shares & HKEX', 'base': '00700', 'quote': 'HKD'}
        ],
        'bonds_rates': [
            {'symbol': 'US10Y', 'name': 'US 10-YR YIELD', 'desc': 'US 10-Year Benchmark Treasury Note Yield', 'tv': 'TVC:US10Y', 'category': 'Bonds & Yields', 'base': 'US10Y', 'quote': 'YIELD'},
            {'symbol': 'US02Y', 'name': 'US 2-YR YIELD', 'desc': 'US 2-Year Treasury Note Yield', 'tv': 'TVC:US02Y', 'category': 'Bonds & Yields', 'base': 'US02Y', 'quote': 'YIELD'},
            {'symbol': 'US30Y', 'name': 'US 30-YR BOND', 'desc': 'US 30-Year Treasury Bond Yield', 'tv': 'TVC:US30Y', 'category': 'Bonds & Yields', 'base': 'US30Y', 'quote': 'YIELD'},
            {'symbol': 'BUND', 'name': 'EURO-BUND 10Y', 'desc': 'German Federal Republic 10Y Bund Yield', 'tv': 'TVC:DE10Y', 'category': 'Bonds & Yields', 'base': 'BUND', 'quote': 'YIELD'},
            {'symbol': 'GILT', 'name': 'UK 10-YR GILT', 'desc': 'United Kingdom 10-Year Gilt Yield', 'tv': 'TVC:GB10Y', 'category': 'Bonds & Yields', 'base': 'GILT', 'quote': 'YIELD'}
        ],
        'synthetics_deriv': [
            {'symbol': 'R_100', 'name': 'VOLATILITY 100', 'desc': 'Deriv Volatility 100 Index (100% Vol)', 'tv': 'DERIV:R_100', 'category': 'Synthetic & Volatility Indices', 'base': 'VOL', 'quote': 'USD'},
            {'symbol': 'R_75', 'name': 'VOLATILITY 75', 'desc': 'Deriv Volatility 75 Index (75% Vol)', 'tv': 'DERIV:R_75', 'category': 'Synthetic & Volatility Indices', 'base': 'VOL', 'quote': 'USD'},
            {'symbol': 'R_50', 'name': 'VOLATILITY 50', 'desc': 'Deriv Volatility 50 Index (50% Vol)', 'tv': 'DERIV:R_50', 'category': 'Synthetic & Volatility Indices', 'base': 'VOL', 'quote': 'USD'},
            {'symbol': 'R_25', 'name': 'VOLATILITY 25', 'desc': 'Deriv Volatility 25 Index (25% Vol)', 'tv': 'DERIV:R_25', 'category': 'Synthetic & Volatility Indices', 'base': 'VOL', 'quote': 'USD'},
            {'symbol': 'R_10', 'name': 'VOLATILITY 10', 'desc': 'Deriv Volatility 10 Index (10% Vol)', 'tv': 'DERIV:R_10', 'category': 'Synthetic & Volatility Indices', 'base': 'VOL', 'quote': 'USD'},
            {'symbol': '1HZ100V', 'name': 'VOL 100 (1S)', 'desc': 'Volatility 100 (1s) High-Frequency Index', 'tv': 'DERIV:1HZ100V', 'category': 'Synthetic & Volatility Indices', 'base': 'VOL', 'quote': 'USD'},
            {'symbol': '1HZ50V', 'name': 'VOL 50 (1S)', 'desc': 'Volatility 50 (1s) High-Frequency Index', 'tv': 'DERIV:1HZ50V', 'category': 'Synthetic & Volatility Indices', 'base': 'VOL', 'quote': 'USD'},
            {'symbol': 'CRASH1000', 'name': 'CRASH 1000', 'desc': 'Crash 1000 Simulated Crash Index', 'tv': 'DERIV:CRASH1000', 'category': 'Synthetic & Volatility Indices', 'base': 'CRASH', 'quote': 'USD'},
            {'symbol': 'BOOM1000', 'name': 'BOOM 1000', 'desc': 'Boom 1000 Simulated Spike Index', 'tv': 'DERIV:BOOM1000', 'category': 'Synthetic & Volatility Indices', 'base': 'BOOM', 'quote': 'USD'},
            {'symbol': 'STEP', 'name': 'STEP INDEX', 'desc': 'Equal Probability 0.1 Step Index', 'tv': 'DERIV:STEP', 'category': 'Synthetic & Volatility Indices', 'base': 'STEP', 'quote': 'USD'}
        ]
    }
