import { useState, type ReactNode } from 'react'
import { t as tr } from '../lib/i18n'
import { toast } from '../lib/toast'

/** Un bouton qui attend la réponse de la base : pas de double clic. `run` renvoie un message d'erreur, ou null. */
export function Go({ run, ok, children, className }: { run: () => Promise<string | null>; ok?: string; children: ReactNode; className: string }) {
  const [busy, setBusy] = useState(false)
  return <button type="button" className={className} disabled={busy} onClick={async () => { setBusy(true); const e = await run(); setBusy(false); if (e) toast(tr(e), { tone: 'down' }); else if (ok) toast(ok) }}>{children}</button>
}
