/**
 * Every permission the system knows about, grouped by the module it belongs to.
 *
 * Permissions are declared in code, not created by users: each key is only
 * meaningful because some endpoint checks it with @RequirePermissions, so a
 * key nobody checks would grant nothing. Roles, on the other hand, are fully
 * dynamic — an education builds its own out of these keys.
 *
 * The catalog is copied into the `permissions` table on every boot
 * (PermissionsService), so adding a key here is the whole job on the backend.
 * A key removed from here disappears from every role that had it.
 */
export const PERMISSION_CATALOG = {
  users: ['users.view', 'users.create', 'users.update', 'users.delete'],
  roles: ['roles.view', 'roles.create', 'roles.update', 'roles.delete'],
  billing: ['billing.manage'],
  branches: ['branches.view', 'branches.create', 'branches.update', 'branches.delete'],
  courses: ['courses.view', 'courses.create', 'courses.update', 'courses.delete'],
  groups: ['groups.view', 'groups.view_own', 'groups.create', 'groups.update', 'groups.delete'],
  students: [
    'students.view',
    'students.view_own',
    'students.create',
    'students.update',
    'students.delete',
  ],
  leads: ['leads.view', 'leads.create', 'leads.update', 'leads.delete'],
  payments: ['payments.view', 'payments.create', 'payments.delete'],
  attendance: ['attendance.view', 'attendance.view_own', 'attendance.mark', 'attendance.mark_own'],
  audit: ['audit.view'],
  settings: ['settings.manage'],
  reports: ['reports.view', 'reports.view_own'],
  expenses: ['expenses.view', 'expenses.manage'],
  salaries: ['salaries.view', 'salaries.manage'],
} as const;

export type PermissionModule = keyof typeof PERMISSION_CATALOG;

export type PermissionKey = (typeof PERMISSION_CATALOG)[PermissionModule][number];

export const ALL_PERMISSIONS: readonly PermissionKey[] = Object.values(PERMISSION_CATALOG).flat();

const PERMISSION_SET: ReadonlySet<string> = new Set(ALL_PERMISSIONS);

export function isPermissionKey(value: string): value is PermissionKey {
  return PERMISSION_SET.has(value);
}
