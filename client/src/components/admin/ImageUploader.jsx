import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { removeImage, uploadImage } from '../../services/admin.js'
import ConfirmDialog from '../ConfirmDialog.jsx'
import { Button } from '../ui.jsx'
import { t } from '../../i18n/index.js'

const MAX_SIDE = 1600

/**
 * Shrinks a photo in the browser before upload: at most 1600 px on the long side, WebP
 * (JPEG where the browser can't encode WebP). A 5 MB phone photo becomes ~200–400 KB,
 * well under the server's 3 MB limit. Also converts HEIC from iPhones where the browser
 * can decode it.
 */
async function shrink(file) {
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error(t('อ่านไฟล์รูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG'))
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.82))
  const webp = await encode('image/webp')
  if (webp?.type === 'image/webp') return webp
  return encode('image/jpeg')
}

/**
 * Upload / replace / delete the reference photo of a building, reading area or zone.
 * `kind` is 'buildings' | 'spaces' | 'zones'. Calls onChange(newUrl | null) after saving.
 */
export default function ImageUploader({ kind, id, imageUrl, label, onChange, className = '' }) {
  const inputId = useId()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)

  async function pick(event) {
    const file = event.target.files?.[0]
    event.target.value = '' // picking the same file again still fires change
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const url = await uploadImage(kind, id, await shrink(file))
      onChange?.(url)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await removeImage(kind, id)
      setConfirming(false)
      onChange?.(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="relative overflow-hidden rounded-card border border-border bg-surface-2">
        {imageUrl ? (
          <img src={imageUrl} alt={t`รูป${label}`} className="aspect-[16/10] w-full object-cover" />
        ) : (
          <label
            htmlFor={inputId}
            className="grid aspect-[16/10] w-full cursor-pointer place-items-center border-2 border-dashed border-border-strong text-center text-sm text-ink-muted hover:bg-surface"
          >
            <span className="flex flex-col items-center gap-1.5 px-4">
              <ImagePlus className="size-6" aria-hidden="true" />
              {t('ยังไม่มีรูป{0}', label)}
              <span className="text-xs text-ink-subtle">{t('JPG, PNG, WebP หรือ HEIC · ย่อขนาดอัตโนมัติ')}</span>
            </span>
          </label>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-surface/80 text-sm font-medium text-ink" role="status">
            {t('กำลังบันทึกรูป…')}
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/*"
        onChange={pick}
        disabled={busy}
        className="sr-only"
        aria-label={t`${imageUrl ? t('เปลี่ยน') : t('อัปโหลด')}รูป${label}`}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={imageUrl ? RefreshCw : ImagePlus} disabled={busy} onClick={() => inputRef.current?.click()} className="px-3 text-sm">
          {imageUrl ? t('เปลี่ยนรูป') : t('อัปโหลดรูป')}
        </Button>
        {imageUrl && (
          <Button variant="danger-ghost" icon={Trash2} disabled={busy} onClick={() => setConfirming(true)} className="px-3 text-sm">
            {t('ลบรูป')}
          </Button>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      {confirming && (
        <ConfirmDialog title={t`ลบรูป${label}?`} confirmLabel={t("ลบรูป")} busy={busy} onConfirm={remove} onClose={() => setConfirming(false)}>
          {t('ผู้ใช้จะเห็นภาพกราฟิกตามประเภทพื้นที่แทนจนกว่าจะอัปโหลดรูปใหม่')}
        </ConfirmDialog>
      )}
    </div>
  )
}
