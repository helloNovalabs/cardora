import { useSyncExternalStore } from 'react'
import { rpc, sendMsg, setCallHandler } from './chat'
import { isUuid } from './friendData'

/**
 * Appel entre deux amis. La base porte seulement la sonnerie et la réponse ; le son et l'image vont directement
 * d'un appareil à l'autre (WebRTC, chiffré). Sans serveur relais, certains réseaux mobiles peuvent refuser l'appel : on le dit.
 */
export interface Call { id: string; who: string; mine: boolean; video: boolean; step: 'ring' | 'join' | 'on' | 'end'; since: number; muted: boolean; cam: boolean; why?: string; local?: MediaStream; remote?: MediaStream }
let call: Call | null = null
const step = (): Call['step'] | undefined => call?.step
const subs = new Set<() => void>()
const set = (c: Call | null) => { call = c; subs.forEach(f => f()) }
const patch = (c: Partial<Call>) => { if (call) set({ ...call, ...c }) }
export const useCall = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => call)

let pc: RTCPeerConnection | null = null, offer = '', timer = 0
const ICE: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }
const send = (t: 'ring' | 'yes' | 'no' | 'bye', more: Record<string, unknown> = {}) => (call ? rpc('call_signal', { p_to: call.who, p_data: { t, id: call.id, ...more } }) : Promise.resolve({ bad: 'error' as const, data: undefined }))

function clean() {
  window.clearTimeout(timer)
  call?.local?.getTracks().forEach(t => t.stop())
  if (pc) { pc.onconnectionstatechange = null; pc.ontrack = null; pc.close() }
  pc = null; offer = ''
}
/** Termine. `why` reste affiché quelques secondes. */
function end(why: string) {
  if (!call || call.step === 'end') return
  const c = call, secs = c.step === 'on' ? Math.round((Date.now() - c.since) / 1000) : 0
  clean()
  // L'appelant laisse une trace dans la discussion : appel manqué, ou sa durée
  if (c.mine && c.id) sendMsg(c.who, false, { call: secs ? { r: 'done', s: secs } : { r: 'missed', s: 0 } })
  set({ ...c, step: 'end', why, local: undefined, remote: undefined })
  timer = window.setTimeout(() => { if (call?.id === c.id) set(null) }, 2600)
}
const FAIL = 'L’appel n’a pas pu passer. Essayez tous les deux en wifi.'

async function mic(video: boolean) {
  const audio = { echoCancellation: true, noiseSuppression: true }
  return navigator.mediaDevices.getUserMedia({ audio, ...(video ? { video: { facingMode: 'user', width: { ideal: 960 } } } : {}) })
}
function link(stream: MediaStream) {
  const p = new RTCPeerConnection(ICE), remote = new MediaStream()
  stream.getTracks().forEach(t => p.addTrack(t, stream))
  p.ontrack = e => { remote.addTrack(e.track); patch({ remote }) }
  p.onconnectionstatechange = () => {
    if (p.connectionState === 'connected' && call?.step !== 'on') { window.clearTimeout(timer); patch({ step: 'on', since: Date.now() }) }
    else if (p.connectionState === 'failed') { send('bye'); end(call?.step === 'on' ? 'L’appel a été coupé.' : FAIL) }
  }
  pc = p
  return p
}
/** On attend d'avoir toutes les adresses (2 secondes au plus) : un seul message suffit alors. */
const ready = (p: RTCPeerConnection) => new Promise<string>(ok => {
  const done = () => ok(p.localDescription?.sdp ?? '')
  if (p.iceGatheringState === 'complete') return done()
  const id = window.setTimeout(done, 2000)
  p.onicegatheringstatechange = () => { if (p.iceGatheringState === 'complete') { window.clearTimeout(id); done() } }
})
const noMic = (e: unknown, video: boolean) => ((e as Error)?.name === 'NotAllowedError' ? (video ? 'Autorise le micro et la caméra pour appeler.' : 'Autorise le micro pour appeler.') : 'Aucun micro trouvé sur cet appareil.')

