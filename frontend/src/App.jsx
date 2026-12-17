import { go } from "./utils";
import { canSelect } from "./utils/rentalFlow";
import React, { useState } from "react";
import { Shell } from "./components/layout";
import { Choose } from "./components/product";
import { Button, Empty, Loading, Toast } from "./components/ui";
import { C } from "./context/AppContext";
import {
  useAvailability,
  useBootstrap,
  useCart,
  usePath,
  useToast,
} from "./hooks";
import { Admin } from "./pages/admin";
import { TrackBooking } from "./pages/public/TrackBooking";
import {
  About,
  BookingStatus,
  Cart,
  Catalog,
  CustomerAccount,
  Home,
  Invoice,
  Login,
  Packages,
  ProductDetail,
  Reservation,
} from "./pages/public";

export function App() {
  const path = usePath(),
    { data, error, reload } = useBootstrap(),
    { toast, setToast, notify } = useToast(),
    { cart, setCart, dates, setDates, bundle, setBundle, add, selectPackage, previewPackage, legacyPackage } =
      useCart(notify),
    availability = useAvailability(dates, path.startsWith("/admin") || path.startsWith("/nota/") || path === "/masuk" ? null : data),
    [choose, setChoose] = useState(null);

  return (
    <C.Provider
      value={{
        ...data,
        path,
        reload,
        notify,
        cart,
        setCart,
        dates,
        setDates,
        bundle,
        setBundle,
        availability,
        add: (id,qty=1) => {const next={variant_id:id,quantity:Number(qty)+(cart.find(l=>l.variant_id===id)?.quantity||0)};if(!canSelect([next],availability,data?.items||[])){notify("Barang atau jumlah yang dipilih tidak tersedia.");return;}add(id,qty);},
        choose: setChoose,
        previewPackage,
        legacyPackage,
        selectPackage: b => {
          if (!b) { selectPackage(null); notify("Paket dilepas. Barang pilihanmu tetap ada."); return true; }
          if (!b.recipe?.length || !canSelect(previewPackage(b),availability,data?.items||[])) {notify("Paket atau barang pilihanmu tidak tersedia untuk jadwal ini.");return false;}
          selectPackage(b);notify("Isi paket diterapkan ke keranjang.");return true;
        },
        addBundle: b => {
          if (!b.recipe?.length || !canSelect(previewPackage(b),availability,data?.items||[])) {notify("Paket tidak tersedia untuk jadwal ini.");return;}
          selectPackage(b);notify("Isi paket diterapkan ke keranjang.");go("/keranjang");
        },
      }}
    >
      {!data ? (
        error ? (
          <Empty title="Belum dapat terhubung" description={error}>
            <Button onClick={reload}>Coba Lagi</Button>
          </Empty>
        ) : (
          <Loading />
        )
      ) : path.startsWith("/admin") ? (
        <div key="/admin" className="page-transition">
          <Admin />
        </div>
      ) : path.startsWith("/nota/") ? (
        <div key={path} className="page-transition">
          <Invoice token={path.split("/")[2]} />
        </div>
      ) : path === "/masuk" ? (
        <div key="/masuk" className="page-transition">
          <Login />
        </div>
      ) : (
        <Shell>
          {path === "/" ? (
            <Home />
          ) : path === "/katalog" ? (
            <Catalog />
          ) : path.startsWith("/produk/") ? (
            <ProductDetail key={path} productId={path.split("/")[2]} />
          ) : path === "/paket" ? (
            <Packages />
          ) : path === "/keranjang" ? (
            <Cart />
          ) : ["/akun", "/lacak"].includes(path) ? (
            <TrackBooking />
          ) : path === "/tanya-admin" ? (
            <Reservation key="inquiry" inquiry />
          ) : path === "/reservasi" ? (
            <Reservation key="reserve" />
          ) : path.startsWith("/booking/") ? (
            <BookingStatus token={path.split("/")[2]} />
          ) : path === "/tentang" ? (
            <About />
          ) : (
            <Empty title="Halaman tidak ditemukan" />
          )}
        </Shell>
      )}
      {choose ? (
        <Choose product={choose} onClose={() => setChoose(null)} />
      ) : null}
      <Toast message={toast} onClose={() => setToast("")} />
    </C.Provider>
  );
}