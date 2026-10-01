import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createEducation, expectStatus, loginSuperAdmin } from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

describe('Platform settings', () => {
  let app: TestApp;
  let super_token: string;

  before(async () => {
    app = await createTestApp();
    super_token = await loginSuperAdmin(app.api);
  });

  after(async () => {
    await app?.close();
  });

  it('starts with a 30-day trial, readable without logging in', async () => {
    const settings = expectStatus(await app.api.get('/platform-settings/public'), 200).data;

    assert.deepEqual(settings, { trial_days: 30 });
  });

  it('is edited by the super admin only', async () => {
    const { owner } = await createEducation(app.api, super_token);

    expectStatus(await app.api.get('/platform-settings', { token: owner.token }), 401);
    expectStatus(
      await app.api.patch('/platform-settings', { trial_days: 30 }, { token: owner.token }),
      401,
    );
    expectStatus(
      await app.api.patch('/platform-settings', { trial_days: 0 }, { token: super_token }),
      400,
    );
  });

  it('gives new educations the new trial and shows the payment instructions', async () => {
    const instructions = 'Karta: 8600 1234 5678 9012 (Ali Valiyev)';

    const saved = expectStatus(
      await app.api.patch(
        '/platform-settings',
        { trial_days: 14, payment_instructions: `  ${instructions}  ` },
        { token: super_token },
      ),
      200,
    ).data;
    assert.equal(saved.trial_days, 14);
    assert.equal(saved.payment_instructions, instructions);

    const { owner } = await createEducation(app.api, super_token);
    const billing = expectStatus(await app.api.get('/billing', { token: owner.token }), 200).data;

    assert.equal(billing.subscription.days_left, 14);
    assert.equal(billing.payment_instructions, instructions);
  });

  it('keeps a 7-day trial as set', async () => {
    expectStatus(
      await app.api.patch('/platform-settings', { trial_days: 7 }, { token: super_token }),
      200,
    );

    const settings = expectStatus(await app.api.get('/platform-settings/public'), 200).data;
    assert.equal(settings.trial_days, 7);
  });
});
