import React from "react";
import {
  Armchair,
  Backpack,
  Flame,
  Footprints,
  Lightbulb,
  ShieldCheck,
  Tent,
  Utensils,
  Wind,
} from "lucide-react";

const icons = [
  Footprints,
  Backpack,
  Armchair,
  Tent,
  Wind,
  ShieldCheck,
  Flame,
  Utensils,
  Lightbulb,
  Footprints,
  Wind,
  ShieldCheck,
];

const PRODUCT_PHOTOS = [
  ["arei sentani", "Arei_Sentani_55L.jpg"],
  ["arei sindoro", "Arei_Sindoro_45L.jpg"],
  ["bantal tiup", "Bantal_Tiup.jpg"],
  ["baselayer", "Baselayer.jpg"],
  ["baterai", "Baterai_AA_dan_AAA.jpg"],
  ["pangrango", "Big_Adventure_Pangrango_2P.jpg"],
  ["tambora", "Big_Adventure_Tambora_2P.jpg"],
  ["body warmer", "Body_Warmer.jpg"],
  ["carrier 30", "Carrier_30L.jpg"],
  ["carrier 45", "Carrier_45L.jpg"],
  ["carrier 60", "Carrier_60L.jpg"],
  ["celana", "Celana_Hiking.jpg"],
  ["daypack", "Daypack.jpg"],
  ["drybag", "Drybag.jpg"],
  ["ecosavior 45l (varian oranye", "Eiger_Ecosavior_45L_Oranye_Biru.jpg"],
  ["ecosavior 45l oranye", "Eiger_Ecosavior_45L_Oranye_Biru.jpg"],
  ["ecosavior 45l (varian putih", "Eiger_Ecosavior_45L_Putih_Cokelat.jpg"],
  ["ecosavior 45l putih", "Eiger_Ecosavior_45L_Putih_Cokelat.jpg"],
  ["ecosavior", "Eiger_Ecosavior_45L_Putih_Cokelat.jpg"],
  ["phalanger", "Eiger_Phalanger_35L.jpg"],
  ["emergency blanket", "Emergency_Blanket.jpg"],
  ["flysheet", "Flysheet.jpg"],
  ["foot warmer", "Foot_Warmer.jpg"],
  ["gaiter", "Gaiter.jpg"],
  ["gas", "Gas.jpg"],
  ["gelas", "Gelas.jpg"],
  ["paket grill a", "Paket_Grill_A.jpg"],
  ["paket grill b", "Paket_Grill_B.jpg"],
  ["paket grill c", "Paket_Grill_C.jpg"],
  ["paket grill", "Paket_Grill_A.jpg"],
  ["grill pan", "Grill_Pan.jpg"],
  ["hammock", "Hammock.jpg"],
  ["hand warmer", "Hand_Warmer.jpg"],
  ["headlamp", "Headlamp.jpg"],
  ["paket tektok", "Paket_Tektok.jpg"],
  ["hydropack", "Hydropack.jpg"],
  ["jaket fit body", "Jaket_Fit_Body.jpg"],
  ["jaket gorpcore", "Jaket_Gorpcore.jpg"],
  ["jaket puffer", "Jaket_Puffer.jpg"],
  ["jas hujan", "Jas_Hujan.jpg"],
  ["jerigen", "Jerigen.jpg"],
  ["kacamata", "Kacamata.jpg"],
  ["kaos kaki", "Kaos_Kaki.jpg"],
  ["kompor besar", "Kompor_Besar.jpg"],
  ["kompor bulat", "Kompor_Bulat.jpg"],
  ["kompor kecil", "Kompor_Kecil.jpg"],
  ["kompor", "Kompor_Kecil.jpg"],
  ["kursi lipat", "Kursi_Lipat.jpg"],
  ["lampu hias", "Lampu_Hias.jpg"],
  ["lampu sorot", "Lampu_Sorot_LED.jpg"],
  ["lampu tenda", "Lampu_Tenda.jpg"],
  ["matras", "Matras.jpg"],
  ["meja lipat", "Meja_Lipat.jpg"],
  ["monte sigma 60l (varian hitam abu", "Monte_Sigma_60L_Hitam_Abu.jpg"],
  ["monte sigma 60l hitam abu", "Monte_Sigma_60L_Hitam_Abu.jpg"],
  ["monte sigma", "Monte_Sigma_60L_Hitam.jpg"],
  ["nesting", "Nesting_1_Set.jpg"],
  ["paket masak", "Nesting_1_Set.jpg"],
  ["pisau", "Pisau.jpg"],
  ["powerbank", "Powerbank_10000mAh.jpg"],
  ["rain cover", "Rain_Cover.jpg"],
  ["raincover", "Rain_Cover.jpg"],
  ["sarung tangan", "Sarung_Tangan.jpg"],
  ["senter", "Senter.jpg"],
  ["sepatu", "Sepatu_Hiking.jpg"],
  ["sleeping bag", "Sleeping_Bag.jpg"],
  ["tas summit", "Tas_Summit.jpg"],
  ["tempat telor", "Tempat_Telor.jpg"],
  ["tempat telur", "Tempat_Telor.jpg"],
  ["tenda 2p", "Tenda_2P.jpg"],
  ["paket 2 orang", "Tenda_2P.jpg"],
  ["tenda 3-4p", "Tenda_3-4P.jpg"],
  ["paket 3-4 orang", "Tenda_3-4P.jpg"],
  ["paket 4 orang", "Paket_4_Orang.jpg"],
  ["tenda 4-5p", "Tenda_4-5P.jpg"],
  ["paket 6 orang", "Paket_6_Orang.jpg"],
  ["tenda 6p", "Tenda_6P.jpg"],
  ["paket pendakian", "Carrier_45L.jpg"],
  ["terpal", "Terpal.jpg"],
  ["tikar", "Tikar.jpg"],
  ["topi", "Topi.jpg"],
  ["trekking pole", "Trekking_Pole.jpg"],
  ["tripod", "Tripod.jpg"],
];

function resolveLocalPhoto(product) {
  if (product?.photo_url) return product.photo_url;
  const name = String(product?.name || "").toLowerCase();
  if (!name) return "";
  for (const [key, file] of PRODUCT_PHOTOS) {
    if (name.includes(key)) return "/assets/products/" + file;
  }
  return "";
}

export function Photo({ product, className = "" }) {
  const i = Number(product?.image) || 0,
    I = icons[i] || Tent;
  const src = resolveLocalPhoto(product);
  return (
    <div className={"photo " + className}>
      {src ? (
        <img
          className="uploaded-photo"
          src={src}
          alt={product?.name || "Perlengkapan outdoor"}
          loading="lazy"
          decoding="async"
        />
      ) : i < 4 ? (
        <img
          src="/assets/gear.jpg"
          alt={product?.name || "Perlengkapan outdoor"}
          loading="lazy"
          decoding="async"
          style={{
            left: -(i % 2) * 100 + "%",
            top: -Math.floor(i / 2) * 100 + "%",
          }}
        />
      ) : (
        <div className="gear-icon">
          <I size={80} strokeWidth={1.1} />
          <span>{product?.category}</span>
        </div>
      )}
    </div>
  );
}
