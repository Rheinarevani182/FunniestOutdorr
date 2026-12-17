import React, { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Brand, Button, Field, Link } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { useAdminAppearance } from "../../hooks/useAdminAppearance";
import { api } from "../../services/api";
import { go } from "../../utils";

export function Login() {
  const { user, reload } = useApp();
  const { appearanceProps } = useAdminAppearance();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (["admin", "cashier"].includes(user?.role)) go("/admin");
  }, [user]);
  return <div className="login-page staff-login staff-simple" {...appearanceProps}>
    <Link to="/" className="login-back"><ArrowLeft size={18} /> Kembali ke beranda</Link>
    <div className="login-story"><Brand /><h1>Panel Staf</h1><p>Akses khusus admin dan kasir.</p></div>
    <div className="login-form">
      <Brand />
      <h1>Masuk Staf</h1>
      <p className="muted">Pelanggan dapat reservasi tanpa akun.</p>
      <form onSubmit={async e => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const r = await api("/login", { username, password });
          if (!["admin", "cashier"].includes(r.role)) throw Error("Login hanya untuk staf.");
          await reload();
          go("/admin");
        } catch (e) { setError(e.message); }
        finally { setBusy(false); }
      }}>
        <Field label="Username" type="text" required autoComplete="username" autoCapitalize="none" value={username} onChange={e => setUsername(e.target.value)} />
        <Field label="Kata sandi" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}
        <Button className="full" type="submit" busy={busy}>Masuk</Button>
      </form>
    </div>
  </div>;
}
