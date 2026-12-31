// Outils communs aux formulaires publics, à associer aux contrôles de lib/submission-guard.ts.
import type { Ref, RefObject } from "react"
import type ReCAPTCHA from "react-google-recaptcha"

/** Champ piège : hors de l'écran et du clavier, seuls les robots le remplissent. */
export function RobotTrap({ id, inputRef }: { id: string; inputRef: Ref<HTMLInputElement> }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label htmlFor={id}>Ne pas remplir</label>
      <input id={id} name="siteWeb" type="text" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" ref={inputRef} />
    </div>
  )
}

/** Jeton reCAPTCHA, ou null : script bloqué, ou défi fermé sans réponse (Google ne le signale pas). */
export async function captchaToken(ref: RefObject<ReCAPTCHA | null>): Promise<string | null> {
  for (let i = 0; !ref.current && i < 50; i++) await new Promise((r) => setTimeout(r, 100))
  if (!ref.current) return null
  const wait = new Promise<null>((r) => setTimeout(() => r(null), 90_000))
  return Promise.race([ref.current.executeAsync().catch(() => null), wait])
}
