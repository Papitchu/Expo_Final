import { CheckCircle2, CircleDashed, CircleSlash, Clock, Flag, LogIn, Users } from 'lucide-react'
import { STATUS_LABELS } from '../utils/format.js'
import { Badge } from './ui.jsx'

const STYLE = {
  pending_group: { tone: 'warning', icon: Users },
  confirmed: { tone: 'success', icon: CheckCircle2 },
  checked_in: { tone: 'primary', icon: LogIn },
  cancelled: { tone: 'neutral', icon: CircleSlash },
  expired: { tone: 'neutral', icon: Clock },
  completed: { tone: 'neutral', icon: Flag },
}

export default function StatusBadge({ status }) {
  const s = STYLE[status] ?? { tone: 'neutral', icon: CircleDashed }
  return <Badge tone={s.tone} icon={s.icon}>{STATUS_LABELS[status] ?? status}</Badge>
}
