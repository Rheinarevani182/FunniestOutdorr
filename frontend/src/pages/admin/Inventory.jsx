import React, { useState } from 'react';
import { Plus, Search, Download, X } from 'lucide-react';
import { Pager } from '../../components/admin/Pager';
import { Photo } from '../../components/product';
import { Button, Field, Modal, Notice, Title } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { money, productPhoto } from '../../utils';
import { downloadCatalogExcel } from '../../utils/exportExcel';

const categories = ['Tenda', 'Carrier', 'Sepatu', 'Kursi', 'Perlengkapan'];
const images = ['Sepatu', 'Carrier', 'Kursi', 'Tenda', 'Matras', 'Sleeping Bag', 'Kompor', 'Cookset', 'Headlamp', 'Trekking Pole', 'Flysheet', 'Poncho'];

const empty = () => ({
  name: '',
  category: 'Perlengkapan',
  price: 0,
  tiered_prices: null,
  image: 4,
  photo_url: '',
  description: '',
  tags: '',
  active: true,
  variants: [{ label: 'Standar', stock: 1, maintenance: 0 }],
});

const clean = (p) => {
  const hasTier = Array.isArray(p.tiered_prices) && p.tiered_prices.length >= 2;
  const tiers = hasTier ? p.tiered_prices.map((n) => Math.max(0, Math.round(Number(n) || 0))) : null;
  return {
    ...(p.id ? { id: p.id } : {}),
    name: p.name.trim(),
    category: p.category,
    price: tiers ? tiers[0] : Number(p.price),
    tiered_prices: tiers,
    image: Number(p.image),
    photo_url: p.photo_url || '',
    description: p.description || '',
    tags: p.tags || '',
    active: !!p.active,
    variants: p.variants.map((v) => ({
      ...(v.id ? { id: v.id } : {}),
      label: v.label.trim(),
      stock: Number(v.stock),
      maintenance: Number(v.maintenance || 0),
    })),
  };
};

function calcTierTotal(tiers, days) {
  if (!Array.isArray(tiers) || tiers.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < days; i += 1) {
    sum += Number(tiers[Math.min(i, tiers.length - 1)] || 0);
  }
  return sum;
}

