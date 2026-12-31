#!/usr/bin/env python3
"""Rotate the 30 featured ('오늘의 특가') deals in hotdeal/deals.json.

Changes ONLY `featured` flags and `updated_at`. All 230 product items, URLs,
prices, and images remain untouched.
"""

from __future__ import annotations

import json
import random
import sys
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEALS_PATH = ROOT / "deals.json"
KST = timezone(timedelta(hours=9))
TARGET_COUNT = 30
MAX_PER_CATEGORY = 4


def rotate(deals_data: dict, seed_str: str) -> tuple[list[dict], list[dict]]:
    deals = deals_data["deals"]
    prev_ids = {d["id"] for d in deals if d.get("featured")}

    rng = random.Random(seed_str)

    # Prefer items NOT featured yesterday, higher discounts, balanced categories.
    def build_pool(candidates: list[dict]) -> list[dict]:
        # Group into discount tiers so high-discount items stay prioritized
        # while still rotating naturally day by day.
        shuffled = list(candidates)
        rng.shuffle(shuffled)
        shuffled.sort(key=lambda d: (-(d.get("discount") or 0) // 10, rng.random()))
        return shuffled

    fresh_high = [
        d for d in deals
        if d["id"] not in prev_ids and (d.get("discount") or 0) >= 20
    ]
    fresh_rest = [
        d for d in deals
        if d["id"] not in prev_ids and (d.get("discount") or 0) < 20
    ]
    fallback = [d for d in deals if d["id"] in prev_ids]

    selected: list[dict] = []
    selected_ids: set[str] = set()
    cat_counts: Counter[str] = Counter()

    def try_add(pool: list[dict], max_cat: int) -> None:
        for item in pool:
            if len(selected) >= TARGET_COUNT:
                return
            if item["id"] in selected_ids:
                continue
            cat = item.get("category", "etc")
            if cat_counts[cat] >= max_cat:
                continue
            selected.append(item)
            selected_ids.add(item["id"])
            cat_counts[cat] += 1

    # Pass 1: fresh & >=20% discount, max 4 per category
    try_add(build_pool(fresh_high), MAX_PER_CATEGORY)
    # Pass 2: fresh & any discount, max 4 per category
    try_add(build_pool(fresh_rest), MAX_PER_CATEGORY)
    # Pass 3: widen category cap if still short
    try_add(build_pool(fresh_high + fresh_rest), 8)
    # Pass 4: fallback to previous featured if ever needed
    try_add(build_pool(fallback), 8)

    if len(selected) != TARGET_COUNT:
        raise RuntimeError(f"Expected {TARGET_COUNT} featured items, got {len(selected)}")

    # Sort selected featured items by discount desc, then id for clean display
    selected.sort(key=lambda d: (-(d.get("discount") or 0), d.get("id", "")))

    prev_items = [d for d in deals if d["id"] in prev_ids]
    for d in deals:
        d["featured"] = d["id"] in selected_ids

    # Reorder so featured items appear first in discount desc order, keeping others in order
    non_featured = [d for d in deals if d["id"] not in selected_ids]
    deals_data["deals"] = selected + non_featured
    deals_data["updated_at"] = datetime.now(KST).isoformat(timespec="seconds")

    return prev_items, selected


def main() -> int:
    now_kst = datetime.now(KST)
    seed_str = sys.argv[1] if len(sys.argv) > 1 else now_kst.strftime("%Y-%m-%d")

    data = json.loads(DEALS_PATH.read_text(encoding="utf-8"))
    orig_count = len(data["deals"])
    prev_items, new_items = rotate(data, seed_str)

    if len(data["deals"]) != orig_count:
        raise RuntimeError("Total deal count changed unexpectedly")

    DEALS_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    prev_ids = {d["id"] for d in prev_items}
    overlap = sum(1 for d in new_items if d["id"] in prev_ids)
    cats = dict(sorted(Counter(d.get("category", "etc") for d in new_items).items()))
    print(f"updated_at: {data['updated_at']}")
    print(f"total: {orig_count}, featured: {len(new_items)}, overlap_with_prev: {overlap}")
    print(f"categories: {cats}")
    print("top_5:")
    for d in new_items[:5]:
        print(f"  - [{d.get('discount', 0)}%] ({d.get('category')}) {d.get('name')} / {d.get('price'):,}원")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
