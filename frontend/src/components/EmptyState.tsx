import { Activity, Cpu } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}: EmptyStateProps) {
  return (
    <div className={`empty-state ${compact ? "empty-state-compact" : ""}`}>
      <div className="empty-illustration">
        <div className="empty-orbit empty-orbit-one" />
        <div className="empty-orbit empty-orbit-two" />
        <div className="empty-icon"><Cpu size={24} /></div>
        <Activity className="empty-spark" size={17} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && onAction && (
        <button className="text-action" onClick={onAction}>{actionLabel} <span>→</span></button>
      )}
    </div>
  );
}
