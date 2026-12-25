'use client'
import { useCallback, useEffect, useState } from 'react'
import { Copy, Download, MessageCircle, QrCode, RefreshCw, Share2 } from 'lucide-react'
import QR from 'qrcode'
import { supabase } from '@/lib/supabase'
import { enterAsGuest, friendly, inviteUrl } from '@/lib/plan'
import { getMeta, setMeta } from '@/lib/db'
import { sync } from '@/lib/sync'
import { usePlan, usePending } from './app'
import { useProviders } from './access'
import { Btn, Note, Sheet } from './ui'
import type { Member } from '@/lib/types'

/** Para un plan creado sin conexión: lo sube y lo deja listo para invitar. */
export function Connect() {
  const prov = useProviders(),
    { toast } = usePlan(),
    [busy, setBusy] = useState(false)
  if (!prov) return <p className="text-sm text-gris">Comprobando la conexión…</p>
  if (!prov.anonymous)
    return (
      <Note>
        {prov.reachable
          ? 'El acceso todavía no está activado en el servidor. Tus datos están guardados en este móvil y se subirán cuando se active.'
          : 'No hay conexión con el servidor. Tus datos están guardados en este móvil.'}
      </Note>
    )
  return (
    <Btn
      full
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await enterAsGuest()
          await sync()
          toast('Plan sincronizado: ya puedes invitar')
        } catch (e) {
          toast(friendly((e as Error).message), { bad: true })
        } finally {
          setBusy(false)
        }
      }}
    >
      Conectar este plan
    </Btn>
  )
}

type Shown = { code: string; url: string; qr: string }
/** Invitación personal de una plaza: código, QR y enlace. Sirve una sola vez. */
export function InviteSheet({
  member,
  onClose,
  onChange,
}: {
  member: Member | null
  onClose: () => void
  onChange?: () => void
}) {
  const { event, toast } = usePlan(),
    { waiting } = usePending()
  const [shown, setShown] = useState<Shown | null>(null),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  const show = useCallback(async (code: string) => {
    const url = inviteUrl(code)
    setShown({
      code,
      url,
      qr: await QR.toDataURL(url, {
        width: 720,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#5a0a1b', light: '#ffffff' },
      }),
    })
  }, [])
  // El código solo se conoce al crearlo: se guarda en este móvil para volver a enseñarlo mientras siga valiendo
  useEffect(() => {
    setShown(null)
    setErr('')
    if (!member || !supabase) return
    void (async () => {
      const saved = await getMeta<{ id: string; code: string }>('codigo:' + member.id)
      if (!saved) return
      const { data } = await supabase!.from('invitations').select('used_at,revoked_at').eq('id', saved.id).maybeSingle()
      if (data && !data.used_at && !data.revoked_at) await show(saved.code)
    })()
  }, [member, show])
  const create = async () => {
    setBusy(true)
    setErr('')
    try {
      await sync()
      const { data, error } = await supabase!.rpc('invite_member', { p_member: member!.id })
      if (error) throw error
      const { data: last } = await supabase!
        .from('invitations')
        .select('id')
        .eq('member_id', member!.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .single()
      await setMeta('codigo:' + member!.id, { id: last!.id, code: data })
      await show(data as string)
      onChange?.()
    } catch (e) {
      setErr(friendly((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  const text = shown
    ? `${member?.display_name}, esta es tu invitación personal para «${event.name}»${member?.username ? ` (tu usuario es @${member.username})` : ''}. No la reenvíes: solo sirve una vez.\nCódigo: ${shown.code}\n${shown.url}`
    : ''
  const copy = async (s: string, done: string) => {
    await navigator.clipboard.writeText(s)
    toast(done)
  }
  const share = async () => {
    if (navigator.share) await navigator.share({ title: event.name, text }).catch(() => {})
    else await copy(text, 'Invitación copiada')
  }
  return (
    <Sheet open={!!member} onClose={onClose} title={`Invitación de ${member?.display_name ?? ''}`}>
      <div className="space-y-4 text-center">
        <p className="text-gris">Es personal: quien la use entra como esta persona. Envíasela solo a ella.</p>
        {shown ? (
          <>
            <div className="tarjeta mx-auto w-fit p-3">
              <img
                src={shown.qr}
                alt={'Código QR de la invitación de ' + member?.display_name}
                width={230}
                height={230}
              />
            </div>
            <p className="text-2xl font-extrabold tracking-wider tabular-nums" data-testid="codigo">
              {shown.code}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Btn kind="white" onClick={() => void copy(shown.code, 'Código copiado')}>
                <Copy size={18} />
                Copiar código
              </Btn>
              <Btn kind="white" onClick={() => void copy(shown.url, 'Enlace copiado')}>
                <Copy size={18} />
                Copiar enlace
              </Btn>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                className="pulsar inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-4 text-[15px] font-semibold shadow-suave"
                href={shown.qr}
                download={`invitacion-${member?.display_name}.png`}
              >
                <Download size={18} />
                Guardar QR
              </a>
              <a
                className="pulsar inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-4 text-[15px] font-semibold shadow-suave"
                href={'https://wa.me/?text=' + encodeURIComponent(text)}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={18} />
                WhatsApp
              </a>
            </div>
            <Btn full onClick={() => void share()}>
              <Share2 size={18} />
              Compartir
            </Btn>
            <button
              type="button"
              disabled={busy}
              onClick={() => void create()}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-granate"
            >
              <RefreshCw size={16} />
              Generar otro y anular este
            </button>
          </>
        ) : (
          <>
            <Btn full className="min-h-14" disabled={busy || waiting > 0} onClick={() => void create()}>
              <QrCode size={20} />
              {busy ? 'Creando…' : waiting > 0 ? 'Terminando de guardar…' : 'Crear invitación'}
            </Btn>
            <p className="text-sm text-gris">
              Si ya le enviaste una y no la ha usado, al crear otra la anterior deja de valer.
            </p>
          </>
        )}
        {err && (
          <div role="alert">
            <Note tone="red">{err}</Note>
          </div>
        )}
      </div>
    </Sheet>
  )
}
