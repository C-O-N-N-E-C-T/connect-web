/** OSP-72: previous / next pager for lists without a total count. */
export function Pagination({
  page,
  hasNext,
  disabled = false,
  summary,
  onChange,
}: {
  page: number;
  hasNext: boolean;
  disabled?: boolean;
  /** e.g. "Kayıt 1–25 · sayfa başına 25". */
  summary?: string;
  onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Sayfalama" className="pagination">
      <button type="button" className="button-secondary" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
        Önceki
      </button>
      <span aria-live="polite" className="pagination-page">
        Sayfa {page}
      </span>
      <button type="button" className="button-secondary" disabled={disabled || !hasNext} onClick={() => onChange(page + 1)}>
        Sonraki
      </button>
      {summary && <span className="pagination-summary">{summary}</span>}
    </nav>
  );
}
