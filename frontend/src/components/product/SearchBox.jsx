import React from "react";
import { Loader2, Search, Sparkles } from "lucide-react";

export function SearchBox({ value, onChange, onSearch, loading = false }) {
  return (
    <form
      className="smart-search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch?.(value);
      }}
    >
      <span
        role="button"
        tabIndex={0}
        style={{ cursor: "pointer" }}
        title="Klik untuk mencari rekomendasi AI"
        onClick={() => onSearch?.(value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSearch?.(value);
          }
        }}
      >
        <Sparkles size={16} />
        Pencarian pintar
      </span>
      <input
        aria-label="Cari perlengkapan"
        placeholder="Cari perlengkapan atau ceritakan rencana pendakianmu…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="submit"
        className="icon-btn"
        aria-label="Cari"
        disabled={loading}
      >
        {loading ? <Loader2 size={20} className="spin" /> : <Search size={22} />}
      </button>
    </form>
  );
}
