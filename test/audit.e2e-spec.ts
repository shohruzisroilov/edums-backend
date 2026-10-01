/* eslint-disable @typescript-eslint/no-explicit-any */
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

describe('Audit log', () => {
  let app: TestApp;
  let super_token: string;
  let owner: Actor;
  let other_owner: Actor;

  before(async () => {
    app = await createTestApp();
    super_token = await loginSuperAdmin(app.api);

    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
    ({ owner: other_owner } = await createEducation(app.api, super_token, 'Markaz B'));
  });

  after(async () => {
    await app?.close();
  });

  async function logs(query = '', token = owner.token) {
    return expectStatus(await app.api.get(`/audit-logs${query}`, { token }), 200);
  }

  it('records who did what, newest first', async () => {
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
        { status: 'archived' },
        { token: owner.token },
      ),
      200,
    );

    const { data } = await logs('?entity_type=student');

    assert.deepEqual(
      data.map((row: any) => row.action),
      ['student.update', 'student.create'],
    );
    assert.equal(data[0].summary, 'Karimov Aziz');
    assert.deepEqual(data[0].details, { status: 'archived' });
    assert.equal(data[0].actor.type, 'user');
    assert.equal(data[0].actor.name, 'Markaz A Owner');
    assert.equal(data[0].entity_id, student.id);
  });

  it('never keeps a password', async () => {
    const role = await createRole(app.api, owner.token, 'Kuzatuvchi', ['users.view']);
    const user = await createUser(app.api, owner.token, [role.id]);

    expectStatus(
      await app.api.patch(
        `/users/${user.id}/password`,
        { password: 'N3wPassword!' },
        { token: owner.token },
      ),
      200,
    );

    const { data } = await logs('?entity_type=user');
    assert.deepEqual(
      data.map((row: any) => row.action),
      ['user.password_reset', 'user.create'],
    );
    assert.ok(data.every((row: any) => !JSON.stringify(row.details ?? {}).includes(PASSWORD)));
    assert.ok(data.every((row: any) => !JSON.stringify(row.details ?? {}).includes('password')));
  });

  it("puts the super admin's decisions into the education's log", async () => {
    const tariff = expectStatus(
      await app.api.post(
        '/tariffs',
        { name: 'Sinov tarifi', price: 300000, duration_days: 30 },
        { token: super_token },
      ),
      201,
    ).data;
    const request = expectStatus(
      await app.api.post('/billing/requests', { tariff_id: tariff.id }, { token: owner.token }),
      201,
    ).data;
    expectStatus(
      await app.api.patch(`/payment-requests/${request.id}/approve`, {}, { token: super_token }),
      200,
    );

    const { data } = await logs('?entity_type=billing');
    assert.deepEqual(
      data.map((row: any) => [row.action, row.actor.type]),
      [
        ['billing.approve', 'super_admin'],
        ['billing.request', 'user'],
      ],
    );
    assert.equal(data[0].actor.name, 'Super admin');
  });

  it('filters by action and pages', async () => {
    const page = await logs('?limit=1&offset=0');
    assert.equal(page.data.length, 1);
    assert.ok(page.count >= 5);

    const creates = await logs('?action=student.create');
    assert.equal(creates.count, 1);
  });

  it('keeps each education to its own log, behind audit.view', async () => {
    assert.equal((await logs('', other_owner.token)).count, 0);

    const role = await createRole(app.api, owner.token, 'Oddiy', ['students.view']);
    const plain = await createUser(app.api, owner.token, [role.id]);
    expectStatus(await app.api.get('/audit-logs', { token: plain.token }), 403);
  });
});
