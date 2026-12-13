import json
import re
from difflib import SequenceMatcher
from pathlib import Path
from typing import Dict, List, Set, Tuple

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "catalog_78.json"

# Hard substitute groups (aligned with DS Cleaningpt3 rules — never recommend substitutes)
TENTS: Set[str] = {"P015", "P016", "P017", "P018", "P019", "P020"}
STOVES: Set[str] = {"P045", "P046", "P047"}
CARRIERS_PREMIUM: Set[str] = {"P021", "P022", "P023", "P024", "P025", "P026", "P027"}
CARRIERS_ALL: Set[str] = CARRIERS_PREMIUM | {"P028"}
MAIN_BAGS: Set[str] = CARRIERS_ALL | {"P029", "P030"}
JACKETS: Set[str] = {"P036", "P039", "P044"}
PERSONAL_LIGHTS: Set[str] = {"P053", "P054"}
CAMP_LIGHTS: Set[str] = {"P055", "P056", "P057"}
MAT_SHEETS: Set[str] = {"P066", "P067"}
BATTERY_LAMPS: Set[str] = {"P053", "P054", "P056", "P057"}

CONFLICT_GROUPS: List[Set[str]] = [
    TENTS,
    STOVES,
    MAIN_BAGS,
    JACKETS,
    PERSONAL_LIGHTS,
    CAMP_LIGHTS,
    MAT_SHEETS,
]

# Week 1 mock complementary graph grounded in Funniest Outdoor bundles & catalog notes
# (Will be replaced by DS-trained ML model in Week 2 via POST /recommend)
COMPLEMENT_PRIORITY: Dict[str, List[str]] = {
    **{t: ["P034", "P042", "P057", "P063", "P046", "P049", "P052", "P077"] for t in TENTS},
    **{c: ["P035", "P034", "P042", "P037", "P054", "P077", "P039", "P040"] for c in CARRIERS_PREMIUM},
    "P028": ["P032", "P035", "P034", "P042", "P037", "P054", "P077"],
    "P029": ["P035", "P037", "P054", "P077", "P040", "P039", "P058"],
    "P030": ["P035", "P037", "P054", "P077", "P040", "P044", "P058", "P074"],
    "P035": ["P037", "P030", "P054", "P077", "P040", "P039", "P072"],
    "P037": ["P035", "P030", "P054", "P077", "P040", "P039", "P038"],
    "P054": ["P077", "P035", "P037", "P030", "P058", "P039"],
    "P053": ["P077", "P058", "P035", "P034", "P042"],
    "P057": ["P077", "P017", "P034", "P042", "P063"],
    "P034": ["P042", "P017", "P057", "P054", "P063", "P046"],
    "P042": ["P034", "P017", "P057", "P063", "P054", "P035"],
    **{s: ["P052", "P049", "P051", "P078", "P048", "P062"] for s in STOVES},
    "P049": ["P046", "P052", "P048", "P050", "P062"],
    "P051": ["P045", "P052", "P048", "P059", "P060", "P066"],
    "P052": ["P046", "P049", "P051", "P017", "P034"],
    "P059": ["P060", "P065", "P066", "P063", "P057"],
    "P060": ["P059", "P065", "P066", "P063", "P057"],
}

DEFAULT_POPULAR_FALLBACK: List[str] = [
    "P035", "P037", "P030", "P054", "P077", "P040", "P039", "P042", "P034", "P058", "P073", "P074"
]


def load_catalog() -> List[dict]:
    with open(DATA_PATH, encoding="utf-8") as f:
        return json.load(f)


HIKER_SLANG_EXPANSION: Dict[str, str] = {
    "tektok": "tektok day hike pendakian 1 hari ringan tanpa menginap sepatu hydropack trekking pole headlamp",
    "keril": "carrier keril tas ransel gunung",
    "sb": "sleeping bag kantung tidur hangat",
    "summit": "summit attack puncak headlamp jaket trekking pole",
    "bbq": "grill pan kompor bakar daging piknik",
}


def expand_hiker_query(raw_query: str) -> str:
    q = (raw_query or "").strip()
    if not q:
        return ""
    tokens = set(tokenize(q))
    expansions = [exp for key, exp in HIKER_SLANG_EXPANSION.items() if key in tokens]
    # Remove generic filler word "alat" when specific hiker slang like tektok is present
    cleaned = re.sub(r"\balat\b", "perlengkapan", q, flags=re.I) if "tektok" in tokens else q
    return f"{cleaned} {' '.join(expansions)}".strip() if expansions else cleaned


def tokenize(text: str) -> List[str]:
    return re.findall(r"[a-z0-9]+", (text or "").lower())


