export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand_mark" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeDasharray="62 13.4" transform="rotate(-60 16 16)" />
      <circle cx="16" cy="16" r="5.5" fill="currentColor" />
    </svg>
  );
}
