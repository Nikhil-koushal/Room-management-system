import {
  AlertCircle,
  CheckCircle2,
  Clock,
  DoorClosed,
  DoorOpen,
  Info,
  MinusCircle,
  XCircle
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const STATUS_META = {
  // Standardized Room & Subscription Statuses
  AVAILABLE: { cls: 'badge-available', icon: DoorOpen },
  OCCUPIED: { cls: 'badge-occupied', icon: DoorClosed },
  EXPIRING_SOON: { cls: 'badge-expiring', icon: Clock },
  EXPIRED: { cls: 'badge-expired', icon: XCircle },

  // General & Tenancy Statuses
  ACTIVE: { cls: 'badge-available', icon: CheckCircle2 },
  INACTIVE: { cls: 'badge-occupied', icon: MinusCircle },
  ENDED: { cls: 'badge-occupied', icon: MinusCircle },
  RENEWED: { cls: 'badge-info', icon: Info },
  UNASSIGNED: { cls: 'badge-occupied', icon: MinusCircle },
  DELETED: { cls: 'badge-occupied', icon: MinusCircle },
  ARCHIVED: { cls: 'badge-occupied', icon: MinusCircle },

  // Financial Statuses
  PAID: { cls: 'badge-available', icon: CheckCircle2 },
  PARTIALLY_PAID: { cls: 'badge-expiring', icon: Clock },
  PENDING: { cls: 'badge-expiring', icon: Clock },
  UNPAID: { cls: 'badge-expiring', icon: Clock },
  OVERDUE: { cls: 'badge-expired', icon: AlertCircle }
};

export default function StatusBadge({ status }) {
  const { t } = useLanguage();
  const key = String(status || '').toUpperCase();
  const meta = STATUS_META[key] || { cls: 'badge-occupied', icon: Info };
  const Icon = meta.icon;
  const translated = t(`status.${key}`);
  const label = translated === `status.${key}` ? status || '—' : translated;
  return (
    <span className={`badge ${meta.cls}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
