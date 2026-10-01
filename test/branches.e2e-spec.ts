import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  Actor,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  loginSuperAdmin,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

describe('Branches', () => {
  let app: TestApp;
  let owner: Actor;
  let other_owner: Actor;

  before(async () => {
    app = await createTestApp();
    const super_token = await loginSuperAdmin(app.api);

    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
    ({ owner: other_owner } = await createEducation(app.api, super_token, 'Markaz B'));
  });

  after(async () => {
    await app?.close();
  });

  it('every new education starts with one branch', async () => {
    const branches = expectStatus(await app.api.get('/branches', { token: owner.token }), 200).data;

    assert.equal(branches.length, 1);
    assert.equal(branches[0].name, 'Asosiy filial');
    assert.equal(branches[0].is_active, true);
  });

  it('refuses a name already taken, whatever the case', async () => {
    expectStatus(
      await app.api.post(
        '/branches',
        { name: 'Chilonzor', address: '  9-kvartal  ', phone_number: '' },
        { token: owner.token },
      ),
      201,
    );
    expectStatus(
      await app.api.post('/branches', { name: 'CHILONZOR' }, { token: owner.token }),
      409,
    );
  });

  it('stores blank optional fields as null and trims the rest', async () => {
    const branches = expectStatus(await app.api.get('/branches', { token: owner.token }), 200).data;
    const chilonzor = branches.find((branch: { name: string }) => branch.name === 'Chilonzor');

    assert.equal(chilonzor.address, '9-kvartal');
    assert.equal(chilonzor.phone_number, null);
  });

  it('lists branches for anyone signed in, but manages them by permission', async () => {
    const viewer_role = await createRole(app.api, owner.token, 'Kuzatuvchi', ['users.view']);
    const viewer = await createUser(app.api, owner.token, [viewer_role.id]);

    expectStatus(await app.api.get('/branches', { token: viewer.token }), 200);
    expectStatus(
      await app.api.post('/branches', { name: 'Yunusobod' }, { token: viewer.token }),
      403,
    );
  });

  it('does not reach another education’s branch', async () => {
    const [other_branch] = expectStatus(
      await app.api.get('/branches', { token: other_owner.token }),
      200,
    ).data;

    expectStatus(
      await app.api.patch(`/branches/${other_branch.id}`, { name: 'X' }, { token: owner.token }),
      404,
    );
    expectStatus(await app.api.delete(`/branches/${other_branch.id}`, { token: owner.token }), 404);
  });

  it('keeps the last branch', async () => {
    const [only] = expectStatus(
      await app.api.get('/branches', { token: other_owner.token }),
      200,
    ).data;

    expectStatus(await app.api.delete(`/branches/${only.id}`, { token: other_owner.token }), 409);
  });

  it('deletes a branch when another one remains', async () => {
    const branches = expectStatus(await app.api.get('/branches', { token: owner.token }), 200).data;
    const chilonzor = branches.find((branch: { name: string }) => branch.name === 'Chilonzor');

    expectStatus(await app.api.delete(`/branches/${chilonzor.id}`, { token: owner.token }), 200);

    const left = expectStatus(await app.api.get('/branches', { token: owner.token }), 200).data;
    assert.equal(left.length, 1);
  });

  it('opens one room with the first branch, and does not bring deleted rooms back', async () => {
    const rooms = expectStatus(await app.api.get('/rooms', { token: other_owner.token }), 200).data;
    assert.equal(rooms.length, 1);

    expectStatus(await app.api.delete(`/rooms/${rooms[0].id}`, { token: other_owner.token }), 200);
    const after = expectStatus(await app.api.get('/rooms', { token: other_owner.token }), 200).data;
    assert.equal(after.length, 0);
  });
});
