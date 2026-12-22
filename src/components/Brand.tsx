/** Logo Cardora : deux cartes en éventail, d'une seule couleur (celle du texte). */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo">
      <rect x="4.5" y="6" width="14" height="20" rx="3" transform="rotate(-14 11.5 16)" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="12" y="5" width="14" height="20" rx="3" transform="rotate(9 19 15)" fill="currentColor" />
      <path d="M19.4 10.6c.4 2.6 1.2 3.4 3.8 3.8-2.6.4-3.4 1.2-3.8 3.8-.4-2.6-1.2-3.4-3.8-3.8 2.6-.4 3.4-1.2 3.8-3.8Z" fill="rgb(var(--paper))" transform="rotate(9 19 15)" />
    </svg>
  )
}

export function Brand() {
  return <span className="brand"><Logo />Cardora</span>
}
