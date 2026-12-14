import React, { useState } from "react";
import { CalendarCheck2, ShieldCheck, Sparkles, Tent, Zap } from "lucide-react";
import { Dates } from "../../components/booking";
import { RentalGuide } from "../../components/common";
import { Categories, ProductCard, SearchBox } from "../../components/product";
import { Button, Empty, Link } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { api } from "../../services/api";
import { money } from "../../utils";

export function Home() {
  const { items, settings, bundles } = useApp(),
    [q, setQ] = useState(""),
    [cat, setCat] = useState("Semua"),
    [result, setResult] = useState(null),
    [searching, setSearching] = useState(false);

  const runAiSearch = (rawQuery) => {
    const queryText = String(rawQuery ?? q).trim();
    if (!queryText) {
      setResult(null);
      return Promise.resolve();
    }
    setSearching(true);
    return api("/search", { query: queryText })
      .then((x) => setResult(x))
      .catch(() =>
        setResult({
          ids: items
            .filter((p) => p.name.toLowerCase().includes(queryText.toLowerCase()))
            .map((p) => p.id),
          mode: "keyword-fallback",
        }),
      )
      .finally(() => setSearching(false));
  };

  const handleQueryChange = (val) => {
    setQ(val);
    if (!val.trim()) {
      setResult(null);
    }
  };

  const filtered = items.filter(
    (p) =>
      (cat === "Semua" || p.category === cat) &&
      (!result || result.ids.includes(p.id)),
  );
  if (result) {
    filtered.sort((a, b) => result.ids.indexOf(a.id) - result.ids.indexOf(b.id));
  }
  const featured = result ? filtered.slice(0, 8) : filtered.slice(0, 4);
  return (
    <>
      <section className="hero">
        <img
          src="/assets/hero.jpg"
          alt="Perkemahan di pegunungan hijau"
          fetchPriority="high"
        />
        <div className="hero-shade" />
        <div className="container hero-copy">
          <p className="eyebrow">
            FUNNIEST OUTDOOR · SIAP MENEMANI PERJALANANMU
          </p>
          <h1>
            Petualangan dimulai dari{" "}
            <br />
            perlengkapan yang tepat.
          </h1>
          <div className="accent" />
          <p>
            Sewa perlengkapan pendakian yang lengkap, terawat, dan siap dipakai
            untuk mendukung rencana petualanganmu.
          </p>
        </div>
      </section>
      <div className="container home-controls">
        <Dates />
        <SearchBox
          value={q}
          onChange={handleQueryChange}
          onSearch={runAiSearch}
          loading={searching}
        />
      </div>
      <div className="container home-content">
        <Categories value={cat} onChange={setCat} />
        <div className="section-heading">
          <div>
            <h2>Perlengkapan Pilihan</h2>
            <p>Teman perjalanan yang siap menemani langkahmu.</p>
          </div>
          <Link
            to={
              "/katalog" +
              (cat === "Semua" ? "" : "?category=" + encodeURIComponent(cat))
            }
            className="text-button"
          >
            Lihat semua perlengkapan
          </Link>
        </div>
        {q && result ? (
          <p className="muted search-mode">
            <Sparkles size={15} />
            {result.suggestions?.length
              ? "Mungkin yang kamu cari:"
              : result.mode === "custom-neural-biencoder" ||
                  result.mode === "semantic"
                ? `Rekomendasi AI untuk "${q.trim()}" · ${featured.length} produk cocok`
                : `Pencarian Kata Kunci · ${featured.length} produk cocok`}
            {result.suggestions?.map((t) => (
              <button
                key={t}
                className="text-button"
                onClick={() => {
                  setQ(t);
                  runAiSearch(t);
                }}
              >
                {t}
              </button>
            ))}
          </p>
        ) : null}
        {featured.length ? (
          <div className="product-grid">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <Empty
            title="Belum ada perlengkapan yang cocok"
            description="Coba kata kunci atau kategori lain."
          >
            {q ? (
              <Button
                onClick={() => {
                  setQ("");
                  setResult(null);
                }}
              >
                Reset pencarian
              </Button>
            ) : null}
          </Empty>
        )}
        <div className="bundle-banner">
          <Tent size={88} strokeWidth={1} />
          <div>
            <span className="eyebrow">LEBIH PRAKTIS, LEBIH HEMAT</span>
            <h2>Paket Hemat</h2>
            <p>Perlengkapan saling melengkapi untuk cerita yang lebih seru.</p>
          </div>
          <div>
            <small>Mulai dari / hari</small>
            <strong>
              {money(
                Math.min(
                  ...bundles.map(
                    (b) =>
                      b.recipe.reduce(
                        (s, r) =>
                          s +
                          (items.find((p) =>
                            p.variants.some((v) => v.id === r.variant_id),
                          )?.price || 0) *
                            r.quantity,
                        0,
                      ) - b.discount_per_day,
                  ),
                ),
              )}
            </strong>
          </div>
          <Link className="btn" to="/paket">
            Lihat Paket
          </Link>
        </div>
        <section className="benefits" aria-label="Keunggulan Funniest Outdoor">
          {[
            [
              CalendarCheck2,
              "Stok real-time per tanggal",
              "Ketersediaan alat otomatis menyesuaikan jadwal pinjam & kembali yang kamu pilih.",
            ],
            [
              Zap,
              "Tanpa akun, langsung booking",
              "Buat reservasi dalam hitungan detik atau konsultasi dulu dengan FUNO AI & admin WhatsApp.",
            ],
            [
              ShieldCheck,
              "Alat bersih & siap pakai",
              "Setiap perlengkapan dicek kondisinya sebelum diambil agar perjalananmu lebih aman dan tenang.",
            ],
          ].map(([Icon, title, desc]) => (
            <article key={title} className="benefit-card">
              <div className="benefit-icon" aria-hidden="true">
                <Icon size={22} />
              </div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </section>
        <RentalGuide />
      </div>
    </>
  );
}