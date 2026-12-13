// Camera helpers for QR scanning (components/QRScannerModal.tsx).
import { Coffee, LogIn, LogOut, Play } from 'lucide-react'
import { t } from '../i18n/index.js'

export type ScanAction = 'CHECK_IN' | 'BREAK' | 'RESUME' | 'CHECK_OUT'

export const SCAN_ACTIONS: Record<ScanAction, { label: string; verb: string; icon: typeof LogIn }> = {
  CHECK_IN: { get label() { return t('เช็กอิน') }, get verb() { return t('สแกนเพื่อเช็กอิน') }, icon: LogIn },
  BREAK: { get label() { return t('เริ่มพัก') }, get verb() { return t('สแกนเพื่อเริ่มพัก') }, icon: Coffee },
  RESUME: { get label() { return t('กลับจากพัก') }, get verb() { return t('สแกนเพื่อกลับเข้าที่นั่ง') }, icon: Play },
  CHECK_OUT: { get label() { return t('เช็กเอาต์') }, get verb() { return t('สแกนเพื่อเช็กเอาต์') }, icon: LogOut },
}

/** Stops every track of a stream. Safe to call with null or twice. */
export function stopStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop())
}

/** Thai camera error with the typed-code fallback, by the browser error name. */
export function cameraMessage(err: unknown): string {
  if (!window.isSecureContext) return t('กล้องใช้ได้เฉพาะบน https หรือ localhost · พิมพ์รหัสด้านล่างแทน')
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  const byName: Record<string, string> = {
    NotAllowedError: t('ไม่ได้รับอนุญาตให้ใช้กล้อง · เปิดสิทธิ์กล้องในการตั้งค่าเบราว์เซอร์'),
    NotFoundError: t('ไม่พบกล้องบนอุปกรณ์นี้'),
    NotReadableError: t('กล้องถูกใช้งานโดยแอปอื่นอยู่'),
    OverconstrainedError: t('กล้องนี้ไม่รองรับการตั้งค่าที่ต้องการ'),
  }
  return t`${byName[name] ?? t('เปิดกล้องไม่สำเร็จ')} · พิมพ์รหัสด้านล่างแทนได้`
}
