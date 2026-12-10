"""Domain rules for Funniest Outdoor Gear Bundling Recommender.

Enforces complementary-only recommendations by excluding:
1. Items already in the cart.
2. Direct substitutes (e.g., another tent when a tent is already in the cart).
3. Individual components already included inside a selected official bundle.
"""

from typing import Dict, Iterable, List, Set

# Direct substitution conflict groups (mutually exclusive in a single recommendation)
SUBSTITUTION_GROUPS: Dict[str, Set[str]] = {
    "tenda": {"P015", "P016", "P017", "P018", "P019", "P020"},
    "carrier": {"P021", "P022", "P023", "P024", "P025", "P026", "P027", "P028"},
    "kompor": {"P045", "P046", "P047"},
    "jaket": {"P036", "P039", "P044"},
    "bundle": {
        "P001", "P002", "P003", "P004", "P005", "P006", "P007",
        "P008", "P009", "P010", "P011", "P012", "P013", "P014",
    },
}

# Official bundle -> included component product_ids (from catalog & MEMORY_Funniest_Outdoor.md)
BUNDLE_COMPONENTS: Dict[str, Set[str]] = {
    "P001": {"P030", "P035", "P037", "P054"},  # Paket Tektok: Hydropack, Sepatu, Trekking Pole, Headlamp
    "P002": {"P028", "P034", "P035", "P037", "P042", "P054"},  # Paket Pendakian
    "P003": {"P063"},  # Paket Flysheet
    "P004": {"P015", "P034", "P042", "P057"},  # Paket 2 Orang: Tenda 2P, SB, Matras, Lampu Tenda
    "P005": {"P016", "P034", "P042", "P057"},  # Paket 3 Orang: Tenda 3-4P, SB, Matras, Lampu Tenda
    "P006": {"P017", "P034", "P042", "P057"},  # Paket 4 Orang: Tenda 4-5P, SB, Matras, Lampu Tenda
    "P007": {"P018", "P034", "P042", "P057"},  # Paket 6 Orang: Tenda 6P, SB, Matras, Lampu Tenda
    "P008": {"P045", "P051", "P052"},  # Paket Grill A
    "P009": {"P045", "P051", "P052"},  # Paket Grill B
    "P010": {"P045", "P051", "P052"},  # Paket Grill C
    "P011": {"P059"},  # Paket Kursi 1
    "P012": {"P059", "P060"},  # Paket Kursi 2
    "P013": {"P059", "P060"},  # Paket Kursi 3
    "P014": {"P059", "P060"},  # Paket Kursi 4
}

# Precomputed product -> conflict group name
PRODUCT_TO_GROUP: Dict[str, str] = {}
for _group_name, _members in SUBSTITUTION_GROUPS.items():
    for _pid in _members:
        PRODUCT_TO_GROUP[_pid] = _group_name


def get_excluded_items(cart_items: Iterable[str]) -> Set[str]:
    """Return all product_ids that must NOT be recommended given the current cart."""
    cart_set = set(cart_items)
    excluded = set(cart_set)

    # Expand bundle components so we also avoid recommending substitutes of bundled items
    effective_items = set(cart_set)
    for pid in cart_set:
        if pid in BUNDLE_COMPONENTS:
            comps = BUNDLE_COMPONENTS[pid]
            excluded.update(comps)
            effective_items.update(comps)

    # Exclude all direct substitutes of items in cart (or inside chosen bundles)
    for pid in effective_items:
        group = PRODUCT_TO_GROUP.get(pid)
        if group:
            excluded.update(SUBSTITUTION_GROUPS[group])

    return excluded


def is_substitution_violation(cart_items: Iterable[str], recommended_item: str) -> bool:
    """Return True if recommending `recommended_item` violates anti-substitution or bundle-duplicate rules."""
    return recommended_item in get_excluded_items(cart_items)


def filter_recommendations(
    cart_items: Iterable[str],
    ranked_candidates: List[str],
    top_k: int = 5,
) -> List[str]:
    """Filter ranked candidate product_ids using domain anti-substitution rules."""
    excluded = get_excluded_items(cart_items)
    result: List[str] = []
    for pid in ranked_candidates:
        if pid not in excluded:
            result.append(pid)
            if len(result) >= top_k:
                break
    return result
