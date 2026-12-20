import { STATUS_NAMES } from '../config'

export default function StatusBadge({ status }) {
  return <span className={`badge status-${STATUS_NAMES[status].toLowerCase()}`}>{STATUS_NAMES[status]}</span>
}
