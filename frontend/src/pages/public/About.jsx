import React from "react";
import {
  AlertCircle,
  Clock,
  CreditCard,
  FileCheck2,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { RentalGuide } from "../../components/common";
import { SocialLinks } from "../../components/layout";
import { Title } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { money } from "../../utils";

export function About() {
  const { settings: s } = useApp();

  const lateFeeText = s.late_daily
    ? `Biaya keterlambatan ${money(s.late_daily)} per hari per pesanan. Bagian hari dihitung satu hari dan diselesaikan saat pengembalian sebelum jaminan diambil kembali.`
    : "Biaya keterlambatan mengikuti jumlah tarif harian barang yang disewa per hari keterlambatan. Bagian hari dihitung satu hari dan diselesaikan saat pengembalian sebelum jaminan diambil kembali.";

  const termsList = [
    {
      icon: ShieldCheck,
      title: "Pemeriksaan & jaminan KTP/SIM",
      desc:
        s.terms ||
        "Alat diperiksa bersama saat pengambilan dan pengembalian. Tanpa deposit uang; jaminan KTP/SIM asli diserahkan saat pengambilan.",
    },
    {
      icon: CreditCard,
      title: "Pelunasan sebelum alat dibawa",
      desc: "Sisa biaya sewa wajib dilunasi di basecamp saat pengambilan perlengkapan sebelum barang dibawa.",
    },
    {
      icon: FileCheck2,
      title: "Prioritas stok berdasarkan DP 50%",
      desc: "Belum bayar DP berarti barang belum di-keep. Prioritas diberikan untuk DP yang lebih dahulu terverifikasi sesuai ketersediaan.",
    },
    {
      icon: AlertCircle,
      title: "Ketentuan keterlambatan",
      desc: lateFeeText,
    },
  ];

  return (
    <div className="container page">
      <Title
        title="Petualanganmu, kami siapkan perlengkapannya"
        description="Sewa perlengkapan outdoor dengan jadwal dan biaya yang jelas."
      />
      <RentalGuide />
      <div className="two-col about-grid">
        <section className="panel about-card" aria-label="Basecamp dan kontak">
          <div className="about-card-head">
            <span className="guide-eyebrow">Lokasi & Layanan</span>
            <h2>Basecamp & kontak</h2>
          </div>

          <div className="about-info-list">
            <div className="about-info-item">
              <span className="about-info-icon" aria-hidden="true">
                <MapPin size={18} />
              </span>
              <div>
                <small>Lokasi Basecamp</small>
                <strong>{s.address || "Surabaya Utara, Jawa Timur"}</strong>
              </div>
            </div>

            <div className="about-info-item">
              <span className="about-info-icon" aria-hidden="true">
                <Clock size={18} />
              </span>
              <div>
                <small>Jam Operasional</small>
                <strong>{s.hours || "Setiap hari · 08.00 – 21.00 WIB"}</strong>
              </div>
            </div>

            <div className="about-info-item">
              <span className="about-info-icon" aria-hidden="true">
                <MessageCircle size={18} />
              </span>
              <div>
                <small>Hubungi Admin</small>
                <div className="about-socials">
                  <SocialLinks />
                </div>
              </div>
            </div>
          </div>

          <div className="about-note">
            Pengambilan dan pengembalian alat dilakukan langsung di basecamp sesuai jadwal reservasi yang sudah dikonfirmasi.
          </div>
        </section>

        <section className="panel about-card" aria-label="Ketentuan sewa">
          <div className="about-card-head">
            <span className="guide-eyebrow">Aturan Main</span>
            <h2>Ketentuan sewa</h2>
          </div>

          <ul className="about-terms-list">
            {termsList.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="about-term-item">
                <span className="about-term-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}