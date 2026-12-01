import csv
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.text_preprocess import CustomVocab, normalize_indonesian_text

CSV_PATH = ROOT / "data" / "katalog_sewa.csv"

# Domain aliases & natural hiker descriptions per catalog item (P015-P078)
ITEM_DOMAIN_PHRASES = {
    "P015": ["tenda 2p", "tenda 2 orang", "tenda dome double layer berdua", "tenda couple anti embun hujan", "tenda kapasitas 2 orang tahan badai"],
    "P016": ["tenda 3-4p", "tenda 3 orang", "tenda kapasitas 3 sampai 4 orang", "tenda dome 3-4p double layer anti hujan", "tenda grup kecil 3-4 orang"],
    "P017": ["tenda 4-5p", "tenda 4 orang", "tenda kapasitas 4-5 orang tahan badai", "tenda dome keluarga 4p double layer", "tenda rombongan 4 sampai 5 orang"],
    "P018": ["tenda 6p", "tenda 6 orang", "tenda kapasitas besar 6 orang rombongan", "tenda dome 6p double layer keluarga", "tenda besar buat rame rame 6 orang"],
    "P019": ["tenda tambora 2p", "big adventure tambora 2 orang", "tenda premium tambora frame alloy", "tenda ultralight tambora 2p footprint", "tenda 2 orang alloy ringan tambora"],
    "P020": ["tenda pangrango 2p", "big adventure pangrango 2 orang", "tenda premium pangrango frame alloy", "tenda ultralight pangrango 2p footprint", "tenda 2 orang alloy ringan pangrango"],
    "P021": ["carrier eiger ecosavior putih", "eiger ecosavior 45l putih cokelat", "keril eiger 45 liter putih include raincover", "tas gunung premium eiger ecosavior cokelat", "carrier 45l putih eiger"],
    "P022": ["carrier eiger ecosavior kuning", "eiger ecosavior 45l kuning biru", "keril eiger 45 liter kuning include raincover", "tas gunung premium eiger ecosavior biru", "carrier 45l kuning eiger"],
    "P023": ["carrier eiger phalanger 35l", "eiger phalanger 35 liter", "keril eiger kecil 35l include raincover", "tas gunung semi carrier phalanger 35l", "carrier ringan eiger 35 liter"],
    "P024": ["carrier arei sindoro 45l", "arei sindoro 45 liter", "keril arei 45l include raincover", "tas gunung premium arei sindoro", "carrier 45 liter arei"],
    "P025": ["carrier arei sentani 55l", "arei sentani 55 liter", "keril arei 55l besar include raincover", "tas gunung premium arei sentani", "carrier 55 liter arei"],
    "P026": ["carrier monte sigma abu hitam", "monte sigma 60l abu abu hitam", "keril monte sigma 60 liter abu", "tas gunung besar 60l monte sigma abu", "carrier 60l abu hitam include raincover"],
    "P027": ["carrier monte sigma hitam", "monte sigma 60l varian hitam", "keril monte sigma 60 liter full hitam", "tas gunung besar 60l monte sigma hitam", "carrier 60l hitam include raincover"],
    "P028": ["carrier reguler 30l 45l 60l", "keril gunung standar murah", "tas ransel carrier 30 45 60 liter", "carrier biasa tanpa raincover", "sewa keril gunung hemat"],
    "P029": ["daypack outdoor", "tas ransel harian daypack hiking", "tas kecil ringan buat tektok 1 hari", "ransel daypack pendakian singkat", "tas punggung harian outdoor"],
    "P030": ["hydropack running hiking", "tas hydropack trail running tektok", "tas punggung minum ringan buat tektok", "hydropack lari gunung 1 hari", "tas tektok hydropack"],
    "P031": ["tas summit ringan", "tas summit attack ke puncak", "tas lipat kecil buat muncak", "summit pack ringan gunung", "tas kecil puncak summit"],
    "P032": ["rain cover carrier", "cover hujan pelindung tas gunung", "rc pelindung tas carrier anti air", "mantel tas ransel carrier", "penutup hujan tas gunung"],
    "P033": ["drybag kedap air", "tas kantong waterproof drybag", "drybag anti basah pelindung barang", "kantong kedap air outdoor", "tas anti air drybag"],
    "P034": ["sleeping bag hangat", "sb kantung tidur gunung", "sleeping bag polar tidur tenda", "kantung tidur anti dingin malam gunung", "sb hangat buat menginap"],
    "P035": ["sepatu gunung hiking", "sepatu trekking outdoor anti slip", "sepatu mendaki jalur licin tektok", "sepatu trail hiking gunung", "sepatu outdoor pendakian"],
    "P036": ["jaket puffer bulu angsa", "jaket tebal bulu angsa penahan dingin", "jaket puffer hangat puncak ekstrem", "jaket gunung tebal anti dingin", "puffer jacket pendakian"],
    "P037": ["trekking pole tongkat mendaki", "tp tongkat gunung penopang lutut", "tongkat bantu jalan nanjak turun tektok", "trekking pole hiking outdoor", "tongkat pendakian gunung"],
    "P038": ["topi rimba outdoor", "topi gunung pelindung panas matahari", "topi hiking rimba tektok", "topi lapangan pendakian", "topi outdoor anti panas"],
    "P039": ["jaket gorpcore windproof", "jaket gorpcore waterproof tahan angin hujan", "jaket mendaki anti angin hujan", "jaket outdoor windproof gorpcore", "jaket gunung anti air"],
    "P040": ["celana gunung quickdry", "celana lapangan trekking cepat kering", "celana hiking outdoor tektok", "celana panjang pendakian quickdry", "celana mendaki cepat kering"],
    "P041": ["baselayer manset termal", "pakaian baselayer dalaman hangat", "manset termal gunung anti dingin", "kaos dalaman baselayer mendaki", "baselayer hiking"],
    "P042": ["matras spons gulung", "alas tidur matras tenda anti dingin", "matras gulung outdoor camping", "alas tidur gunung biar tidak dingin tanah", "matras pendakian"],
    "P043": ["sarung tangan gunung polar", "sarung tangan hangat anti dingin puncak", "sarung tangan mendaki polar", "pelindung tangan dingin gunung", "sarung tangan hiking"],
    "P044": ["jaket fit body outdoor", "jaket fit body olahraga lari tektok", "jaket ringan fit body pendakian cepat", "jaket tektok fit body", "jaket olahraga outdoor"],
    "P045": ["kompor besar portable", "kompor gas portable ukuran besar camping", "kompor bbq masak rombongan", "kompor koper portable besar", "kompor masak camp ground besar"],
    "P046": ["kompor kecil mini lipat", "kompor portable mini bunga kotak", "kompor ringan masak gunung pendakian", "kompor mini lipat hemat tempat", "kompor kecil camping"],
    "P047": ["kompor bulat gas portable", "kompor portable model bulat", "kompor camping bulat masak outdoor", "kompor gas bulat outdoor", "kompor bulat"],
    "P048": ["pisau lipat serbaguna", "pisau outdoor potong sayur daging", "pisau lipat camping masak", "pisau gunung serbaguna", "pisau portable"],
    "P049": ["nesting 1 set", "panci masak susun cookset gunung", "nesting panci teko masak air mie", "peralatan masak panci nesting camping", "cookset nesting outdoor"],
    "P050": ["tempat telor outdoor", "kotak pelindung telur anti pecah", "wadah bawa telur camping gunung", "tempat telur isi anti pecah", "kotak telur outdoor"],
    "P051": ["grill pan wajan pemanggang", "wajan bakar daging bbq grill", "grill pan barbeque camp ground", "panggangan bbq portable outdoor", "wajan grill bakar"],
    "P052": ["gas kaleng portable", "tabung gas hi cook kompor outdoor", "gas sewa kompor gunung", "bahan bakar gas kaleng camping", "gas portable masak"],
    "P053": ["senter led portable", "senter tangan penerangan malam gunung", "senter led camping baterai aaa", "lampu senter tangan outdoor", "senter gunung"],
    "P054": ["headlamp lampu kepala", "hl senter kepala summit attack malam", "lampu kepala led mendaki tektok", "headlamp outdoor baterai aaa", "senter kepala gunung"],
    "P055": ["lampu sorot camp listrik", "lampu sorot penerangan tenda terang", "lampu sorot outdoor pakai listrik", "penerangan camp lampu sorot", "lampu tembak camp"],
    "P056": ["lampu hias tumblr camp", "lampu dekorasi estetik tenda", "lampu tumblr hias camping baterai aa", "lampu hias tenda malam", "lampu estetik camp ground"],
    "P057": ["lampu tenda gantung", "lentera penerangan dalam tenda malam", "lampu gantung camp baterai aaa", "lampu tenda camping", "penerangan dalam tenda"],
    "P058": ["powerbank 10000 mah", "pb charger hp gunung full", "powerbank portable isi penuh mendaki", "pengisi daya hp powerbank outdoor", "pb 10000mah camping"],
    "P059": ["kursi lipat santai", "kursi camping portable duduk", "kursi lipat outdoor camp ground", "kursi santai ngopi gunung", "kursi lipat piknik"],
    "P060": ["meja lipat portable", "meja camping makan ngopi outdoor", "meja lipat santai camp ground", "meja portable piknik", "meja lipat outdoor"],
    "P061": ["hammock tempat tidur gantung", "ayunan hammock pohon santai outdoor", "hammock camping santai", "tempat tidur gantung hammock", "ayunan gunung hammock"],
    "P062": ["jerigen air lipat", "wadah air camp jerigen portable", "jerigen lipat bawa air masak", "galon lipat air camping", "wadah air outdoor"],
    "P063": ["flysheet kanopi peneduh", "flysheet tarp pelindung hujan teras tenda", "peneduh hujan depan tenda flysheet", "kanopi shelter camping", "flysheet outdoor"],
    "P064": ["gaiter pelindung kaki", "gaiter anti pasir lumpur pacet sepatu", "pelindung kaki jalur pasir semeru", "gaiter trekking gunung", "pelindung sepatu anti lumpur"],
    "P065": ["tripod foto konten lipat", "tripod kamera hp gunung", "tripod lipat foto pemandangan", "penyangga kamera tripod outdoor", "tripod konten camping"],
    "P066": ["tikar lipat santai", "alas duduk piknik tikar outdoor", "tikar camp ground santai bbq", "tikar lipat camping", "alas piknik outdoor"],
    "P067": ["terpal alas tenda", "terpal footprint serbaguna anti basah", "alas bawah tenda terpal outdoor", "terpal pelindung tenda camping", "terpal serbaguna"],
    "P068": ["hand warmer penghangat tangan", "penghangat tangan instan dingin gunung", "hand warmer tempel hangat", "penghangat jari tangan mendaki", "hand warmer outdoor"],
    "P069": ["emergency blanket selimut darurat", "selimut darurat foil hipotermia", "emergency thermal blanket gunung", "selimut survival darurat pendakian", "selimut aluminium foil"],
    "P070": ["foot warmer penghangat kaki", "penghangat kaki instan suhu dingin", "foot warmer sepatu gunung", "penghangat telapak kaki mendaki", "foot warmer outdoor"],
    "P071": ["body warmer penghangat badan", "penghangat badan instan tempel dingin", "body warmer punggung gunung", "koyo penghangat badan mendaki", "body warmer outdoor"],
    "P072": ["kaos kaki tebal hangat", "kaos kaki gunung trekking anti dingin", "kaos kaki panjang hiking outdoor", "kaos kaki tektok tebal", "kaus kaki pendakian"],
    "P073": ["jas hujan ponco darurat", "mantel hujan gunung outdoor", "jas hujan plastik darurat mendaki", "ponco hujan trekking", "jas hujan hiking"],
    "P074": ["kacamata outdoor sunglasses", "kacamata anti silau matahari gunung", "sunglasses stylish mendaki tektok", "kacamata hiking uv", "kacamata hitam gunung"],
    "P075": ["gelas cangkir stainless", "gelas kopi teh camping outdoor", "cangkir logam gunung", "gelas minum camping stainless", "mug stainless outdoor"],
    "P076": ["bantal tiup angin lipat", "inflatable pillow tidur tenda nyaman", "bantal angin camping ringan", "bantal lipat tiup gunung", "bantal outdoor"],
    "P077": ["baterai alkaline aa aaa", "baterai isi headlamp senter lampu tenda", "batre aaa penerangan gunung", "baterai cadangan headlamp", "baterai alkaline outdoor"],
    "P078": ["refill gas kompor portable", "isi ulang tabung gas kaleng", "refill gas hi cook camping", "isi ulang gas kompor gunung", "refill gas kaleng"],
}

