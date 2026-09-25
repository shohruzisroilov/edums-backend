/**
 * Every action the audit log knows, as `<entity>.<verb>`. The entity part is
 * what the log is filtered by; the frontend translates the whole key.
 */
export const AUDIT_ACTIONS = [
  'user.create',
  'user.update',
  'user.delete',
  'user.password_reset',
  'role.create',
  'role.update',
  'role.delete',
  'branch.create',
  'branch.update',
  'branch.delete',
  'room.create',
  'room.update',
  'room.delete',
  'course.create',
  'course.update',
  'course.delete',
  'group.create',
  'group.update',
  'group.delete',
  'student.create',
  'student.update',
  'student.delete',
  'enrollment.create',
  'enrollment.update',
  'lead.create',
  'lead.update',
  'lead.convert',
  'lead.delete',
  'lead_form.create',
  'lead_form.update',
  'lead_form.delete',
  'payment.create',
  'payment.delete',
  'attendance.mark',
  'billing.request',
  'billing.cancel',
  'billing.approve',
  'billing.reject',
  'settings.update',
  'expense.create',
  'expense.delete',
  'salary.rate',
  'salary.pay',
  'salary.cancel',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_ENTITY_TYPES = [
  ...new Set(AUDIT_ACTIONS.map((action) => action.split('.')[0])),
] as readonly string[];

export function entityTypeOf(action: AuditAction): string {
  return action.split('.')[0];
}
