import type { StreamState } from '@/hooks/use-order-stream';

const STYLES: Record<StreamState, { label: string; dot: string }> = {
  connecting: { label: 'Connecting', dot: 'bg-amber-400' },
  live: { label: 'Live', dot: 'bg-emerald-400 animate-pulse' },
  offline: { label: 'Reconnecting', dot: 'bg-rose-500' },
};

export function StreamBadge({ state, className = '' }: { state: StreamState; className?: string }) {
  const style = STYLES[state];
  return (
    <span className={`inline-flex items-center gap-2 text-xs font-medium ${className}`}>
      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
