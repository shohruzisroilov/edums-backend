/**
 * Roles a row in the `users` table can hold.
 *
 * `super_admin` is not here: super admins live in their own table and are not
 * scoped to an education. `student` is not here either — students are a
 * separate entity with no login (see StudentEntity).
 *
 * The set splits in two. OWNER sits at the education level and covers every
 * branch the organisation has, so it is attached to no branch at all. The
 * rest are branch roles: they cover the branches they are assigned to — one
 * or many — through the `user_education_centers` join table.
 *
 * Inside a branch the order is ADMINISTRATOR, then TEACHER. An administrator
 * runs the branch: they staff it and manage the teacher accounts in it. A
 * teacher manages nobody.
 */
export enum UserRole {
  OWNER = 'owner',
  ADMINISTRATOR = 'administrator',
  TEACHER = 'teacher',
}

/** Roles scoped to a set of branches rather than to the whole education. */
export const BRANCH_ROLES = [UserRole.ADMINISTRATOR, UserRole.TEACHER] as const;

export type BranchRole = (typeof BRANCH_ROLES)[number];

/**
 * What an administrator may create and manage within their own branches.
 * Administrator is deliberately absent: a branch head does not appoint a
 * peer, that stays with the owner.
 */
export const ADMINISTRATOR_MANAGES = [UserRole.TEACHER] as const;

/** Pseudo-role used by RolesGuard for super admin tokens. */
export const SUPER_ADMIN_ROLE = 'super_admin';

export type AccessRole = UserRole | typeof SUPER_ADMIN_ROLE;
