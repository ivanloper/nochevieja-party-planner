'use client'
import { useRef } from 'react'
import { Camera } from 'lucide-react'
import { AVATARS } from '@/lib/icons'
import type { Diet } from '@/lib/types'
import type { Profile } from '@/lib/plan'
import { Avatar, Field, Icon3D, Segmented } from './ui'
export async function squareJpeg(file: Blob, size = 400, q = 0.85) {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }),
    s = Math.min(b.width, b.height),
    c = document.createElement('canvas')
  c.width = c.height = size
  c.getContext('2d')!.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, size, size)
  b.close()
  return new Promise<Blob>((r, j) =>
    c.toBlob(x => (x ? r(x) : j(new Error('No se ha podido leer la foto'))), 'image/jpeg', q),
  )
}
export function AvatarPicker({
  value,
  onChange,
  onPhoto,
}: {
  value: string
  onChange: (a: string) => void
  onPhoto?: (b: Blob) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-7" role="group" aria-label="Elige tu personaje">
        {onPhoto && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="pulsar grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-oro text-granate"
            aria-label="Subir mi foto"
          >
            <Camera size={22} />
          </button>
        )}
        {AVATARS.map(a => (
          <button
            key={a}
            type="button"
            aria-label={'Personaje ' + a}
            aria-pressed={value === a}
            onClick={() => onChange(a)}
            className={`pulsar grid aspect-square place-items-center rounded-2xl ${value === a ? 'bg-[#f9dfe1] ring-2 ring-granate' : 'bg-white shadow-suave'}`}
          >
            <Icon3D e={a} size={36} />
          </button>
        ))}
      </div>
      {onPhoto && (
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="Foto de perfil"
          onChange={async e => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) onPhoto(await squareJpeg(f))
          }}
        />
      )}
    </div>
  )
}
export function ProfileForm({
  p,
  set,
  onPhoto,
}: {
  p: Profile
  set: (p: Profile) => void
  onPhoto?: (b: Blob) => void
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-end gap-3.5">
        <Avatar a={p.avatar} size={64} />
        <div className="flex-1">
          <Field label="Tu nombre o apodo" hint="Así te verá el resto del grupo.">
            <input
              className="campo"
              value={p.display_name}
              maxLength={40}
              autoComplete="nickname"
              placeholder="Cómo te llaman"
              onChange={e => set({ ...p, display_name: e.target.value })}
            />
          </Field>
        </div>
      </div>
      <div>
        <span className="mb-2 block text-sm font-semibold">Tu personaje</span>
        <AvatarPicker value={p.avatar} onChange={avatar => set({ ...p, avatar })} onPhoto={onPhoto} />
      </div>
      <div>
        <span className="mb-2 block text-sm font-semibold">Qué comes</span>
        <Segmented<Diet>
          label="Tipo de menú"
          value={p.diet}
          onChange={diet => set({ ...p, diet })}
          options={[
            ['omnivoro', '🍖 Omnívoro'],
            ['vegetariano', '🌱 Vegetariano'],
          ]}
        />
      </div>
      <Field
        label="Alergias o intolerancias (opcional)"
        hint="Lo verá el resto del grupo para poder cocinar con seguridad."
      >
        <input
          className="campo"
          value={p.allergies}
          maxLength={300}
          placeholder="Marisco, frutos secos…"
          onChange={e => set({ ...p, allergies: e.target.value })}
        />
      </Field>
    </div>
  )
}
