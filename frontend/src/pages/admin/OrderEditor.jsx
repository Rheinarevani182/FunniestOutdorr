import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Search, ShoppingBag, X } from "lucide-react";
import { Pager } from "../../components/admin/Pager";
import { CartLines, Dates, Summary } from "../../components/booking";
import { Categories, Choose, ProductCard } from "../../components/product";
import { Button, Empty, Field, Panel, Title } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { useQuote, useResource } from "../../hooks";
import { api } from "../../services/api";
import { datePayload, defaultDates, go, wibDateParts } from "../../utils";

export function OrderEditor({ existing, onSaved }) {
  const catalogRef = useRef(null), checkoutRef = useRef(null), addedEvent = useRef(0);
  const [added, setAdded] = useState(null);
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(null), 5000);
    return () => clearTimeout(timer);
  }, [added]);
  const jumpTo = ref => {
    if (!ref.current) return;
    ref.current.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    ref.current.focus({ preventScroll: true });
  };
  const { items, bundles = [], reload, notify } = useApp(),
    [lines, setLines] = useState(
      existing
        ? existing.items.map((l) => ({
            variant_id: l.variant_id,
            quantity: l.quantity,
          }))
        : [],
    ),
    [dates, setDates] = useState(
      existing
        ? {
            start: wibDateParts(existing.start_at).date,
            end: wibDateParts(existing.end_at).date,
            time: wibDateParts(existing.start_at).time,
            endTime: wibDateParts(existing.end_at).time,
          }
        : defaultDates,
    ),
    [form, setForm] = useState({
      customer_name: existing?.customer_name || "",
      phone: existing?.phone || "",
      note: existing?.note || "",
      address: existing?.address || "",
      identity_type: existing?.identity_type || "KTP",
    }),
    [bundle, setBundle] = useState(existing?.bundle_id || ""),
    [cat, setCat] = useState("Semua"),
    [q, setQ] = useState(""),
    [page, setPage] = useState(1),
    [choose, setChoose] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    {
      quote,
      error: quoteError,
      loading,
    } = useQuote(lines, bundle, dates, existing?.id);
  const stockResource = useResource(
    "/availability?start=" +
      encodeURIComponent(datePayload(dates).start_at) +
      "&end=" +
      encodeURIComponent(datePayload(dates).end_at) +
      (existing ? "&exclude=" + existing.id : ""),
    { pollMs: 5000 },
  );
  const baseStock = stockResource.data?.variants || [];
  const remaining = baseStock.map((v) => ({
    ...v,
    available: Math.max(
      0,
      v.available - (lines.find((l) => l.variant_id === v.id)?.quantity || 0),
    ),
  }));
  const add = (vid, quantity = 1) => {
    const stock = remaining.find((v) => v.id === vid);
    if (!stock || stock.available < quantity) {
      setAdded(null);
      notify("Stok tidak cukup untuk tanggal yang dipilih.");
      return;
    }
    const previous = lines.find(l => l.variant_id === vid)?.quantity || 0;
    if (!Number.isInteger(quantity) || quantity < 1 || previous + quantity > 100) {
      setAdded(null);
      notify("Jumlah maksimal 100 unit untuk setiap varian.");
      return;
    }
    const product = items.find(p => p.variants.some(v => v.id === vid));
    const variant = product?.variants.find(v => v.id === vid);
    setLines((prev) =>
      prev.some((l) => l.variant_id === vid)
        ? prev.map((l) =>
            l.variant_id === vid
              ? { ...l, quantity: Math.min(100, l.quantity + quantity) }
              : l,
          )
        : [...prev, { variant_id: vid, quantity }],
    );
    setAdded({ id: ++addedEvent.current, name: product?.name || "Perlengkapan", variant: variant?.label, quantity });
  };
  const addBundle = (b) => {
    if (!b?.recipe?.length) return;
    // Cek ketersediaan setiap komponen paket
    const missing = b.recipe.find((r) => {
      const stock = remaining.find((v) => v.id === r.variant_id);
      return !stock || stock.available < r.quantity;
    });
    if (missing) {
      setAdded(null);
      notify(`Stok komponen untuk ${b.name} tidak mencukupi pada tanggal ini.`);
      return;
    }
    setLines((prev) => {
      const next = [...prev];
      for (const r of b.recipe) {
        const idx = next.findIndex((l) => l.variant_id === r.variant_id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: Math.min(100, next[idx].quantity + r.quantity) };
        } else {
          next.push({ variant_id: r.variant_id, quantity: r.quantity });
        }
      }
      return next;
    });
    setBundle(b.id);
    setAdded({ id: ++addedEvent.current, name: b.name, variant: "Paket Hemat", quantity: 1 });
  };
  const filteredBundles = bundles.filter((b) =>
    b.name.toLowerCase().includes(q.toLowerCase()),
  );
  const filteredItems = items.filter(
    (p) =>
      p.active &&
      (cat === "Semua" || cat === p.category) &&
      p.name.toLowerCase().includes(q.toLowerCase()),
  );
  const perPage = 9;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice(
    (safePage - 1) * perPage,
    safePage * perPage,
  );
  const unitCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <div className={"staff-pos" + (lines.length ? " staff-pos-has-items" : "")}>
      <Title
        title={
          existing ? "Editor Pesanan · " + existing.code : "Kasir Cepat (POS)"
        }
        description="Tambah alat, ubah jumlah dan durasi, tanpa mengulang transaksi."
      >
        {existing ? (
          <Button variant="outline" onClick={onSaved}>
            Kembali ke detail
          </Button>
        ) : null}
      </Title>
      <form
        className="pos-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const p = {
              ...form,
              ...datePayload(dates),
              items: lines,
              bundle_id: bundle,
            };
            if (existing) {
              await api(
                "/bookings/" + existing.id,
                { ...p, version: existing.version },
                "PATCH",
              );
              onSaved();
            } else {
              const b = await api("/bookings", { ...p, source: "pos" });
              go("/admin/pesanan/" + b.id);
            }
            await reload();
            notify("Pesanan berhasil disimpan.");
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="staff-pos-catalog" ref={catalogRef} tabIndex={-1}>
          <div className="input-search">
            <Search size={18} />
            <input
              aria-label="Cari perlengkapan kasir"
              placeholder="Cari perlengkapan…"
              value={q}
              onChange={(e) => {setQ(e.target.value);setPage(1);}}
            />
          </div>
          <Categories value={cat} onChange={c=>{setCat(c);setPage(1);}} />
          {filteredBundles.length > 0 && (
            <div style={{ margin: "12px 0 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <strong style={{ fontSize: 14, color: "#143326" }}>Paket Hemat ({filteredBundles.length})</strong>
                <small className="muted">Klik untuk langsung masukkan seluruh isi paket</small>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 10 }}>
                {filteredBundles.map((b) => {
                  const isSelected = bundle === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => addBundle(b)}
                      style={{
                        textAlign: "left",
                        padding: "10px 12px",
                        borderRadius: 12,
                        border: isSelected ? "2px solid #0f8a5f" : "1px solid #d7e3da",
                        background: isSelected ? "#edf8f3" : "#fff",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <strong style={{ fontSize: 13.5, color: "#143326" }}>{b.name}</strong>
                      <small style={{ color: "#5c6b63", fontSize: 12 }}>
                        {b.recipe?.length || 0} jenis alat · Hemat Rp{Number(b.discount_per_day || 0).toLocaleString("id-ID")}/hr
                      </small>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#0f8a5f", marginTop: 2 }}>
                        {isSelected ? "✓ Paket aktif (+ Tambah lagi)" : "+ Pilih Paket"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="product-grid pos-products">
            {pagedItems.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  stock={remaining}
                  onAdd={() =>
                    p.variants.length > 1 ? setChoose(p) : add(p.variants[0].id)
                  }
                />
              ))}
          </div>
          <div className="pos-pager-desktop"><Pager page={safePage} pages={totalPages} total={filteredItems.length} size={perPage} label="produk" onPage={setPage}/></div>
          <div className="pos-pager-mobile"><Pager page={safePage} pages={totalPages} total={filteredItems.length} size={perPage} label="produk" onPage={setPage}/></div>
        </div>
        <div className="staff-pos-checkout" ref={checkoutRef} tabIndex={-1}>
          <Panel title="Rincian transaksi" action={<Button variant="outline" className="staff-pos-back" onClick={() => jumpTo(catalogRef)}>Tambah barang</Button>}>
            <div className="two-col">
              <Field
                label="Nama pelanggan *"
                required
                minLength={2}
                value={form.customer_name}
                onChange={(e) =>
                  setForm({ ...form, customer_name: e.target.value })
                }
              />
              <Field
                label="WhatsApp *"
                required
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <Field label="Jaminan pengambilan">
              <select
                value={form.identity_type}
                onChange={(e) =>
                  setForm({ ...form, identity_type: e.target.value })
                }
              >
                <option>KTP</option>
                <option>SIM</option>
              </select>
            </Field>
            <Dates dates={dates} onChange={setDates} compact />
            <CartLines lines={lines} setLines={setLines} />
            {!lines.length ? <Empty title="Pilih alat dari katalog" /> : null}
            <Field label="Paket yang berlaku">
              <select
                value={bundle}
                onChange={(e) => setBundle(e.target.value)}
              >
                <option value="">Tanpa paket</option>
                {bundles.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <small className="muted">
              Diskon diterapkan hanya jika isi paket lengkap.
            </small>
            <Field label="Catatan">
              <textarea
                rows="2"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </Field>
          </Panel>
          <Summary quote={quote} loading={loading}>
            {error || quoteError ? (
              <p className="error" role="alert">
                {error || quoteError}
              </p>
            ) : null}
            <Button
              type="submit"
              variant="orange full"
              busy={busy}
              disabled={!quote || loading}
            >
              {existing ? "Simpan Perubahan" : "Simpan Transaksi"}
            </Button>
          </Summary>

        </div>
      </form>
      {lines.length > 0 && <div className="staff-pos-dock"><div><ShoppingBag size={21} aria-hidden="true" /><span><strong>{unitCount} unit dipilih</strong><small>{lines.length} jenis / varian</small></span></div><Button onClick={() => jumpTo(checkoutRef)}>Rincian transaksi</Button></div>}
      {added && <div className="staff-pos-toast" key={added.id}>
        <CheckCircle2 size={24} aria-hidden="true" />
        <div><span role="status" aria-live="polite" aria-atomic="true"><strong>Barang ditambahkan</strong>{added.name}{added.variant ? ` · ${added.variant}` : ""} × {added.quantity}</span></div>
        <button type="button" className="staff-pos-toast-close" aria-label="Tutup notifikasi barang" onClick={() => setAdded(null)}><X size={20} /></button>
      </div>}

      {choose ? (
        <Choose
          product={choose}
          onClose={() => setChoose(null)}
          onAdd={add}
          stock={remaining}
        />
      ) : null}
    </div>
  );
}