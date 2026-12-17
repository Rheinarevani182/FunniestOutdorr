import React, { useEffect, useState } from "react";
import { Menu, Mountain, ShoppingCart, Tent, UserRound, X } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { Brand, Link } from "../ui";
import { SocialLinks } from "./SocialLinks";
import { FunoAgent } from "../funo-widget/FunoAgent";

export function Shell({ children }) {
  const { path, cart, settings, user } = useApp(),
    [menu, setMenu] = useState(false),
    n = cart.reduce((s, x) => s + x.quantity, 0);
  useEffect(() => setMenu(false), [path]);
  return (
    <>
      <header className="public-header">
        <div className="container nav-inner">
          <Brand />
          <nav className={menu ? "open" : ""}>
            {[
              ["/", "Beranda"],
              ["/katalog", "Katalog"],
              ["/paket", "Paket Sewa"],
              ["/tentang", "Tentang Kami"],
            ].map(([to, label]) => (
              <Link key={to} to={to} className={path === to ? "active" : ""}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="nav-tools">
            <Link
              to="/keranjang"
              className="cart-link"
              aria-label={"Keranjang, " + n + " barang"}
            >
              <ShoppingCart />
              {n ? <span>{n}</span> : null}
            </Link>
            <Link to="/lacak" className="btn light nav-login">Lacak Sewa</Link>
            {["admin", "cashier"].includes(user?.role) && (
              <Link to="/admin" className="btn light nav-login">
                Panel Admin
              </Link>
            )}
            <button
              type="button"
              className="icon-btn mobile-toggle"
              aria-label="Menu navigasi"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main key={path} className="page-transition">{children}</main>
      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <Brand />
            <p>
              Perlengkapan untuk setiap cerita
              <br />
              di luar.
            </p>
          </div>
          <div>
            <h4>Rencanakan perjalanan</h4>
            <Link to="/katalog">Katalog perlengkapan</Link>
            <Link to="/paket">Paket sewa</Link>
            <Link to="/tentang">Panduan & ketentuan sewa</Link>
          </div>
          <div>
            <h4>Basecamp kami</h4>
            <p>{settings.address}</p>
            <p>{settings.hours}</p>
            {settings.phone ? (
              <a
                href={"https://wa.me/" + String(settings.phone).replace(/\D/g, "").replace(/^0/, "62")}
                target="_blank"
                rel="noreferrer"
              >
                Hubungi WhatsApp
              </a>
            ) : (
              <Link to="/tentang">Informasi pengambilan</Link>
            )}
          </div>
        </div>
        <div className="container footer-bottom">
          <small>© {new Date().getFullYear()} Funniest Outdoor</small>
          <SocialLinks />
        </div>
      </footer>
      <nav className="bottom-nav">
        {[
          ["/", "Beranda", Mountain],
          ["/katalog", "Katalog", Tent],
          ["/keranjang", "Keranjang", ShoppingCart],
          ["/lacak", "Lacak Sewa", UserRound],
        ].map(([to, label, I]) => (
          <Link key={to} to={to} className={path === to ? "active" : ""}>
            <span className="fo43-nav-icon"><I size={20} />{to === "/keranjang" && n > 0 ? <span className="fo43-nav-count" aria-label={n + " barang"}>{n > 99 ? "99+" : n}</span> : null}</span>
            {label}
          </Link>
        ))}
      </nav>
      <FunoAgent />
    </>
  );
}