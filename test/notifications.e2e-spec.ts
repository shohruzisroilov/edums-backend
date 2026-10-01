/* eslint-disable @typescript-eslint/no-explicit-any */
import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { businessDate, businessMonth, monthStart, nextMonth } from '../src/common/utils/dates';
import { SchedulerService } from '../src/scheduler/services/scheduler.service';
import {
  Actor,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  loginSuperAdmin,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

const PARENT_PHONE = '+998905550011';

/** Noon in Tashkent on the given day — reminders do not go out before 10:00. */
function noon(date: string): Date {
  return new Date(`${date}T12:00:00+05:00`);
}

describe('Notifications and the scheduler', () => {
  let app: TestApp;
  let super_token: string;
  let owner: Actor;
  let education_id: string;
  let group_id: string;
  let student_id: string;

  before(async () => {
    app = await createTestApp();
    super_token = await loginSuperAdmin(app.api);
    ({ owner, education_id } = await createEducation(app.api, super_token, 'Markaz A'));

    const branch_id = expectStatus(await get('/branches'), 200).data[0].id;
    const course_id = expectStatus(await post('/courses', { name: 'IELTS', price: 400000 }), 201)
      .data.id;
    group_id = expectStatus(
      await post('/groups', {
        name: 'G1',
        course_id,
        branch_id,
        lesson_days: [1, 2, 3, 4, 5, 6, 7],
        start_date: '2025-01-01',
        lesson_start: '10:00',
        lesson_end: '11:00',
      }),
      201,
    ).data.id;
    student_id = expectStatus(
      await post('/students', {
        branch_id,
        first_name: 'Aziz',
        last_name: 'Karimov',
        parent_phone: PARENT_PHONE,
      }),
      201,
    ).data.id;
    expectStatus(
      await post(`/groups/${group_id}/students`, {
        student_id,
        joined_at: monthStart(businessMonth()),
      }),
      201,
    );
  });

  after(async () => {
    await app?.close();
  });

  function get(path: string, token = owner.token) {
    return app.api.get(path, { token });
  }
  function post(path: string, body: unknown, token = owner.token) {
    return app.api.post(path, body, { token });
  }

  /** One period of the education, from 40 days before `moment` to 40 days after. */
  async function subscribeAround(moment: Date) {
    await app.data_source.query(
      `UPDATE subscriptions
       SET starts_at = CAST($2 AS timestamptz) - interval '40 days',
           ends_at = CAST($2 AS timestamptz) + interval '40 days'
       WHERE education_id = $1`,
      [education_id, moment],
    );
  }

  async function notifications(kind: string): Promise<any[]> {
    return app.data_source.query(
      `SELECT * FROM notifications WHERE kind = $1 ORDER BY created_at`,
      [kind],
    );
  }

  /** Absence messages go out after the response; wait for them a little. */
  async function waitFor(kind: string, count: number): Promise<any[]> {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const rows = await notifications(kind);
      if (rows.length >= count) return rows;
      await sleep(100);
    }
    return notifications(kind);
  }

  function markAbsent() {
    return app.api.put(
      `/groups/${group_id}/attendance`,
      { date: businessDate(), records: [{ student_id, status: 'absent' }] },
      { token: owner.token },
    );
  }

  it('keeps messages to parents off until the education turns them on', async () => {
    const settings = expectStatus(await get('/education-settings'), 200).data;
    assert.equal(settings.notify_absence, false);
    assert.equal(settings.notify_debtors, false);
    assert.equal(settings.notifications_available, true);

    const role = await createRole(app.api, owner.token, 'Oddiy', ['students.view']);
    const plain = await createUser(app.api, owner.token, [role.id]);
    expectStatus(await get('/education-settings', plain.token), 403);

    expectStatus(await markAbsent(), 200);
    await sleep(300);
    assert.equal((await notifications('absence')).length, 0);
  });

  it('texts the parent once when a student is absent today', async () => {
    expectStatus(
      await app.api.patch(
        '/education-settings',
        { notify_absence: true, notify_debtors: true },
        { token: owner.token },
      ),
      200,
    );

    expectStatus(await markAbsent(), 200);
    const [message] = await waitFor('absence', 1);

    assert.equal(message.status, 'sent');
    assert.equal(message.phone_number, PARENT_PHONE);
    assert.match(message.message, /Karimov Aziz/);
    assert.match(message.message, /G1/);

    expectStatus(await markAbsent(), 200);
    await sleep(300);
    assert.equal((await notifications('absence')).length, 1);
  });

  it('reminds an education 3 days before its subscription ends, once', async () => {
    // The period is moved around the pretended moment, which may be hours
    // before the real one the trial was opened at.
    const now = noon(businessDate());
    await app.data_source.query(
      `UPDATE subscriptions SET starts_at = CAST($2 AS timestamptz) - interval '5 days', ends_at = CAST($2 AS timestamptz) + CAST($3 AS float) * interval '1 day' WHERE education_id = $1`,
      [education_id, now, 2.5],
    );

    const scheduler = app.get(SchedulerService);
    const first = await scheduler.tick(now);
    const second = await scheduler.tick(now);

    assert.equal(first?.subscription_reminders, 1);
    assert.equal(second?.subscription_reminders, 0);

    const [message] = await notifications('subscription');
    assert.match(message.message, /Markaz A/);
    assert.match(message.message, /3 kundan/);
  });

  it('reminds debtors on the 5th of the month, once', async () => {
    const scheduler = app.get(SchedulerService);
    const fifth = noon(`${businessMonth()}-05`);
    const sixth = noon(`${businessMonth()}-06`);

    // Only a subscribed education's debtors are reminded: the period is
    // stretched over the 5th, which the previous test left outside it.
    await subscribeAround(fifth);

    assert.equal((await scheduler.tick(sixth))?.debt_reminders, 0);
    assert.equal((await scheduler.tick(fifth))?.debt_reminders, 1);
    assert.equal((await scheduler.tick(fifth))?.debt_reminders, 0);

    const [message] = await notifications('debt');
    assert.equal(message.phone_number, PARENT_PHONE);
    assert.match(message.message, /400 000/);
  });

  it('reminds nobody for an education whose subscription has run out', async () => {
    const next_fifth = noon(`${nextMonth(businessMonth())}-05`);

    await app.data_source.query(
      `UPDATE subscriptions SET ends_at = CAST($2 AS timestamptz) - interval '1 day'
       WHERE education_id = $1`,
      [education_id, next_fifth],
    );
    assert.equal((await app.get(SchedulerService).tick(next_fifth))?.debt_reminders, 0);

    await subscribeAround(noon(businessDate()));
  });

  it("sends nothing once the super admin's master switch is off", async () => {
    expectStatus(
      await app.api.patch(
        '/sms-settings',
        { notifications_enabled: false },
        { token: super_token },
      ),
      200,
    );

    const now = noon(businessDate());
    await app.data_source.query(
      `UPDATE subscriptions SET starts_at = CAST($2 AS timestamptz) - interval '5 days', ends_at = CAST($2 AS timestamptz) + CAST($3 AS float) * interval '1 day' WHERE education_id = $1`,
      [education_id, now, 0.5],
    );

    const report = await app.get(SchedulerService).tick(now);
    assert.equal(report?.subscription_reminders, 0);

    const settings = expectStatus(await get('/education-settings'), 200).data;
    assert.equal(settings.notifications_available, false);
  });

  it('purges codes and login attempts that no longer matter', async () => {
    await app.data_source.query(
      `INSERT INTO login_attempts (scope, phone_number, created_at)
       VALUES ('user', '+998900000001', now() - interval '1 day')`,
    );
    await app.data_source.query(
      `INSERT INTO sms_codes (phone_number, code_hash, expires_at, created_at)
       VALUES ('+998900000001', 'x', now() - interval '2 hours', now() - interval '2 hours')`,
    );

    const report = await app.get(SchedulerService).tick(new Date());
    assert.ok((report?.purged ?? 0) >= 2);

    const [{ count }] = await app.data_source.query(
      `SELECT COUNT(*)::int AS count FROM login_attempts WHERE phone_number = '+998900000001'`,
    );
    assert.equal(count, 0);
  });
});