def has_conflict(candidate_id: str, selected_set: Set[str]) -> bool:
    for group in CONFLICT_GROUPS:
        if candidate_id in group and any(s in group for s in selected_set):
            return True
    if candidate_id == "P032" and any(s in CARRIERS_PREMIUM for s in selected_set):
        return True
    if candidate_id in CARRIERS_PREMIUM and "P032" in selected_set:
        return True
    all_lights = PERSONAL_LIGHTS | CAMP_LIGHTS
    if candidate_id in all_lights and sum(1 for s in selected_set if s in all_lights) >= 2:
        return True
    return False


class CatalogEngine:
    """Week 1 lightweight lexical/fuzzy search + complementary mock recommender."""

    def __init__(self) -> None:
        self.all_products: List[dict] = load_catalog()
        self.by_id: Dict[str, dict] = {p["product_id"]: p for p in self.all_products}
        self.items_only: List[dict] = [p for p in self.all_products if p.get("is_catalog_item", True)]
        self.bundles_only: List[dict] = [p for p in self.all_products if not p.get("is_catalog_item", True)]
        self._token_index: Dict[str, Set[str]] = {
            p["product_id"]: set(tokenize(p["search_text"])) for p in self.all_products
        }

    def search_mock(self, raw_query: str, top_k: int = 10, include_bundles: bool = False) -> Tuple[List[dict], List[str]]:
        q = expand_hiker_query(raw_query).lower()
        if not q:
            return [], []

        q_tokens = [t for t in tokenize(q) if len(t) >= 2 or t.isdigit()]
        if not q_tokens:
            return [], []

        pool = self.all_products if include_bundles else self.items_only
        scored: List[Tuple[float, dict]] = []

        for prod in pool:
            pid = prod["product_id"]
            name_low = prod["name"].lower()
            hay = prod["search_text"].lower()
            doc_tokens = self._token_index[pid]

            score = 0.0
            if q in name_low:
                score += 3.0
            elif q in hay:
                score += 1.5

            matched_tokens = 0
            for qt in q_tokens:
                if qt in doc_tokens:
                    score += 1.2
                    matched_tokens += 1
                elif any(qt in dt for dt in doc_tokens if len(qt) >= 3):
                    score += 0.75
                    matched_tokens += 1
                else:
                    # Typo tolerance via token-level SequenceMatcher
                    best_ratio = max((SequenceMatcher(None, qt, dt).ratio() for dt in doc_tokens), default=0.0)
                    if best_ratio >= 0.78:
                        score += best_ratio * 0.9
                        matched_tokens += 1

            # Mild coverage bonus when multiple query terms match
            if matched_tokens > 0:
                score += (matched_tokens / len(q_tokens)) * 0.8
                scored.append((round(score, 4), prod))

        scored.sort(key=lambda pair: (-pair[0], pair[1]["product_id"]))
        top_matches = [
            {
                "product_id": prod["product_id"],
                "name": prod["name"],
                "category": prod["category"],
                "score": sc,
            }
            for sc, prod in scored[:top_k]
            if sc >= 0.95
        ]

        suggestions = (
            [prod["name"] for _, prod in scored[:3]]
            if (not top_matches or top_matches[0]["score"] < 1.6) and scored
            else []
        )
        return top_matches, suggestions

    def recommend_mock(self, item_ids: List[str], top_k: int = 4) -> List[dict]:
        clean_cart = [pid for pid in dict.fromkeys(item_ids) if pid in self.by_id]
        if not clean_cart:
            return []

        cart_set = set(clean_cart)
        candidate_scores: Dict[str, float] = {}

        for pid in clean_cart:
            neighbors = COMPLEMENT_PRIORITY.get(pid, [])
            for rank, cand in enumerate(neighbors):
                if cand in cart_set or cand not in self.by_id or not self.by_id[cand]["is_catalog_item"]:
                    continue
                if has_conflict(cand, cart_set):
                    continue
                candidate_scores[cand] = candidate_scores.get(cand, 0.0) + (1.0 / (rank + 1))

        # Strong catalog coupling: battery lamps always boost P077 Baterai
        if any(pid in BATTERY_LAMPS for pid in cart_set) and "P077" not in cart_set:
            candidate_scores["P077"] = candidate_scores.get("P077", 0.0) + 1.5

        ranked = sorted(candidate_scores.items(), key=lambda kv: (-kv[1], kv[0]))
        chosen_ids: List[str] = []
        chosen_set = set(cart_set)

        for cand, sc in ranked:
            if not has_conflict(cand, chosen_set):
                chosen_ids.append(cand)
                chosen_set.add(cand)
            if len(chosen_ids) >= top_k:
                break

        # Fill remaining slots from popular non-conflicting fallback
        for cand in DEFAULT_POPULAR_FALLBACK:
            if len(chosen_ids) >= top_k:
                break
            if cand not in chosen_set and cand in self.by_id and not has_conflict(cand, chosen_set):
                chosen_ids.append(cand)
                chosen_set.add(cand)

        results = []
        for idx, pid in enumerate(chosen_ids[:top_k]):
            prod = self.by_id[pid]
            sc = round(candidate_scores.get(pid, 0.1 / (idx + 1)), 4)
            results.append(
                {
                    "product_id": pid,
                    "name": prod["name"],
                    "category": prod["category"],
                    "score": sc,
                }
            )
        return results

    def advise_mock(self, mountain: str, cart_item_ids: List[str], duration_days: int) -> dict:
        cart_set = set(cart_item_ids)
        m_low = (mountain or "").lower()
        is_camping = "camping" in m_low or "santai" in m_low
        is_high_altitude = any(k in m_low for k in ("semeru", "arjuno", "prau", "rinjani", "slamet", "merbabu"))
        is_overnight = duration_days >= 2 or is_high_altitude

        missing: List[str] = []
        warnings: List[str] = []

        if is_camping:
            if not (cart_set & TENTS):
                missing.append("P017")
                warnings.append("Belum ada tenda di keranjang untuk aktivitas camping santai.")
            if "P042" not in cart_set:
                missing.append("P042")
                warnings.append("Tambahkan Matras agar alas tenda nyaman dan tidak lembap.")
            if not (cart_set & PERSONAL_LIGHTS) and "P055" not in cart_set:
                missing.append("P055")
                warnings.append("Tambahkan Lampu Tenda atau Headlamp untuk penerangan malam di area camp.")
            if "P059" not in cart_set:
                missing.append("P059")
                warnings.append("Kursi Lipat sangat direkomendasikan agar camping santai lebih nyaman.")
            tips = [
                f"Untuk {mountain}, siapkan flysheet atau terpal tambahan untuk antisipasi hujan ringan.",
                "Kompor portable dan gas cadangan sangat membantu jika ingin memasak atau menyeduh minuman hangat.",
            ]
            trip_type = "camping santai"
        else:
            if not (cart_set & PERSONAL_LIGHTS):
                missing.append("P054")
                warnings.append("Belum ada penerangan pribadi (Headlamp) untuk jalur gelap atau summit attack.")
            if (cart_set & BATTERY_LAMPS or "P054" in missing) and "P077" not in cart_set:
                missing.append("P077")
                warnings.append("Headlamp/lampu tidak termasuk baterai AAA — tambahkan Baterai cadangan.")
            if is_high_altitude and not (cart_set & JACKETS):
                missing.append("P039")
                warnings.append(f"Suhu malam di {mountain} sangat dingin — wajib membawa Jaket Gorpcore atau Puffer.")
            elif not is_high_altitude and not (cart_set & JACKETS):
                missing.append("P039")
                warnings.append("Tambahkan jaket penahan angin untuk antisipasi cuaca puncak.")
            if is_overnight and not (cart_set & TENTS):
                missing.append("P017")
                warnings.append("Durasi menginap/gunung tinggi membutuhkan tenda double layer di keranjang.")
            if is_overnight and "P034" not in cart_set:
                missing.append("P034")
                warnings.append("Belum ada Sleeping Bag untuk menjaga suhu tubuh saat menginap di gunung.")
            if is_overnight and "P042" not in cart_set:
                missing.append("P042")
                warnings.append("Belum ada Matras pelindung dingin dari permukaan tanah.")
            if not is_overnight and "P037" not in cart_set:
                missing.append("P037")
                warnings.append("Trekking Pole membantu menjaga keseimbangan dan mengurangi beban lutut saat tektok.")
            tips = [
                f"Cek prakiraan cuaca {mountain} sebelum berangkat dan siapkan jas hujan darurat.",
                "Gunakan Hydropack/Daypack untuk tektok 1 hari, atau Carrier 45–60L untuk pendakian menginap."
                if not is_high_altitude
                else f"Untuk {mountain}, pastikan membawa lapisan pakaian hangat (layering) dan logistik air yang cukup.",
            ]
            trip_type = "pendakian gunung tinggi" if is_high_altitude else ("pendakian menginap" if is_overnight else "tektok / 1 hari")

        readiness = max(20, 100 - len(missing) * 15)
        return {
            "mountain": mountain,
            "trip_type": trip_type,
            "mode": "profile-advisor",
            "readiness_score": readiness,
            "missing_critical": missing,
            "warnings": warnings,
            "tips": tips,
            "note": f"Validasi otomatis disesuaikan dengan profil {trip_type} ({mountain}).",
        }
