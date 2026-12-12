// Camera helpers for QR scanning (components/QRScannerModal.tsx).
import { Coffee, LogIn, LogOut, Play } from 'lucide-react'

export type ScanAction = 'CHECK_IN' | 'BREAK' | 'RESUME' | 'CHECK_OUT'

export const SCAN_ACTIONS: Record<ScanAction, { label: string; verb: string; icon: typeof LogIn }> = {
  CHECK_IN: { label: 'เช็กอิน', verb: 'สแกนเพื่อเช็กอิน', icon: LogIn },
  BREAK: { label: 'เริ่มพัก', verb: 'สแกนเพื่อเริ่มพัก', icon: Coffee },
  RESUME: { label: 'กลับจากพัก', verb: 'สแกนเพื่อกลับเข้าที่นั่ง', icon: Play },
  CHECK_OUT: { label: 'เช็กเอาต์', verb: 'สแกนเพื่อเช็กเอาต์', icon: LogOut },
}

/** Stops every track of a stream. Safe to call with null or twice. */
export function stopStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop())
}

/** Thai camera error with the typed-code fallback, by the browser error name. */
export function cameraMessage(err: unknown): string {
  if (!window.isSecureContext) return 'กล้องใช้ได้เฉพาะบน https หรือ localhost · พิมพ์รหัสด้านล่างแทน'
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  const byName: Record<string, string> = {
    NotAllowedError: 'ไม่ได้รับอนุญาตให้ใช้กล้อง · เปิดสิทธิ์กล้องในการตั้งค่าเบราว์เซอร์',
    NotFoundError: 'ไม่พบกล้องบนอุปกรณ์นี้',
    NotReadableError: 'กล้องถูกใช้งานโดยแอปอื่นอยู่',
    OverconstrainedError: 'กล้องนี้ไม่รองรับการตั้งค่าที่ต้องการ',
  }
  return `${byName[name] ?? 'เปิดกล้องไม่สำเร็จ'} · พิมพ์รหัสด้านล่างแทนได้`
}
