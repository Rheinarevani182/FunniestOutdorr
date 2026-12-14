import React from "react";
import {
  CalendarDays,
  ClipboardCheck,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";

const RENTAL_STEPS = [
  {
    step: "01",
    icon: CalendarDays,
    title: "Pilih alat & tanggal",
    desc: "Cek stok sesuai jadwal perjalananmu lalu masukkan alat yang dibutuhkan ke keranjang.",
  },
  {
    step: "02",
    icon: ClipboardCheck,
    title: "Tanya atau reservasi",
    desc: "Konsultasi lewat WhatsApp atau buat reservasi langsung tanpa akun. Chat belum menahan stok.",
  },
  {
    step: "03",
    icon: Wallet,
    title: "Bayar DP 50%",
    desc: "Admin memverifikasi DP yang masuk. Barang resmi di-keep setelah pembayaran terverifikasi.",
  },
  {
    step: "04",
    icon: PackageCheck,
    title: "Ambil & lunasi",
    desc: "Datang sesuai jadwal, lunasi sisa biaya sewa, dan serahkan KTP/SIM asli sebagai jaminan.",
  },
  {
    step: "05",
    icon: RotateCcw,
    title: "Kembalikan tepat waktu",
    desc: "Admin memeriksa kelengkapan alat, selesaikan biaya keterlambatan bila ada, lalu ambil KTP/SIM.",
  },
];

export function RentalGuide() {
  return (
    <section className="panel guide-panel" aria-label="Cara sewa di Funniest Outdoor">
      <div className="guide-head">
        <div>
          <span className="guide-eyebrow">Alur Sewa</span>
          <h2>Cara sewa di Funniest Outdoor</h2>
        </div>
        <p className="guide-subtitle">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>Rencanakan perjalanan dengan tenang — pilih alat, kunci jadwal, amankan dengan DP 50%.</span>
        </p>
      </div>

      <ol className="guide-timeline">
        {RENTAL_STEPS.map(({ step, icon: Icon, title, desc }) => (
          <li key={step} className="guide-step">
            <div className="guide-step-top">
              <span className="guide-step-badge">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="guide-step-num">{step}</span>
            </div>
            <h3>{title}</h3>
            <p>{desc}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}