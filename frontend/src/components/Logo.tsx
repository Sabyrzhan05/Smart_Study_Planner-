export default function Logo({ size = 32, light = false }: { size?: number; light?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="8" fill={light ? '#1b2340' : 'rgba(255,255,255,0.1)'} />
      <path d="M7 23c4 0 4-12 9-12s5 6 9 6" fill="none" stroke="#f6d743" strokeWidth="3" strokeLinecap="round" />
      <circle cx="7" cy="23" r="2.5" fill="#fff" />
      <circle cx="25" cy="17" r="2.5" fill="#f6d743" />
    </svg>
  );
}
