import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { t as tr } from '../lib/i18n'
import { acceptCall, flipCam, hangUp, isBack, startCall, toggleCam, toggleMic, useCall } from '../lib/call'
import { useChats } from '../lib/chat'
import { personOf, useFriends } from '../lib/friends'
import { toast } from '../lib/toast'
import { Face } from './Face'
import { ICam, IFlip, IMic, IPhone } from './Icons'
import { Sheet } from './Sheet'

const TOLD = 'cardora-appel-explique'
/** Appeler un ami : la voix, ou la vidéo pour lui montrer ses cartes. La première fois, on explique comment ça marche. */
export function CallButtons({ id, name }: { id: string; name: string }) {
  const { status } = useChats(), call = useCall()
  const [ask, setAsk] = useState<null | boolean>(null)
  if (status !== 'ok') return null
  const go = async (video: boolean) => { const e = await startCall(id, video); if (e) toast(tr(e), { tone: 'down' }) }
  const tap = (video: boolean) => { let told = false; try { told = !!localStorage.getItem(TOLD) } catch { /* privé */ } if (told) go(video); else setAsk(video) }
  return (
    <span className="cl-btns">
      <button type="button" disabled={!!call} onClick={() => tap(false)} aria-label={tr('Appeler {p}', { p: name })}><IPhone /></button>
      <button type="button" disabled={!!call} onClick={() => tap(true)} aria-label={tr('Appeler {p} en vidéo', { p: name })}><ICam /></button>
      {ask !== null && <Sheet title={ask ? tr('Appeler {p} en vidéo', { p: name }) : tr('Appeler {p}', { p: name })} onClose={() => setAsk(null)} foot={<button type="button" className="btn primary" onClick={() => { const v = ask; try { localStorage.setItem(TOLD, '1') } catch { /* privé */ } setAsk(null); go(v) }}>{tr('Appeler')}</button>}>
        <ul className="cl-say">
          <li>{tr('Ton ami doit avoir Cardora ouvert : son écran sonne pendant 35 secondes.')}</li>
          <li>{tr('L’appel va directement de ton appareil au sien. Cardora n’écoute pas et n’enregistre rien.')}</li>
          <li>{tr('Pour ça, vos deux appareils échangent leur adresse internet. N’appelle que des personnes que tu connais.')}</li>
          <li>{tr('Certains réseaux mobiles bloquent ce genre d’appel. Si ça ne passe pas, essayez en wifi.')}</li>
        </ul>
      </Sheet>}
    </span>
  )
}

const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
function Video({ stream, muted, className }: { stream?: MediaStream; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => { const v = ref.current; if (v && v.srcObject !== (stream ?? null)) { v.srcObject = stream ?? null; v.play().catch(() => {}) } })
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />
}
/** La sonnerie : deux notes douces, faites par l'appareil. */
function useRing(on: boolean) {
  useEffect(() => {
    if (!on) return
    let ctx: AudioContext | null = null
    try { ctx = new AudioContext() } catch { return }
    const c = ctx, note = (f: number, at: number) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g).connect(c.destination); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.12, at + .03); g.gain.exponentialRampToValueAtTime(.001, at + .5); o.start(at); o.stop(at + .55) }
    const ring = () => { note(660, c.currentTime); note(880, c.currentTime + .22); navigator.vibrate?.([180, 90, 180]) }
    ring(); const id = window.setInterval(ring, 2200)
    return () => { window.clearInterval(id); c.close().catch(() => {}); navigator.vibrate?.(0) }
  }, [on])
}

/** L'écran d'appel, par-dessus toutes les pages. */
export function CallHost() {
  const c = useCall(), s = useFriends()
  const [, tick] = useState(0)
  const live = c?.step === 'on', incoming = !!c && !c.mine && c.step === 'ring'
  useEffect(() => { if (!live) return; const id = window.setInterval(() => tick(x => x + 1), 1000); return () => window.clearInterval(id) }, [live])
  useRing(incoming)
  const main = useRef<HTMLDivElement>(null)
  useEffect(() => { if (c?.id) main.current?.focus() }, [c?.id])
  if (!c) return null
  const p = personOf(s, c.who), name = p?.pseudo ?? tr('Un ami')
  const say = c.step === 'end' ? tr(c.why ?? 'Appel terminé') : live ? time(Math.max(0, Math.round((Date.now() - c.since) / 1000))) : c.step === 'join' ? tr('Connexion…') : c.mine ? tr('Ça sonne…') : c.video ? tr('t’appelle en vidéo') : tr('t’appelle')
  const wide = live && c.video && !!c.remote
  return createPortal(
    <div className={'cl' + (wide ? ' vid' : '') + (c.step === 'ring' ? ' bell' : '')} role="dialog" aria-modal="true" aria-label={tr('Appel avec {p}', { p: name })} tabIndex={-1} ref={main}>
      {c.remote && <Video stream={c.remote} className={'cl-far' + (wide ? '' : ' off')} />}
      <div className="cl-id"><Face photo={p?.photo} name={name} size={wide ? 44 : 132} /><h2>{name}</h2><p role="status" className="num">{say}</p></div>
      {c.video && c.local && c.step !== 'end' && <Video stream={c.local} muted className={'cl-me' + (isBack() ? '' : ' flip') + (c.cam ? '' : ' off')} />}
      {c.step !== 'end' && <div className="cl-acts">
        {incoming ? <>
          <span><button type="button" className="no" onClick={hangUp} aria-label={tr('Refuser')}><IPhone /></button>{tr('Refuser')}</span>
          <span><button type="button" className="yes" onClick={() => acceptCall()} aria-label={tr('Décrocher')}><IPhone /></button>{tr('Décrocher')}</span></> : <>
          <span><button type="button" aria-pressed={c.muted} onClick={toggleMic} aria-label={c.muted ? tr('Remettre le micro') : tr('Couper le micro')}><IMic />{c.muted && <i />}</button>{tr('Micro')}</span>
          {c.video && <><span><button type="button" aria-pressed={!c.cam} onClick={toggleCam} aria-label={c.cam ? tr('Couper la caméra') : tr('Remettre la caméra')}><ICam />{!c.cam && <i />}</button>{tr('Caméra')}</span>
            <span><button type="button" onClick={() => flipCam()} aria-label={tr('Changer de caméra')}><IFlip /></button>{tr('Retourner')}</span></>}
          <span><button type="button" className="no" onClick={hangUp} aria-label={tr('Raccrocher')}><IPhone /></button>{tr('Raccrocher')}</span></>}
      </div>}
    </div>, document.body)
}
