import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <Icon size={22} />
      </div>
      <h4 style={{ fontSize: '0.98rem', fontWeight: 600 }}>{title}</h4>
      {description && (
        <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', maxWidth: 420 }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