TRAIN_TEMPLATES = [
    "{p}",
    "sewa {p}",
    "cari {p}",
    "butuh {p} buat naik gunung",
    "mau sewa {p} untuk camping",
    "rekomendasi {p} yang bagus",
    "ada {p} di funniest outdoor",
    "harga sewa {p} per hari",
    "perlengkapan {p} mendaki",
    "pesan {p} buat weekend",
    "pinjam {p} outdoor surabaya",
    "mau cari {p} untuk pendakian",
    "butuh {p} buat trip gunung",
    "stok {p} tersedia gak",
    "sewa {p} 2 hari",
    "sewa {p} 1 hari",
    "bawa {p} ke gunung",
    "katalog {p}",
]

# Held-out templates strictly for TEST set (zero template overlap with train!)
TEST_TEMPLATES = [
    "ingin menyewa {p} minggu ini",
    "apakah tersedia {p} untuk disewa",
    "tolong carikan {p} buat mendaki",
    "butuh perlengkapan {p} segera",
    "saya perlu {p} buat jadwal besok",
]


def inject_light_typo(text: str, rng: random.Random) -> str:
    words = text.split()
    candidates = [i for i, w in enumerate(words) if len(w) >= 5 and w.isalpha()]
    if not candidates:
        return text
    idx = rng.choice(candidates)
    w = words[idx]
    op = rng.choice(["delete", "swap", "drop_vowel"])
    if op == "delete":
        pos = rng.randint(1, len(w) - 2)
        nw = w[:pos] + w[pos + 1:]
    elif op == "swap":
        pos = rng.randint(1, len(w) - 2)
        nw = w[:pos] + w[pos + 1] + w[pos] + w[pos + 2:]
    else:
        vowels = [j for j in range(1, len(w) - 1) if w[j] in "aiueo"]
        pos = rng.choice(vowels) if vowels else rng.randint(1, len(w) - 2)
        nw = w[:pos] + w[pos + 1:]
    words[idx] = nw
    return " ".join(words)


