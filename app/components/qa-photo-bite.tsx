// Same outline as /brand-bite.svg. A square aligned to the short side avoids
// scaling the scallops independently or relying on an external mask request.
export function QaPhotoBite() {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMaxYMin meet" aria-hidden="true" focusable="false"
      style={{ position: "absolute", right: -2, top: -2, width: "calc(var(--corner, 55%) + 2px)",
        height: "calc(var(--corner, 55%) + 2px)", fill: "var(--paper, #f7f4ee)", pointerEvents: "none" }}>
      <path d="M4 0H100V97C82 103 65 92 60 75C40 81 19 65 24 43C7 39-3 20 4 0Z" />
    </svg>
  );
}
