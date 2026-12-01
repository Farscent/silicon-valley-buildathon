export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M24 8H7a3 3 0 0 0 0 6h21v12H7a3 3 0 0 1-3-3V11"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m12 20 3 3 6-6"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Logo() {
  return (
    <div className="brand" aria-label="FinCheck — Financial Check">
      <span>
        <LogoMark />
      </span>
      FinCheck
    </div>
  );
}