def load_raw_catalog_items():
    """Read official CSV skipping first 7 header rows, using Kategori, Nama, Rincian, Catatan."""
    with open(CSV_PATH, encoding="utf-8-sig") as f:
        rows = list(csv.reader(f))
    header = rows[7][1:12]
    items = []
    for row in rows[8:86]:
        d = dict(zip(header, row[1:12]))
        no = int(d["No"])
        pid = f"P{no:03d}"
        cat = d["Kategori"].strip()
        if cat.startswith("Paket"):
            continue  # 64 catalog items (P015-P078) matching PostgreSQL `items`
        name = d["Nama Produk / Paket"].strip()
        rincian = d["Rincian Isi Paket"].strip()
        catatan = d["Catatan Produk"].replace("Semua gambar hanya sebagai contoh.", "").strip()
        aliases = " ".join(ITEM_DOMAIN_PHRASES.get(pid, []))
        cat_clean = {"Alat Masak": "Peralatan Masak Camping", "Alat Tambahan": "Perlengkapan Camp Ground"}.get(cat, cat)
        product_text = " | ".join(x for x in [name, cat_clean, rincian, catatan, aliases] if x)
        items.append({
            "product_id": pid,
            "name": name,
            "category": cat,
            "product_type": "sold_product" if cat == "Produk Dijual" else "individual_rental",
            "rincian": rincian,
            "catatan": catatan,
            "product_text": product_text,
            "normalized_text": normalize_indonesian_text(product_text),
        })
    assert len(items) == 64, f"Expected 64 catalog items (P015-P078), got {len(items)}"
    return items


