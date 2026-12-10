import type { AuditAction } from '@/types/admin';

// GEN-07: red for actions that take something away, green for ones that give it back.
// Shared by the audit log page and the admin overview, so both colour actions the same way.
export function auditActionTone(action: AuditAction): 'danger' | 'success' | 'primary' | 'neutral' {
  if (['Suspend Account', 'Deactivate Provider', 'Hide Content', 'Delete Content'].includes(action)) {
    return 'danger';
  }
  if (['Reactivate Account', 'Reactivate Provider', 'Unhide Content'].includes(action)) {
    return 'success';
  }
  if (action === 'Create Moderator') return 'primary';
  return 'neutral';
}
