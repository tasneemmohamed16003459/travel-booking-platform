const styles: Record<string, string> = {
  Confirmed: 'bg-success/15 text-success',
  'Pending Payment': 'bg-warning/15 text-warning',
  Completed: 'bg-primary-100 text-primary-700',
  Cancelled: 'bg-danger/15 text-danger',
  Expired: 'bg-danger/15 text-danger',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? 'bg-surface-subtle text-text-muted'}`}>
      {status}
    </span>
  );
}