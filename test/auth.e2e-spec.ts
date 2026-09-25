import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { TEST_PHONE_CODE, TEST_PHONE_NUMBER } from '../src/sms/services/sms.service';
import {
  PASSWORD,
  SUPER_ADMIN,
  createEducation,
  expectStatus,
  loginSuperAdmin,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

describe('Auth', () => {
  let app: TestApp;

  before(async () => {
    app = await createTestApp();
  });

  after(async () => {
    await app?.close();
  });

  describe('registration (console SMS, test number)', () => {
    it('opens an education with its owner on a trial', async () => {
      const sent = expectStatus(
        await app.api.post('/auth/register/send-code', { phone_number: TEST_PHONE_NUMBER }),
        200,
      );
      assert.equal(sent.code_length, 6);
      assert.equal(sent.resend_in, 0);

      const registered = expectStatus(
        await app.api.post('/auth/register', {
          education_name: 'Sinov markazi',
          first_name: 'Ali',
          last_name: 'Valiyev',
          phone_number: TEST_PHONE_NUMBER,
          password: PASSWORD,
          code: TEST_PHONE_CODE,
        }),
        201,
      );

      assert.ok(registered.token);
      assert.equal(registered.user.is_owner, true);
      assert.equal(registered.user.subscription.active, true);
      assert.equal(registered.user.subscription.kind, 'trial');
    });

    it('refuses a number that is already registered', async () => {
      const response = await app.api.post('/auth/register/send-code', {
        phone_number: TEST_PHONE_NUMBER,
      });

      expectStatus(response, 409);
    });

    it('refuses a code that is not six digits', async () => {
      const response = await app.api.post('/auth/register', {
        education_name: 'X',
        first_name: 'X',
        last_name: 'X',
        phone_number: '+998912223344',
        password: PASSWORD,
        code: '0000',
      });

      expectStatus(response, 400);
    });
  });

  describe('login throttling', () => {
    it('locks a phone after five wrong passwords, even for the right one', async () => {
      const { owner } = await createEducation(app.api, await loginSuperAdmin(app.api));
      const wrong = { phone_number: owner.phone_number, password: 'wrong-password' };

      for (let attempt = 1; attempt <= 5; attempt += 1) {
        expectStatus(await app.api.post('/auth/login', wrong), 401);
      }

      expectStatus(await app.api.post('/auth/login', wrong), 429);
      expectStatus(
        await app.api.post('/auth/login', { phone_number: owner.phone_number, password: PASSWORD }),
        429,
      );
    });

    it('counts unknown numbers the same way', async () => {
      const unknown = { phone_number: '+998999999999', password: 'x' };

      for (let attempt = 1; attempt <= 5; attempt += 1) {
        expectStatus(await app.api.post('/auth/login', unknown), 401);
      }

      expectStatus(await app.api.post('/auth/login', unknown), 429);
    });

    it('does not lock a super admin out through the login page flow', async () => {
      // The login page tries /auth/login first, then /super_admin/login.
      for (let attempt = 1; attempt <= 7; attempt += 1) {
        expectStatus(await app.api.post('/auth/login', SUPER_ADMIN), 401);
        expectStatus(await app.api.post('/super_admin/login', SUPER_ADMIN), 200);
      }
    });

    it('locks the super admin login separately', async () => {
      const wrong = { phone_number: SUPER_ADMIN.phone_number, password: 'wrong-password' };

      for (let attempt = 1; attempt <= 5; attempt += 1) {
        expectStatus(await app.api.post('/super_admin/login', wrong), 401);
      }

      expectStatus(await app.api.post('/super_admin/login', SUPER_ADMIN), 429);

      // Unlocked by hand so later tests in this file can still sign in.
      await app.data_source.query('DELETE FROM login_attempts');
    });
  });
});