export function Inventory() {
  const { items, user, reload, notify } = useApp();
  const admin = user?.role === 'admin';
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [advanced, setAdvanced] = useState(false);

  const change = (k, v) => setEdit((p) => ({ ...p, [k]: v }));
  const updateVariant = (i, k, v) =>
    setEdit((p) => ({
      ...p,
      variants: p.variants.map((x, j) => (i === j ? { ...x, [k]: v } : x)),
    }));

  const toggleTiered = () => {
    setEdit((p) => {
      if (Array.isArray(p.tiered_prices) && p.tiered_prices.length >= 2) {
        return { ...p, tiered_prices: null };
      }
      const h1 = Number(p.price || 0);
      const defaultH2 = h1 >= 15000 ? Math.round(h1 / 3 / 1000) * 1000 : Math.round(h1 / 2 / 1000) * 1000;
      return { ...p, tiered_prices: [h1, Math.max(0, defaultH2)] };
    });
  };

  const updateTier = (idx, val) => {
    const num = Math.max(0, Math.round(Number(val) || 0));
    setEdit((p) => {
      const next = [...(p.tiered_prices || [Number(p.price || 0), 0])];
      next[idx] = num;
      return { ...p, tiered_prices: next, ...(idx === 0 ? { price: num } : {}) };
    });
  };

  const addTierDay = () => {
    setEdit((p) => {
      const cur = Array.isArray(p.tiered_prices) ? p.tiered_prices : [Number(p.price || 0), 0];
      const last = cur[cur.length - 1] ?? 0;
      return { ...p, tiered_prices: [...cur, last] };
    });
  };

  const removeTierDay = (idx) => {
    setEdit((p) => {
      const cur = Array.isArray(p.tiered_prices) ? p.tiered_prices : [];
      if (cur.length <= 2) return p;
      return { ...p, tiered_prices: cur.filter((_, i) => i !== idx) };
    });
  };

  const open = (p) => {
    setError('');
    setAdvanced(false);
    setEdit(p ? clean(p) : empty());
  };

  const toggle = async (p) => {
    if (!admin || busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/items/' + encodeURIComponent(p.id) + '/active', { active: !p.active }, 'PATCH');
      await reload();
      notify(p.active ? 'Produk ditandai habis disewa.' : 'Produk diaktifkan. Ketersediaan tetap mengikuti jadwal.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!admin || busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/items', clean(edit), 'PUT');
      await reload();
      setEdit(null);
      notify('Produk berhasil diperbarui.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const list = items.filter(
    (p) =>
      (filter === 'all' || (filter === 'active' ? !!p.active : !p.active)) &&
      (p.name + ' ' + p.category).toLowerCase().includes(q.toLowerCase()),
  );
  const perPage = 6;
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const safePage = Math.min(page, pages);
  const paged = list.slice((safePage - 1) * perPage, safePage * perPage);

  const tieredOn = Array.isArray(edit?.tiered_prices) && edit.tiered_prices.length >= 2;

  return (
    <div className="fo-inventory">
      <Title
        title="Katalog & Ketersediaan"
        description="Kelola produk dengan mudah dari HP. Produk nonaktif tetap terlihat penyewa, tetapi tidak bisa dipesan."
      >
        <Button variant="outline" disabled={!list.length} onClick={() => downloadCatalogExcel(list)}>
          <Download size={17} /> Download Excel
        </Button>
        {admin && (
          <Button variant="orange" onClick={() => open(null)}>
            <Plus size={18} /> Tambah Produk
          </Button>
        )}
      </Title>

      {!admin && <Notice>Mode kasir: hanya lihat katalog. Masuk sebagai administrator untuk mengedit produk.</Notice>}
      {error && !edit && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="fo-inventory-toolbar">
        <div className="input-search">
          <Search size={18} />
          <input
            aria-label="Cari produk"
            placeholder="Cari nama produk"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          aria-label="Filter ketersediaan"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua produk</option>
          <option value="active">Aktif</option>
          <option value="inactive">Nonaktif</option>
        </select>
      </div>

      <div className="fo-inventory-grid">
        {paged.map((p) => (
          <article className="panel fo-inventory-card" key={p.id}>
            <div className="fo-inventory-product">
              <Photo product={p} className="tiny" />
              <div>
                <strong>{p.name}</strong>
                <small>
                  {p.category} · {money(p.price)}/hari
                  {Array.isArray(p.tiered_prices) && p.tiered_prices.length >= 2
                    ? ` · H2+ ${money(p.tiered_prices[1])}`
                    : ''}
                </small>
                <small>{p.variants.map((v) => v.label).join(', ')}</small>
              </div>
            </div>
            <span className={'fo-stock ' + (p.active ? 'ready' : 'out')}>{p.active ? 'Aktif' : 'Nonaktif'}</span>
            {admin && (
              <div className="fo-inventory-actions">
                <Button variant="outline" onClick={() => open(p)} disabled={busy}>
                  Edit Produk
                </Button>
                <Button variant={p.active ? 'outline' : 'orange'} disabled={busy} onClick={() => toggle(p)}>
                  {p.active ? 'Nonaktifkan' : 'Aktifkan'}
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>

      {list.length > 0 && (
        <Pager page={safePage} pages={pages} total={list.length} size={perPage} label="produk" onPage={setPage} />
      )}
      {!list.length && <p className="muted">Tidak ada produk yang cocok.</p>}

      {edit && (
        <Modal
          wide
          title={edit.id ? 'Edit Produk' : 'Tambah Produk'}
          onClose={() => {
            if (!busy) setEdit(null);
          }}
        >
          <form onSubmit={save}>
            <div className="two-col">
              <Field
                label="Nama produk"
                required
                minLength={2}
                maxLength={140}
                value={edit.name}
                onChange={(e) => change('name', e.target.value)}
              />
              <Field label="Kategori">
                <select value={edit.category} onChange={(e) => change('category', e.target.value)}>
                  {[...new Set([...categories, edit.category])].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field
                label="Harga Hari 1 (Rp)"
                required
                min="0"
                type="number"
                value={edit.price}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEdit((p) => ({
                    ...p,
                    price: val,
                    ...(Array.isArray(p.tiered_prices) && p.tiered_prices.length >= 2
                      ? { tiered_prices: [val, ...p.tiered_prices.slice(1)] }
                      : {}),
                  }));
                }}
              />
              <Field label="Ikon / gambar bawaan">
                <select value={edit.image} onChange={(e) => change('image', Number(e.target.value))}>
                  {images.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {/* Widget Harga Bertingkat Per Hari (persis pola UMKM: H1 + H2 + H3 ...) */}
            <div
              style={{
                border: '1px solid #d7e3da',
                borderRadius: 14,
                padding: '14px 16px',
                background: '#fbfdfb',
                margin: '12px 0 16px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <strong style={{ display: 'block', fontSize: 15, color: '#143326' }}>
                    Harga bertingkat per hari
                  </strong>
                  <span style={{ fontSize: 12.5, color: '#5c6b63' }}>
                    Hari 1, 2, 3... beda harga. Hari berikutnya ikut harga terakhir.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={tieredOn}
                  aria-label="Aktifkan harga bertingkat per hari"
                  onClick={toggleTiered}
                  style={{
                    width: 48,
                    height: 28,
                    borderRadius: 999,
                    border: 'none',
                    cursor: 'pointer',
                    padding: 3,
                    background: tieredOn ? '#0f8a5f' : '#cbd5cf',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: tieredOn ? 'flex-end' : 'flex-start',
                    transition: 'background 0.15s ease',
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: '#fff',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                    }}
                  />
                </button>
              </div>

              {tieredOn && (
                <div style={{ marginTop: 14 }}>
                  <div
                    style={{
                      display: 'inline-block',
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: '1.5px solid #0f8a5f',
                      background: '#edf8f3',
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#0f6b4b' }}>Dijumlah per hari</div>
                    <div style={{ fontSize: 11.5, color: '#3b7d65' }}>H1 + H2 + H3 ...</div>
                  </div>

                  <div style={{ display: 'grid', gap: 10 }}>
                    {edit.tiered_prices.map((val, idx) => {
                      const isLast = idx === edit.tiered_prices.length - 1;
                      const label = idx === 0 ? 'Hari 1:' : isLast ? `Hari ${idx + 1} dst.:` : `Hari ${idx + 1}:`;
                      return (
                        <div
                          key={idx}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '105px 1fr auto',
                            alignItems: 'center',
                            gap: 10,
                          }}
                        >
                          <label style={{ fontSize: 13.5, fontWeight: 500, color: '#2b3d34' }}>{label}</label>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              border: '1px solid #d2ddd6',
                              borderRadius: 10,
                              background: '#fff',
                              padding: '0 12px',
                            }}
                          >
                            <span style={{ color: '#6b7b72', fontSize: 13.5, marginRight: 8 }}>Rp</span>
                            <input
                              type="number"
                              min="0"
                              step="500"
                              value={val}
                              onChange={(e) => updateTier(idx, e.target.value)}
                              style={{
                                border: 'none',
                                outline: 'none',
                                width: '100%',
                                padding: '9px 0',
                                fontWeight: 700,
                                fontSize: 15,
                                background: 'transparent',
                              }}
                            />
                          </div>
                          {idx >= 2 ? (
                            <button
                              type="button"
                              aria-label={`Hapus hari ke-${idx + 1}`}
                              onClick={() => removeTierDay(idx)}
                              style={{
                                border: '1px solid #e2d5d5',
                                background: '#fff',
                                borderRadius: 8,
                                padding: 6,
                                cursor: 'pointer',
                                color: '#b42318',
                              }}
                            >
                              <X size={15} />
                            </button>
                          ) : (
                            <span />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {edit.tiered_prices.length < 10 && (
                    <button
                      type="button"
                      onClick={addTierDay}
                      style={{
                        marginTop: 12,
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: 10,
                        border: '1.5px dashed #7cc4a8',
                        background: '#f5fbf8',
                        color: '#0f6b4b',
                        fontWeight: 600,
                        fontSize: 13.5,
                        cursor: 'pointer',
                      }}
                    >
                      + Tambah hari ke-{edit.tiered_prices.length + 1}
                    </button>
                  )}

                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#f2f6f3',
                      fontSize: 12.5,
                      color: '#34473d',
                    }}
                  >
                    <div style={{ color: '#5c6b63', marginBottom: 4 }}>Yang dibayar penyewa:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontWeight: 600 }}>
                      <span>1 hari: {money(calcTierTotal(edit.tiered_prices, 1))}</span>
                      <span>2 hari: {money(calcTierTotal(edit.tiered_prices, 2))}</span>
                      <span>3 hari: {money(calcTierTotal(edit.tiered_prices, 3))}</span>
                      <span>10 hari: {money(calcTierTotal(edit.tiered_prices, 10))}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Photo product={edit} className="modal-photo" />
            <Field label="Foto produk (opsional)">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setBusy(true);
                  try {
                    change('photo_url', await productPhoto(f));
                    setError('');
                  } catch (err) {
                    setError(err.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </Field>
            {edit.photo_url && (
              <Button variant="outline" onClick={() => change('photo_url', '')}>
                Hapus foto unggahan
              </Button>
            )}
            <Field label="Deskripsi">
              <textarea rows="3" maxLength={2000} value={edit.description} onChange={(e) => change('description', e.target.value)} />
            </Field>
            <Field label="Kata kunci" maxLength={500} value={edit.tags} onChange={(e) => change('tags', e.target.value)} />
            <label className="check-row">
              <input type="checkbox" checked={edit.active} onChange={(e) => change('active', e.target.checked)} /> Aktifkan penyewaan produk
            </label>
            <p className="muted small">Stok teknis tetap dipakai untuk mencegah reservasi melebihi kapasitas. Tidak wajib diubah setiap hari.</p>
            <Button variant="outline full" onClick={() => setAdvanced((v) => !v)}>
              {advanced ? 'Tutup pengaturan varian dan stok' : 'Pengaturan lanjutan · Varian & stok'}
            </Button>
            {advanced && (
              <div>
                {edit.variants.map((v, i) => (
                  <div className="fo-variant" key={v.id || i}>
                    <Field label="Varian" required value={v.label} onChange={(e) => updateVariant(i, 'label', e.target.value)} />
                    <Field
                      label="Kapasitas stok"
                      type="number"
                      min="0"
                      max="1000"
                      required
                      value={v.stock}
                      onChange={(e) => updateVariant(i, 'stock', Number(e.target.value))}
                    />
                    <Field
                      label="Unit perawatan/rusak"
                      type="number"
                      min="0"
                      max={v.stock}
                      required
                      value={v.maintenance}
                      onChange={(e) => updateVariant(i, 'maintenance', Number(e.target.value))}
                    />
                  </div>
                ))}
                <Button variant="outline" onClick={() => change('variants', [...edit.variants, { label: '', stock: 1, maintenance: 0 }])}>
                  Tambah Varian
                </Button>
              </div>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <Button variant="outline" onClick={() => setEdit(null)} disabled={busy}>
                Batal
              </Button>
              <Button type="submit" busy={busy}>
                Simpan Produk
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
