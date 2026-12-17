import React, { useState } from "react";
import { Button, Field, Notice, Panel, Title } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { AppearanceSettings } from "../../components/admin/AppearanceSettings";
import { api } from "../../services/api";

export function StoreSettings() {
  const { settings, user, reload, notify } = useApp(),
    [form, setForm] = useState({ ...settings }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [staff, setStaff] = useState({
      name: "",
      username: "",
      password: "",
      role: "cashier",
    }),
    [pwd, setPwd] = useState({ current: "", next: "" }),
    [section, setSection] = useState("display");
  if (user.role !== "admin")
    return <div className="staff-settings"><Title title="Pengaturan tampilan" description="Atur tulisan agar nyaman digunakan pada perangkat ini."/><AppearanceSettings/></div>;
  const change = (k, v) => setForm({ ...form, [k]: v });
  return (
    <div className="staff-settings">
      <Title title="Pengaturan" description="Pilih bagian yang ingin diatur." />
      <nav className="staff-settings-nav" aria-label="Bagian pengaturan">
        {[["display","Tampilan"],["business","Profil usaha"],["accounts","Akun staf"]].map(([key,label]) => <button type="button" key={key} aria-current={section===key?'page':undefined} onClick={() => setSection(key)}>{label}</button>)}
      </nav>
      {section === "display" && <AppearanceSettings/>}
      {section === "business" && <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const keys=["name","phone","address","hours","instagram","tiktok","maps","bank_name","bank_account","bank_holder","late_daily","tiers","terms"];
            const payload=Object.fromEntries(keys.map(k=>[k,form[k]]));
            await api("/settings", payload, "PUT");
            await reload();
            notify("Pengaturan usaha disimpan.");
            setError("");
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="fo41-settings-profile">
          <Panel title="Profil usaha">
            <Field
              label="Nama usaha"
              required
              value={form.name}
              onChange={(e) => change("name", e.target.value)}
            />
            <Field
              label="WhatsApp usaha"
              type="tel"
              placeholder="08xx xxxx xxxx"
              value={form.phone}
              onChange={(e) => change("phone", e.target.value)}
            />
            <Field label="Alamat pengambilan">
              <textarea
                rows="3"
                value={form.address}
                onChange={(e) => change("address", e.target.value)}
              />
            </Field>
            <Field
              label="Jam operasional"
              value={form.hours}
              onChange={(e) => change("hours", e.target.value)}
            />
            {[
              ["instagram", "Link Instagram"],
              ["tiktok", "Link TikTok"],
              ["maps", "Link Google Maps"],
            ].map(([k, l]) => (
              <Field
                key={k}
                label={l}
                type="url"
                placeholder="https://..."
                value={form[k] || ""}
                onChange={(e) => change(k, e.target.value)}
              />
            ))}
          </Panel>

        </div>
        {error ? <p className="error">{error}</p> : null}
        <div className="save-bar">
          <Button type="submit" variant="orange" busy={busy}>
            Simpan Pengaturan
          </Button>
        </div>
      </form>}
      {section === "accounts" && <div className="two-col">
        <Panel title="Tambah akun staf">
          <form autoComplete="off"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api("/users", staff);
                setStaff({
                  name: "",
                  username: "",
                  password: "",
                  role: "cashier",
                });
                notify("Akun staf berhasil dibuat.");
              } catch (e) {
                notify(e.message);
              }
            }}
          >
            {[
              ["name", "Nama staf", "text"],
              ["username", "Username", "text"],
              ["password", "Kata sandi (minimal 10 karakter)", "password"],
            ].map(([k, l, t]) => (
              <Field
                key={k}
                label={l}
                type={t}
                autoComplete={k === "password" ? "new-password" : k === "username" ? "off" : "name"}
                minLength={k === "password" ? 10 : undefined}
                required
                value={staff[k]}
                onChange={(e) => setStaff({ ...staff, [k]: e.target.value })}
              />
            ))}
            <Field label="Peran">
              <select
                value={staff.role}
                onChange={(e) => setStaff({ ...staff, role: e.target.value })}
              >
                <option value="cashier">Kasir</option>
                <option value="admin">Administrator</option>
              </select>
            </Field>
            <Button variant="outline" type="submit">
              Buat Akun Staf
            </Button>
          </form>
        </Panel>
        <Panel title="Akses akun">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api("/password", pwd);
                setPwd({ current: "", next: "" });
                notify("Kata sandi berhasil diganti.");
              } catch (e) {
                notify(e.message);
              }
            }}
          >
            <Field
              label="Kata sandi saat ini"
              type="password"
              required
              value={pwd.current}
              onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
            />
            <Field
              label="Kata sandi baru"
              type="password"
              required
              minLength={10}
              value={pwd.next}
              onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
            />
            <Button variant="outline" type="submit">
              Ganti Kata Sandi
            </Button>
          </form>

          <hr />
          <p className="muted">
            Pembayaran dilakukan manual di kasir atau melalui transfer yang
            diverifikasi staf. Dokumen identitas pelanggan tidak disimpan.
          </p>
        </Panel>
      </div>}
    </div>
  );
}