/** Appelle un ami. Renvoie un message d'erreur, ou null. */
export async function startCall(who: string, video: boolean): Promise<string | null> {
  if (call && call.step !== 'end') return 'Tu es déjà en appel.'
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return 'Ce navigateur ne sait pas passer d’appel.'
  window.clearTimeout(timer)
  const id = crypto.randomUUID()
  set({ id, who, mine: true, video, step: 'ring', since: 0, muted: false, cam: video })
  let stream: MediaStream
  try { stream = await mic(video) } catch (e) { if (call?.id === id) set(null); return noMic(e, video) }
  if (call?.id !== id || call.step !== 'ring') { stream.getTracks().forEach(t => t.stop()); return null }
  patch({ local: stream })
  const p = link(stream)
  await p.setLocalDescription(await p.createOffer())
  const sdp = await ready(p)
  if (call?.id !== id || call.step !== 'ring') return null
  const r = await send('ring', { video, sdp })
  if (r.bad || r.data !== 'ok') { const why = r.data === 'trop' ? 'Beaucoup d’appels cette heure-ci. Réessaie plus tard.' : r.data === 'ferme' ? 'Vous n’êtes plus amis.' : 'Pas pu appeler. Vérifie ta connexion internet.'; clean(); set(null); return why }
  timer = window.setTimeout(() => { send('bye'); end('Pas de réponse. Ton ami doit avoir Cardora ouvert pour décrocher.') }, 35000)
  return null
}
export async function acceptCall() {
  if (!call || call.mine || call.step !== 'ring') return
  const id = call.id, sdp = offer
  window.clearTimeout(timer)
  patch({ step: 'join' })
  try {
    const stream = await mic(call.video)
    if (call?.id !== id || step() !== 'join') { stream.getTracks().forEach(t => t.stop()); return }
    patch({ local: stream })
    const p = link(stream)
    await p.setRemoteDescription({ type: 'offer', sdp })
    await p.setLocalDescription(await p.createAnswer())
    const back = await ready(p)
    if (call?.id !== id) return
    const r = await send('yes', { sdp: back })
    if (r.bad || r.data !== 'ok') { end(FAIL); return }
    timer = window.setTimeout(() => { if (call?.id === id && call.step === 'join') { send('bye'); end(FAIL) } }, 20000)
  } catch (e) { if (call?.id === id) { send('no'); end(noMic(e, call.video)) } }
}
export function hangUp() {
  if (!call || call.step === 'end') return
  const no = !call.mine && call.step === 'ring'
  send(no ? 'no' : 'bye')
  if (no) { clean(); set(null) } else end('Appel terminé')
}
export function toggleMic() { const t = call?.local?.getAudioTracks()[0]; if (t) { t.enabled = !t.enabled; patch({ muted: !t.enabled }) } }
export function toggleCam() { const t = call?.local?.getVideoTracks()[0]; if (t) { t.enabled = !t.enabled; patch({ cam: t.enabled }) } }
let back = false
/** Passe à la caméra du dos : pour montrer une carte. */
export async function flipCam() {
  const old = call?.local?.getVideoTracks()[0], id = call?.id
  if (!old || !call?.local || !pc) return
  try {
    back = !back
    old.stop()
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: back ? 'environment' : 'user', width: { ideal: 1280 } } }), t = s.getVideoTracks()[0]
    if (call?.id !== id || !call?.local || !pc) { t.stop(); return }
    await pc.getSenders().find(x => x.track?.kind === 'video' || x.track === old)?.replaceTrack(t)
    patch({ local: new MediaStream([...call.local.getAudioTracks(), t]), cam: true })
  } catch { patch({ cam: false }) }
}
export const isBack = () => back

export function startCalls() {
  setCallHandler(d => {
    const { t, id, from, sdp } = d
    if (!isUuid(id) || !isUuid(from)) return
    if (t === 'ring') {
      if (typeof sdp !== 'string' || sdp.length > 20000) return
      // Déjà occupé : l'autre l'apprend tout de suite
      if (call && call.step !== 'end') { rpc('call_signal', { p_to: from, p_data: { t: 'no', id, busy: true } }); return }
      window.clearTimeout(timer)
      offer = sdp; back = false
      set({ id, who: from, mine: false, video: d.video === true, step: 'ring', since: 0, muted: false, cam: d.video === true })
      timer = window.setTimeout(() => { if (call?.id === id && call.step === 'ring') { clean(); set(null) } }, 40000)
      return
    }
    if (!call || call.id !== id || call.who !== from) return
    if (t === 'yes' && call.mine && call.step === 'ring' && typeof sdp === 'string' && pc) {
      window.clearTimeout(timer)
      patch({ step: 'join' })
      pc.setRemoteDescription({ type: 'answer', sdp }).catch(() => end(FAIL))
      timer = window.setTimeout(() => { if (call?.id === id && call.step === 'join') { send('bye'); end(FAIL) } }, 20000)
    } else if (t === 'no') end(d.busy === true ? 'Ton ami est déjà en appel.' : 'Ton ami ne peut pas répondre maintenant.')
    else if (t === 'bye') { if (!call.mine && call.step === 'ring') { clean(); set(null) } else end('Appel terminé') }
  })
  window.addEventListener('pagehide', () => { if (call && call.step !== 'end') send(call.mine || call.step !== 'ring' ? 'bye' : 'no') })
}
