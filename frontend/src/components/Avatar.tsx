import { mediaSrc } from '@/lib/api';

const TONES = ['#3b5bdb', '#0c8599', '#2f9e44', '#e67700', '#c2255c', '#7048e8'];

export default function Avatar({ name, src, size = 40, className = '' }: { name: string; src?: string | null; size?: number; className?: string }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  const tone = TONES[(name.charCodeAt(0) || 0) % TONES.length];
  const url = mediaSrc(src);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold text-white ${className}`}
      style={{ width: size, height: size, background: url ? 'var(--color-line)' : tone, fontSize: size * 0.38 }}
    >
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : initials}
    </span>
  );
}
