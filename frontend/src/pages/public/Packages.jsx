import { canSelect } from "../../utils/rentalFlow";
import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Dates } from "../../components/booking";
import { Photo } from "../../components/product";
import { Badge, Button, Pagination, Title } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { money } from "../../utils";

const PER_PAGE = 6;

export function Packages() {
  const { bundles, items, addBundle, availability, previewPackage } = useApp();
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(bundles.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedBundles = bundles.slice(
    (safePage - 1) * PER_PAGE,
    safePage * PER_PAGE,
  );

  return (
    <div className="container page">
      <Title
        title="Lebih praktis dengan Paket Hemat"
        description="Perlengkapan saling melengkapi, harga lebih hemat, cerita lebih seru."
      />
      <Dates />
      <div className="package-grid" key={`pkg-page-${safePage}`}>
        {pagedBundles.map((b) => {
          const ready = !!b.recipe.length && canSelect(previewPackage(b),availability,items);
          const price =
            b.recipe.reduce(
              (s, r) =>
                s +
                (items.find((p) =>
                  p.variants.some((v) => v.id === r.variant_id),
                )?.price || 0) *
                  r.quantity,
              0,
            ) - b.discount_per_day;
          return (
            <article className="package-card" key={b.id}>
              <Photo product={b} />
              <div className="product-body">
                <Badge status={ready?"available":"cancelled"}>{ready?"Tersedia":"Stok Full Disewa"}</Badge>
                <h2>{b.name}</h2>
                <p>{b.description}</p>
                <div className="package-items">
                  {b.recipe.map((r) => (
                    <p key={r.variant_id} className="row">
                      <CheckCircle2 size={15} />
                      {
                        items.find((p) =>
                          p.variants.some((v) => v.id === r.variant_id),
                        )?.name
                      }{" "}
                      × {r.quantity}
                    </p>
                  ))}
                </div>
                <div className="package-footer">
                  <hr />
                  <h3 className="price">
                    {money(price)}
                    <small> / hari</small>
                  </h3>
                  <Button className="full" disabled={!ready} onClick={() => addBundle(b)}>
                    Pilih Paket
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <Pagination
        page={safePage}
        totalItems={bundles.length}
        perPage={PER_PAGE}
        onChange={setPage}
      />
    </div>
  );
}
