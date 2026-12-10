import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

function buildPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

export function Pagination({ page, totalItems, perPage, onChange }) {
  const totalPages = Math.ceil(totalItems / perPage);
  if (totalPages <= 1) return null;

  const goTo = (nextPage) => {
    const clamped = Math.min(totalPages, Math.max(1, nextPage));
    if (clamped === page) return;
    onChange(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const numbers = buildPageNumbers(page, totalPages);

  return (
    <nav className="pagination" aria-label="Navigasi halaman">
      <button
        type="button"
        className="pagination-nav"
        disabled={page <= 1}
        onClick={() => goTo(page - 1)}
        aria-label="Halaman sebelumnya"
      >
        <ChevronLeft size={16} />
        <span>Sebelumnya</span>
      </button>

      <div className="pagination-pages">
        {numbers.map((item, idx) =>
          item === "..." ? (
            <span key={`ellipsis-${idx}`} className="pagination-ellipsis">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={item === page ? "active" : ""}
              onClick={() => goTo(item)}
              aria-current={item === page ? "page" : undefined}
            >
              {item}
            </button>
          ),
        )}
      </div>

      <button
        type="button"
        className="pagination-nav"
        disabled={page >= totalPages}
        onClick={() => goTo(page + 1)}
        aria-label="Halaman berikutnya"
      >
        <span>Berikutnya</span>
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

