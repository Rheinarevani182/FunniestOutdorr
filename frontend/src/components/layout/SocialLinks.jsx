import React from "react";
import { Instagram, MapPin, MessageCircle, Music2 } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { waLink } from "../../utils";

export function SocialLinks() {
  const { settings: s } = useApp();
  const links = [
    ["Instagram", s.instagram, Instagram],
    ["TikTok", s.tiktok, Music2],
    ["Google Maps", s.maps, MapPin],
    [
      "WhatsApp",
      s.phone
        ? waLink(
            s.phone,
            "Halo Funniest Outdoor, saya ingin menanyakan sewa alat.",
          )
        : "",
      MessageCircle,
    ],
  ].filter(([, url]) => url);
  if (!links.length) return null;
  return (
    <div className="social-links">
      {links.map(([label, url, Icon]) => (
        <a key={label} href={url} target="_blank" rel="noreferrer" className="social-link-item">
          <Icon size={16} aria-hidden="true" />
          <span>{label}</span>
        </a>
      ))}
    </div>
  );
}