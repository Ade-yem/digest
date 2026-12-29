import type { LiveStatus } from '../contexts/digest-context';
import { Badge, type BadgeVariant } from './Badge';

const CONFIG: Record<LiveStatus, { label: string; variant: BadgeVariant; iconName?: string; dot?: boolean }> = {
  idle: {
    label: 'Scheduled',
    variant: 'neutral',
    iconName: 'schedule',
  },
  processing: {
    label: 'Generating…',
    variant: 'status',
    iconName: 'bolt',
  },
  completed: {
    label: 'Synced',
    variant: 'success',
    dot: true,
  },
  failed: {
    label: 'Failed',
    variant: 'error',
    iconName: 'error_outline',
  },
  no_emails: {
    label: 'No emails',
    variant: 'neutral',
    iconName: 'inbox',
  },
};

export function StatusBadge({ status }: { status: LiveStatus }) {
  const { label, variant, iconName, dot } = CONFIG[status];
  const isProcessing = status === 'processing';

  const icon = dot ? (
    <span className="h-1.5 w-1.5 rounded-full bg-status-completed" aria-hidden="true" />
  ) : iconName ? (
    <span
      className={`material-symbols-outlined text-[13px] ${isProcessing ? 'animate-pulse' : ''}`}
      aria-hidden="true"
    >
      {iconName}
    </span>
  ) : null;

  return (
    <Badge variant={variant} icon={icon}>
      {label}
    </Badge>
  );
}
