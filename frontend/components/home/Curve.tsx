// Bord courbe entre deux bandes de couleur. La couleur vient de `className` (text-…).
const PATHS = {
  // La bande du dessous monte sur celle du dessus
  rise: 'M0,64 C220,128 420,112 700,62 C960,16 1180,-6 1440,40 L1440,121 L0,121 Z',
  fall: 'M0,34 C260,-14 500,8 760,60 C1010,110 1230,124 1440,70 L1440,121 L0,121 Z',
};

export default function Curve({
  shape = 'rise',
  className = '',
}: {
  shape?: keyof typeof PATHS;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 120"
      preserveAspectRatio="none"
      className={`home-curve pointer-events-none block w-full ${className}`}
    >
      <path d={PATHS[shape]} fill="currentColor" />
    </svg>
  );
}
