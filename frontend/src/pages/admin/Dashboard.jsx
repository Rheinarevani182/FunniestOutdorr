import React from "react";
import { Plus } from "lucide-react";
import { BookTable } from "../../components/admin";
import { Link, Panel, Title } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { useResource } from "../../hooks";
import { HistoricalAnalytics } from "./HistoricalAnalytics";

export function Dashboard() {
  const b = useResource("/bookings", { pollMs: 5000 });
  const { user } = useApp();

  return (
    <>
      <Title
        title={"Halo, " + user.name + "!"}
        description="Ringkasan aktivitas penyewaan dan operasional yang tercatat."
      >
        <Link to="/admin/analisis" className="btn outline">
          Lihat Laporan
        </Link>
        <Link to="/admin/pos" className="btn orange">
          <Plus size={18} />
          Transaksi Baru
        </Link>
      </Title>

      <HistoricalAnalytics />

      <Panel
        title="Reservasi & pesanan terbaru"
        action={
          <Link className="text-button" to="/admin/pesanan">
            Lihat semua
          </Link>
        }
      >
        <BookTable
          rows={(b.data?.bookings || []).filter(
            (x) =>
              !String(x.code || "").startsWith("SYN-") &&
              String(x.customer_name || "").toLowerCase() !== "customer sintetis",
          )}
        />
      </Panel>
    </>
  );
}
