#!/usr/bin/env python3
"""Build the static snapshot for Congress Stock Radar (congress-radar/data/trades.json).

Data sources (all real, no sample data):
  1. Greederboard open data (CC BY 4.0) — https://greederboard.com/data/
       trades.csv  : congressional periodic transaction reports (House + Senate)
       scores.csv  : party / state / chamber by bioguide ID
       members.csv : district + member metadata
     Original filings: U.S. House Clerk Financial Disclosure reports & U.S. Senate eFD.
  2. Yahoo Finance chart API (daily closes) — used only to compute the
     "since trade" price change shown on cards (informational, not investment advice).

Usage:
  python scripts/build_snapshot.py            # writes ../data/trades.json
  python scripts/build_snapshot.py --no-prices
  python scripts/build_snapshot.py --window-days 45 --out ../data/trades.json

On any fetch/build error the script exits non-zero and leaves the existing
snapshot untouched (the GitHub Actions workflow therefore keeps yesterday's data).
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

BASE_GREEDER = "https://greederboard.com/data"
BASE_YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart"
UA = "Mozilla/5.0 (X11; Linux x86_64) congress-radar/1.0 (+https://suface0-coder.github.io/congress-radar/)"
ET = ZoneInfo("America/New_York")

# ---------------------------------------------------------------------------
# Theme / sector mapping (ticker -> sector id). Sector ids are translated in
# the browser: ai_semi | defense | health | bigtech
# ---------------------------------------------------------------------------
SECTORS: dict[str, str] = {}
for _t in (
    # AI · semiconductors & AI infrastructure
    "NVDA AMD AVGO TSM ASML MU INTC QCOM MRVL AMAT LRCX KLAC ADI ON TXN AEIS "
    "COHR LITE MTSI TOELF ANET CIEN VRT PLTR SNOW DDOG"
).split():
    SECTORS[_t] = "ai_semi"
for _t in (
    # Big tech platforms & large software
    "AAPL MSFT GOOGL GOOG AMZN META NFLX ORCL CRM ADBE IBM INTU NOW CSCO TSLA "
    "UBER SHOP ABNB DELL HPQ"
).split():
    SECTORS[_t] = "bigtech"
for _t in (
    # Defense & aerospace/defense-adjacent
    "LMT NOC GD LHX BA TDG TDY CACI HONA FINMF MOG.A SPCX"
).split():
    SECTORS[_t] = "defense"
for _t in (
    # Biotech & healthcare
    "LLY JNJ PFE MRK AMGN AZN BBIO BSX CHGCF COO CVS CYTK GEHC GEHCV GH GSK "
    "ILMN ISRG LNTH MCK MDT MRNA NEO NHI NVS PODD RVTY SUPN SYK TMO UNH VRTX "
    "ZTS ARGX HIMS VEEV ABT AZTA WUXIF STLN"
).split():
    SECTORS[_t] = "health"


def http_get(url: str, timeout: int = 60, headers: dict | None = None, retries: int = 2) -> bytes:
    h = {"User-Agent": UA, "Accept": "*/*"}
    if headers:
        h.update(headers)
    last_err: Exception | None = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=h)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            last_err = e
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"GET {url} failed: {last_err}")


def read_csv(url: str) -> list[dict]:
    raw = http_get(url).decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(raw)))


def parse_date(s: str) -> dt.date | None:
    try:
        return dt.date.fromisoformat((s or "").strip()[:10])
    except ValueError:
        return None


_TICKER_PARENS = __import__("re").compile(r"\s*\([A-Z0-9.\$&\-]{1,8}\)\s*$")
_BRACKET = __import__("re").compile(r"\s*(\[[A-Z]{1,3}\]\s*)+$")
_COMMON = [
    " - Common Stock",
    " Common Stock",
    " - Class A Common Stock",
    " Class A Common Stock",
    " - Class B Common Stock",
    " Class B Common Stock",
    " - Class C Common Stock",
    " Class C Common Stock",
    " - Class A Ordinary Shares",
    " Class A Ordinary Shares",
    " Ordinary Shares",
    " - American Depositary Shares",
    " American Depositary Shares",
    " - New York Registry Shares",
    " Common Shares of Beneficial Interest",
    " Class A Common Shares",
    " Common Shares",
    " Limited Partnership Units",
    " - Subordinate Voting Shares",
    " - Class A Subordinate Voting Shares",
    " Class A Subordinate Voting Shares",
    " Class A Common Shares",
    " Class A Common Stock",
]


def clean_asset(asset: str, ticker: str) -> str:
    a = (asset or "").strip()
    a = _BRACKET.sub("", a).strip()
    if ticker:
        a = _TICKER_PARENS.sub("", a).strip()
    changed = True
    while changed:
        changed = False
        for suf in _COMMON:
            if a.endswith(suf) and len(a) > len(suf):
                a = a[: -len(suf)].strip(" -,")
                changed = True
    if ticker and a.upper() == ticker.upper():
        a = ticker
    return a or (asset or "").strip()


def fetch_prices(tickers: list[str], start: dt.date, end: dt.date) -> dict[str, dict]:
    """Return {ticker: {"dates":[date], "closes":[float]}} from Yahoo daily chart."""
    out: dict[str, dict] = {}
    p1 = int(dt.datetime.combine(start - dt.timedelta(days=10), dt.time(), tzinfo=dt.timezone.utc).timestamp())
    p2 = int(dt.datetime.combine(end + dt.timedelta(days=2), dt.time(), tzinfo=dt.timezone.utc).timestamp())
    ok = 0
    for i, tk in enumerate(tickers, 1):
        syms = [tk]
        if "." in tk:
            syms.append(tk.replace(".", "-"))
        for sym in syms:
            url = f"{BASE_YAHOO}/{urllib.parse.quote(sym)}?period1={p1}&period2={p2}&interval=1d"
            try:
                j = json.loads(http_get(url, timeout=20, retries=1))
                res = (j.get("chart") or {}).get("result") or []
                if not res:
                    continue
                ts = res[0].get("timestamp") or []
                closes = ((res[0].get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
                dates, vals = [], []
                for t, c in zip(ts, closes):
                    if c is None or c <= 0:
                        continue
                    dates.append(dt.datetime.fromtimestamp(t, tz=ET).date())
                    vals.append(float(c))
                if dates:
                    out[tk] = {"dates": dates, "closes": vals}
                    ok += 1
                    break
            except Exception:  # noqa: BLE001
                continue
        time.sleep(0.04)
        if i % 50 == 0:
            print(f"  prices {i}/{len(tickers)} (ok {ok})", flush=True)
    print(f"  prices done: {ok}/{len(tickers)} tickers")
    return out


def pick_close(series: dict, day: dt.date) -> float | None:
    dates, closes = series["dates"], series["closes"]
    # binary search: last index with date <= day
    lo, hi = 0, len(dates) - 1
    idx = -1
    while lo <= hi:
        mid = (lo + hi) // 2
        if dates[mid] <= day:
            idx = mid
            lo = mid + 1
        else:
            hi = mid - 1
    if idx < 0:
        return None
    if (day - dates[idx]).days > 12:  # stale / not trading around that day
        return None
    return closes[idx]


def main() -> int:
    ap = argparse.ArgumentParser()
    here = os.path.dirname(os.path.abspath(__file__))
    ap.add_argument("--out", default=os.path.normpath(os.path.join(here, "..", "data", "trades.json")))
    ap.add_argument("--window-days", type=int, default=45)
    ap.add_argument("--no-prices", action="store_true")
    ap.add_argument("--keep-raw", default="", help="optional dir to dump downloaded CSVs (debug)")
    args = ap.parse_args()

    print("fetching Greederboard trades.csv ...", flush=True)
    trades_raw = read_csv(f"{BASE_GREEDER}/trades.csv")
    print(f"  {len(trades_raw)} rows")
    print("fetching Greederboard scores.csv / members.csv ...", flush=True)
    scores = {r["bioguide"]: r for r in read_csv(f"{BASE_GREEDER}/scores.csv")}
    members: dict[str, dict] = {}
    try:
        members = {r["bioguide"]: r for r in read_csv(f"{BASE_GREEDER}/members.csv")}
    except Exception as e:  # noqa: BLE001
        print(f"  members.csv unavailable ({e}); continuing with scores.csv only")

    if args.keep_raw:
        os.makedirs(args.keep_raw, exist_ok=True)
        with open(os.path.join(args.keep_raw, "trades.csv"), "w", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(trades_raw[0].keys()))
            w.writeheader()
            w.writerows(trades_raw)

    dated = [(r, parse_date(r.get("filed", ""))) for r in trades_raw]
    dated = [(r, d) for r, d in dated if d is not None]
    if not dated:
        raise SystemExit("no usable rows in trades.csv")
    latest_filed = max(d for _, d in dated)
    window_from = latest_filed - dt.timedelta(days=args.window_days)

    window = [r for r, d in dated if d >= window_from]
    # de-duplicate identical report lines (same member/ticker/type/dates/amount/filing)
    seen: set[tuple] = set()
    deduped = []
    for r in window:
        k = tuple(sorted(r.items()))
        if k in seen:
            continue
        seen.add(k)
        deduped.append(r)

    def sort_key(r: dict):
        return (r.get("filed") or "", r.get("traded") or "", r.get("name") or "")

    deduped.sort(key=sort_key, reverse=True)

    today = dt.datetime.now(dt.timezone.utc).date()
    tickers = sorted({r["ticker"] for r in deduped if r.get("ticker")})
    earliest_traded = min((parse_date(r.get("traded", "")) or latest_filed) for r in deduped)
    prices: dict[str, dict] = {}
    if not args.no_prices and tickers:
        print(f"fetching Yahoo daily closes for {len(tickers)} tickers ...", flush=True)
        try:
            prices = fetch_prices(tickers, min(earliest_traded, window_from), today)
        except Exception as e:  # noqa: BLE001
            print(f"  price fetch failed entirely: {e}")

    price_dates: list[dt.date] = []
    out_trades = []
    for r in deduped:
        b = r.get("bioguide", "")
        sc = scores.get(b, {})
        mem = members.get(b, {})
        chamber = (r.get("chamber") or sc.get("chamber") or mem.get("chamber") or "").lower()
        party = (sc.get("party") or mem.get("party") or "?").upper()
        state = (mem.get("state") or sc.get("state") or "").upper()
        district = (mem.get("district") or "").strip()
        tr_d = parse_date(r.get("traded", ""))
        fi_d = parse_date(r.get("filed", ""))
        lag = (fi_d - tr_d).days if (tr_d and fi_d and tr_d <= fi_d) else None
        try:
            late = int(r.get("days_late") or 0)
        except ValueError:
            late = 0
        if lag is not None and lag <= 45:
            late = 0
        amt_min = int(r.get("amount_min") or 0)
        amt_max = int(r.get("amount_max") or 0)
        ticker = (r.get("ticker") or "").strip()

        perf = None
        perf_date = None
        if ticker and ticker in prices and tr_d:
            series = prices[ticker]
            c0 = pick_close(series, tr_d)
            c1 = series["closes"][-1]
            d1 = series["dates"][-1]
            if c0 and d1 >= tr_d and c1:
                perf = round((c1 / c0 - 1.0) * 100.0, 2)
                perf_date = d1.isoformat()
                price_dates.append(d1)

        tid = hashlib.sha1(
            "|".join(
                [
                    b, ticker, r.get("type", ""), r.get("traded", ""), r.get("filed", ""),
                    r.get("amount", ""), r.get("filing_url", ""), r.get("owner", ""),
                ]
            ).encode()
        ).hexdigest()[:10]

        out_trades.append(
            {
                "id": tid,
                "member": (r.get("name") or "").strip(),
                "bioguide": b,
                "chamber": chamber,          # house | senate
                "party": party,              # D | R | I | ?
                "state": state,              # e.g. OH
                "district": district,        # e.g. 02 (House only)
                "owner": (r.get("owner") or "").strip().lower(),  # self | sp | dc | jt
                "ticker": ticker,
                "asset": clean_asset(r.get("asset", ""), ticker),
                "assetType": (r.get("asset_type") or "").strip(),
                "type": (r.get("type") or "").strip(),  # purchase | sale | sale_partial | exchange
                "amount": (r.get("amount") or "").strip(),
                "amountMin": amt_min,
                "amountMax": amt_max,
                "traded": r.get("traded") or "",
                "filed": r.get("filed") or "",
                "lagDays": lag,
                "lateDays": late,            # days past the 45-day STOCK Act deadline (0 = on time)
                "url": r.get("filing_url") or "",
                "sector": SECTORS.get(ticker),
                "perfPct": perf,             # price change since trade date (Yahoo daily close)
                "perfDate": perf_date,
            }
        )

    types = {}
    for t in out_trades:
        types[t["type"]] = types.get(t["type"], 0) + 1
    buy = types.get("purchase", 0)
    sell = types.get("sale", 0) + types.get("sale_partial", 0)

    meta = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "latestDisclosure": latest_filed.isoformat(),
        "windowDays": args.window_days,
        "windowFrom": window_from.isoformat(),
        "count": len(out_trades),
        "rawCount": len(window),
        "members": len({t["bioguide"] for t in out_trades}),
        "buyCount": buy,
        "sellCount": sell,
        "exchangeCount": types.get("exchange", 0),
        "withTicker": sum(1 for t in out_trades if t["ticker"]),
        "withPerf": sum(1 for t in out_trades if t["perfPct"] is not None),
        "latestPriceDate": max(price_dates).isoformat() if price_dates else None,
        "sources": {
            "trades": "Greederboard open data (CC BY 4.0) — https://greederboard.com/data/",
            "original": "U.S. House Clerk Financial Disclosures / U.S. Senate eFD",
            "prices": "Yahoo Finance daily close (chart API)",
        },
        "license": "Trades: Greederboard CC BY 4.0 · Underlying filings: Ethics in Government Act, 5 U.S.C. §13107",
    }

    payload = {"meta": meta, "trades": out_trades}
    out = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    tmp = out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, out)
    print(f"wrote {out} ({os.path.getsize(out):,} bytes)")
    print(json.dumps(meta, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
