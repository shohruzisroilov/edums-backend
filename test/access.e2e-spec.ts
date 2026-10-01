import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  Actor,
  PASSWORD,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  loginSuperAdmin,
  uniquePhone,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

/** The rules of README section 6, and the tenant boundary. */
describe('Access rules', () => {
  let app: TestApp;
  let owner: Actor;
  let education_id: string;
  let manager: Actor;
  let manager_role_id: string;
  let deleter_role_id: string;
  let owner_role_id: string;
  let other_owner: Actor;

  before(async () => {
    app = await createTestApp();
    const super_token = await loginSuperAdmin(app.api);

    ({ owner, education_id } = await createEducation(app.api, super_token, 'Markaz A'));
    ({ owner: other_owner } = await createEducation(app.api, super_token, 'Markaz B'));

    const roles = expectStatus(await app.api.get('/roles', { token: owner.token }), 200).data;
    owner_role_id = roles.find((role: { is_system: boolean }) => role.is_system).id;

    manager_role_id = (
      await createRole(app.api, owner.token, 'Boshqaruvchi', [
        'users.view',
        'users.create',
        'users.update',
        'roles.view',
        'roles.create',
        'roles.update',
        'roles.delete',
      ])
    ).id;
    deleter_role_id = (await createRole(app.api, owner.token, 'Ochiruvchi', ['users.delete'])).id;

    manager = await createUser(app.api, owner.token, [manager_role_id]);
  });

  after(async () => {
    await app?.close();
  });

  it('1. a role gets only permissions its creator holds', async () => {
    const response = await app.api.post(
      '/roles',
      { name: 'Keng', permissions: ['users.view', 'users.delete'] },
      { token: manager.token },
    );
    expectStatus(response, 403);

    expectStatus(
      await app.api.post(
        '/roles',
        { name: 'Tor', permissions: ['users.view'] },
        { token: manager.token },
      ),
      201,
    );
  });

  it('2. a user is given only roles within the giver’s permissions', async () => {
    const base = { first_name: 'A', last_name: 'B', password: PASSWORD };

    expectStatus(
      await app.api.post(
        '/users',
        { ...base, phone_number: uniquePhone(), role_ids: [deleter_role_id] },
        { token: manager.token },
      ),
      403,
    );
  });

  it('3. nobody manages someone with wider permissions, nor edits a wider role', async () => {
    expectStatus(
      await app.api.patch(
        `/users/${owner.id}/password`,
        { password: 'N3wPassword!' },
        { token: manager.token },
      ),
      403,
    );
    expectStatus(
      await app.api.patch(
        `/roles/${deleter_role_id}`,
        { name: 'Boshqa nom' },
        { token: manager.token },
      ),
      403,
    );
  });

  it('5. only an owner hands out the Owner role', async () => {
    expectStatus(
      await app.api.post(
        '/users',
        {
          first_name: 'A',
          last_name: 'B',
          password: PASSWORD,
          phone_number: uniquePhone(),
          role_ids: [owner_role_id],
        },
        { token: manager.token },
      ),
      403,
    );
  });

  it('7. the Owner role cannot be edited or deleted', async () => {
    expectStatus(
      await app.api.patch(`/roles/${owner_role_id}`, { name: 'X' }, { token: owner.token }),
      403,
    );
    expectStatus(await app.api.delete(`/roles/${owner_role_id}`, { token: owner.token }), 403);
  });

  it('8. an account does not change its own roles, status or existence', async () => {
    expectStatus(
      await app.api.patch(
        `/users/${manager.id}`,
        { role_ids: [manager_role_id, deleter_role_id] },
        { token: manager.token },
      ),
      403,
    );
    expectStatus(
      await app.api.patch(`/users/${owner.id}`, { is_active: false }, { token: owner.token }),
      403,
    );
    expectStatus(await app.api.delete(`/users/${owner.id}`, { token: owner.token }), 403);
  });

  it('9. a role in use cannot be deleted', async () => {
    expectStatus(await app.api.delete(`/roles/${manager_role_id}`, { token: owner.token }), 409);
  });

  it('10. a user has at least one role', async () => {
    expectStatus(
      await app.api.post(
        '/users',
        {
          first_name: 'A',
          last_name: 'B',
          password: PASSWORD,
          phone_number: uniquePhone(),
          role_ids: [],
        },
        { token: owner.token },
      ),
      400,
    );
  });

  it('another education’s records are a 404', async () => {
    expectStatus(await app.api.get(`/users/${other_owner.id}`, { token: owner.token }), 404);

    const other_roles = expectStatus(
      await app.api.get('/roles', { token: other_owner.token }),
      200,
    ).data;
    expectStatus(await app.api.get(`/roles/${other_roles[0].id}`, { token: owner.token }), 404);
  });

  it('a permission taken off a role applies on the very next request', async () => {
    expectStatus(await app.api.get('/users', { token: manager.token }), 200);

    expectStatus(
      await app.api.patch(
        `/roles/${manager_role_id}`,
        { permissions: ['roles.view'] },
        { token: owner.token },
      ),
      200,
    );

    expectStatus(await app.api.get('/users', { token: manager.token }), 403);
  });

  it('an expired subscription answers 402 everywhere but profile and billing', async () => {
    await app.data_source.query(
      `UPDATE subscriptions SET ends_at = now() - interval '1 day' WHERE education_id = $1`,
      [education_id],
    );

    expectStatus(await app.api.get('/users', { token: owner.token }), 402);

    const me = expectStatus(await app.api.get('/auth/me', { token: owner.token }), 200).data;
    assert.equal(me.subscription.active, false);

    expectStatus(await app.api.get('/billing', { token: owner.token }), 200);
  });
});
