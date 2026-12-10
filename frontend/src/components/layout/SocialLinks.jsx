import React from "react";
import { useApp } from "../../context/AppContext";
import { waLink } from "../../utils";

export function SocialLinks() {
  const { settings: s } = useApp();
  const links = [
    ["Instagram", s.instagram],
    ["TikTok", s.tiktok],
    ["Google Maps", s.maps],
    [
      "WhatsApp",
      s.phone
        ? waLink(
            s.phone,
            "Halo Funniest Outdoor, saya ingin menanyakan sewa alat.",
          )
        : "",
    ],
  ].filter(([, url]) => url);
  if (!links.length) return null;
  return (
    <div className="social-links">
      {links.map(([label, url]) => (
        <a key={label} href={url} target="_blank" rel="noreferrer">
          {label}
        </a>
      ))}
    </div>
  );
}