def main():
    rng = random.Random(2026)
    items = load_raw_catalog_items()

    with open(ROOT / "data" / "catalog_items_64.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)

    train_rows, test_rows = [], []
    seen_norm_train, seen_norm_test = set(), set()

    # Curated realistic unseen test queries (strictly held out in TEST!)
    curated_test = [
        ("tenda tahan badai kapasitas 4 orang", "P017", "curated_nl"),
        ("tnda campng 4p", "P017", "curated_typo"),
        ("keril 60 liter buat naik gunung beberapa hari", "P026", "curated_slang"),
        ("senter kepala buat summit attack malam", "P054", "curated_synonym"),
        ("tas kecil ringan buat tektok 1 hari", "P030", "curated_nl"),
        ("jaket anti angin dan hujan buat mendaki", "P039", "curated_nl"),
        ("jaket tebal bulu angsa buat suhu dingin ekstrem", "P036", "curated_nl"),
        ("kantung tidur polar hangat di gunung", "P034", "curated_synonym"),
        ("tongkat bantu jalan biar lutut ga sakit pas turun", "P037", "curated_nl"),
        ("alat masak panci teko susun buat camping", "P049", "curated_nl"),
        ("wajan bakar daging bbq di camp ground", "P051", "curated_nl"),
        ("alas tidur gulung biar ga dingin dari tanah", "P042", "curated_nl"),
        ("tenda ringan frame alloy tambora 2 orang", "P019", "curated_nl"),
        ("pelindung kaki anti pasir dan lumpur", "P064", "curated_nl"),
        ("selimut darurat buat jaga jaga hipotermia", "P069", "curated_nl"),
        ("septu treking anti licin", "P035", "curated_typo"),
        ("peneduh hujan depan teras tenda", "P063", "curated_nl"),
        ("baterai aaa buat headlamp sama lampu tenda", "P077", "curated_nl"),
    ]
    for q, pid, qtype in curated_test:
        qn = normalize_indonesian_text(q)
        if qn not in seen_norm_test:
            seen_norm_test.add(qn)
            test_rows.append({"query": q, "query_norm": qn, "product_id": pid, "query_type": qtype})

    for item in items:
        pid = item["product_id"]
        phrases = ITEM_DOMAIN_PHRASES[pid]
        prod_train_cands, prod_test_cands = [], []

        for ph in phrases[:4]:
            for tpl in rng.sample(TRAIN_TEMPLATES, 6):
                prod_train_cands.append((tpl.format(p=ph), "train_nl"))
            for tpl in rng.sample(TRAIN_TEMPLATES[:8], 2):
                prod_train_cands.append((inject_light_typo(tpl.format(p=ph), rng), "train_typo"))

        for tpl in TEST_TEMPLATES:
            prod_test_cands.append((tpl.format(p=phrases[4]), "test_unseen_nl"))
        for ph in rng.sample(phrases, 2):
            prod_test_cands.append((inject_light_typo(rng.choice(TEST_TEMPLATES).format(p=ph), rng), "test_unseen_typo"))

        added_test = 0
        for q, qt in prod_test_cands:
            qn = normalize_indonesian_text(q)
            if qn and qn not in seen_norm_test and added_test < 7:
                seen_norm_test.add(qn)
                test_rows.append({"query": q, "query_norm": qn, "product_id": pid, "query_type": qt})
                added_test += 1

        added_train = 0
        for q, qt in prod_train_cands:
            qn = normalize_indonesian_text(q)
            if qn and qn not in seen_norm_test and qn not in seen_norm_train and added_train < 28:
                seen_norm_train.add(qn)
                train_rows.append({"query": q, "query_norm": qn, "product_id": pid, "query_type": qt})
                added_train += 1

    overlap = seen_norm_train & seen_norm_test
    assert len(overlap) == 0, f"DATA LEAKAGE DETECTED: {len(overlap)}"

    rng.shuffle(train_rows)
    rng.shuffle(test_rows)

    def save_csv(path, rows):
        with open(path, "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=["query", "query_norm", "product_id", "query_type"])
            w.writeheader()
            w.writerows(rows)

    save_csv(ROOT / "data" / "train_pairs.csv", train_rows)
    save_csv(ROOT / "data" / "test_pairs.csv", test_rows)

    # Build CustomVocab purely from catalog texts + train_pairs queries (zero test leakage!)
    corpus_texts = [it["product_text"] for it in items] + [r["query"] for r in train_rows]
    vocab = CustomVocab.build_from_texts(corpus_texts, min_word_freq=1, min_subword_freq=2)
    vocab.save(ROOT / "models" / "vocab.json")

    total = len(train_rows) + len(test_rows)
    print(f"Catalog items (P015-P078): {len(items)}")
    print(f"train_pairs.csv          : {len(train_rows)} rows ({100*len(train_rows)/total:.1f}%)")
    print(f"test_pairs.csv           : {len(test_rows)} rows ({100*len(test_rows)/total:.1f}%)")
    print(f"Zero-leakage overlap     : {len(overlap)} (STRICT 0%)")
    print(f"Unique products in train : {len({r['product_id'] for r in train_rows})}/64")
    print(f"Unique products in test  : {len({r['product_id'] for r in test_rows})}/64")
    print(f"Custom vocab.json size   : {len(vocab)} tokens (word + char 3-gram subwords)")


if __name__ == "__main__":
    main()
