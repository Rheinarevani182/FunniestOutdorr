import { useEffect, useState } from "react";

export const APPEARANCE_KEY = "fo-admin-appearance-v1";
const EVENT = "fo-admin-appearance-change";
const defaults = { mode: "auto", size: 16 };
export function normalizeAppearance(value) {
  const number = Number(value?.size);
  return { mode: value?.mode === "custom" ? "custom" : "auto", size: Number.isFinite(number) ? Math.min(22, Math.max(14, Math.round(number))) : 16 };
}
function read() {
  try { return normalizeAppearance(JSON.parse(localStorage.getItem(APPEARANCE_KEY)) || defaults); }
  catch { return defaults; }
}
export function useAdminAppearance() {
  const [appearance, setAppearance] = useState(read);
  const [persisted, setPersisted] = useState(true);
  useEffect(() => {
    const local = e => setAppearance(normalizeAppearance(e.detail));
    const other = e => { if (e.key === APPEARANCE_KEY || e.key === null) setAppearance(read()); };
    window.addEventListener(EVENT, local);
    window.addEventListener("storage", other);
    return () => { window.removeEventListener(EVENT, local); window.removeEventListener("storage", other); };
  }, []);
  const change = value => {
    const next = normalizeAppearance(value);
    try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next)); setPersisted(true); }
    catch { setPersisted(false); }
    setAppearance(next);
    window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  };
  return {
    appearance, change, persisted,
    appearanceProps: {
      "data-font-mode": appearance.mode,
      "data-large-font": appearance.mode === "custom" && appearance.size >= 18 ? "true" : "false",
      style: { "--staff-custom-size": appearance.size + "px" },
    },
  };
}
