import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { seed_super_admin } from '../src/database/seeds/super_admin.seed';
import {
  Actor,
  PASSWORD,
  SUPER_ADMIN,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  login,
  loginSuperAdmin,
  uniquePhone,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

/**
 * Tokens carry their issue time in whole seconds, and a token issued in the
 * same second as a password change counts as the new one — so the tests wait
 * a little over a second before changing a password.
 */
const NEXT_SECOND = 1100;

/** Runs `job` with these environment variables set, then puts them back. */
async function withEnv(values: Record<string, string>, job: () => Promise<void>) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  try {
    await job();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      // Assigning undefined would store the string "undefined".
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

describe('Sessions and accounts', () => {
  let app: TestApp;
  let super_token: string;
  let owner: Actor;

  before(async () => {
    app = await createTestApp();
    super_token = await loginSuperAdmin(app.api);
    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
  });

  after(async () => {
    await app?.close();
  });

  const me = (token: string) => app.api.get('/auth/me', { token });

  describe('a changed password', () => {
    it('ends the other sessions and keeps this one with a fresh token', async () => {
      const role = await createRole(app.api, owner.token, 'Kuzatuvchi', ['students.view']);
      const user = await createUser(app.api, owner.token, [role.id]);
      const other_device = (await login(app.api, user.phone_number)).token;
      await sleep(NEXT_SECOND);

      const changed = expectStatus(
        await app.api.patch(
          '/auth/me/password',
          { current_password: PASSWORD, new_password: 'N3wPassw0rd!' },
          { token: user.token },
        ),
        200,
      );
      assert.ok(changed.token);

      expectStatus(await me(user.token), 401);
      expectStatus(await me(other_device), 401);
      expectStatus(await me(changed.token), 200);
      expectStatus(
        await app.api.post('/auth/login', {
          phone_number: user.phone_number,
          password: 'N3wPassw0rd!',
        }),
        200,
      );
    });

    it('set by an admin ends the user’s sessions', async () => {
      const role = await createRole(app.api, owner.token, 'Qabul', ['students.view']);
      const user = await createUser(app.api, owner.token, [role.id]);
      await sleep(NEXT_SECOND);

      expectStatus(
        await app.api.patch(
          `/users/${user.id}/password`,
          { password: 'An0therPass!' },
          { token: owner.token },
        ),
        200,
      );

      expectStatus(await me(user.token), 401);
    });
  });

  describe('a super admin token', () => {
    it('stops working once the account is deactivated', async () => {
      const token = await loginSuperAdmin(app.api);
      expectStatus(await app.api.get('/educations', { token }), 200);

      await app.data_source.query(`UPDATE super_admins SET is_active = false`);
      expectStatus(await app.api.get('/educations', { token }), 401);
      await app.data_source.query(`UPDATE super_admins SET is_active = true`);

      expectStatus(await app.api.get('/educations', { token }), 200);
    });

    it('is left alone by the seed unless a reset is asked for', async () => {
      const token = await loginSuperAdmin(app.api);

      // A deploy with other values in .env changes nothing.
      await withEnv(
        { SUPERADMIN_PHONE_NUMBER: '+998935550000', SUPERADMIN_PASSWORD: 'Other-Pass-1' },
        () => seed_super_admin(app.data_source),
      );
      expectStatus(await app.api.get('/educations', { token }), 200);
      await loginSuperAdmin(app.api);

      // SUPERADMIN_RESET=true applies them, and ends the old sessions.
      await sleep(NEXT_SECOND);
      await withEnv({ SUPERADMIN_RESET: 'true', SUPERADMIN_PASSWORD: 'Brand-New-Pass-1' }, () =>
        seed_super_admin(app.data_source),
      );
      expectStatus(await app.api.get('/educations', { token }), 401);
      expectStatus(
        await app.api.post('/super_admin/login', {
          phone_number: SUPER_ADMIN.phone_number,
          password: 'Brand-New-Pass-1',
        }),
        200,
      );

      // Back to the password the other tests sign in with.
      await withEnv({ SUPERADMIN_RESET: 'true' }, () => seed_super_admin(app.data_source));
      super_token = await loginSuperAdmin(app.api);
    });
  });

  describe('a deleted account', () => {
    it('cannot upload with its old token', async () => {
      const role = await createRole(app.api, owner.token, 'Yuklovchi', ['students.view']);
      const user = await createUser(app.api, owner.token, [role.id]);
      expectStatus(await app.api.delete(`/users/${user.id}`, { token: owner.token }), 200);

      const form = new FormData();
      form.append(
        'file',
        new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
        'a.png',
      );
      const response = await fetch(`${app.api.base_url}/uploads`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}` },
        body: form,
      });

      assert.equal(response.status, 401);
    });

    it('frees its phone for a new account', async () => {
      const role = await createRole(app.api, owner.token, 'Qaytgan', ['students.view']);
      const user = await createUser(app.api, owner.token, [role.id]);
      expectStatus(await app.api.delete(`/users/${user.id}`, { token: owner.token }), 200);

      const again = expectStatus(
        await app.api.post(
          '/users',
          {
            first_name: 'Yana',
            last_name: 'Keldi',
            phone_number: user.phone_number,
            password: PASSWORD,
            role_ids: [role.id],
          },
          { token: owner.token },
        ),
        201,
      ).data;
      assert.notEqual(again.id, user.id);

      // A live account still holds its number.
      expectStatus(
        await app.api.post(
          '/users',
          {
            first_name: 'Ikkinchi',
            last_name: 'Nusxa',
            phone_number: user.phone_number,
            password: PASSWORD,
            role_ids: [role.id],
          },
          { token: owner.token },
        ),
        409,
      );
      expectStatus(
        await app.api.post('/auth/login', { phone_number: user.phone_number, password: PASSWORD }),
        200,
      );
    });
  });

  describe('null in an update', () => {
    it('is refused for a required field and kept for a nullable one', async () => {
      const branch_id = expectStatus(await app.api.get('/branches', { token: owner.token }), 200)
        .data[0].id;
      const student = expectStatus(
        await app.api.post(
          '/students',
          { branch_id, first_name: 'Aziz', last_name: 'Karimov', phone_number: uniquePhone() },
          { token: owner.token },
        ),
        201,
      ).data;

      expectStatus(
        await app.api.patch(
          `/students/${student.id}`,
          { first_name: null },
          { token: owner.token },
        ),
        400,
      );
      expectStatus(
        await app.api.patch(`/students/${student.id}`, { status: null }, { token: owner.token }),
        400,
      );

      const cleared = expectStatus(
        await app.api.patch(`/students/${student.id}`, { note: null }, { token: owner.token }),
        200,
      ).data;
      assert.equal(cleared.note, null);
    });
  });
});
