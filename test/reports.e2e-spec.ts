import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { businessDate, businessMonth, monthStart } from '../src/common/utils/dates';
import {
  Actor,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  loginSuperAdmin,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

describe('Dashboard and platform stats', () => {
  let app: TestApp;
  let super_token: string;
  let owner: Actor;
  let group_id: string;

  before(async () => {
    app = await createTestApp();
    super_token = await loginSuperAdmin(app.api);
    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
    await createEducation(app.api, super_token, 'Markaz B');

    const post = (path: string, body: unknown) => app.api.post(path, body, { token: owner.token });

    const branch_id = expectStatus(await app.api.get('/branches', { token: owner.token }), 200)
      .data[0].id;
    const course_id = expectStatus(await post('/courses', { name: 'IELTS', price: 400000 }), 201)
      .data.id;
    group_id = expectStatus(
      await post('/groups', {
        name: 'G1',
        course_id,
        branch_id,
        lesson_days: [1, 2, 3, 4, 5, 6, 7],
        start_date: '2025-01-01',
        lesson_start: '09:00',
        lesson_end: '10:00',
      }),
      201,
    ).data.id;

    const students: string[] = [];
    for (const [index, name] of ['Aziz', 'Bek'].entries()) {
      const student = expectStatus(
        await post('/students', {
          branch_id,
          first_name: name,
          last_name: 'Test',
          phone_number: `+99890100000${index}`,
        }),
        201,
      ).data;
      students.push(student.id);
      expectStatus(
        await post(`/groups/${group_id}/students`, {
          student_id: student.id,
          joined_at: monthStart(businessMonth()),
        }),
        201,
      );
    }

    expectStatus(
      await post('/payments', { student_id: students[0], group_id, amount: 500000 }),
      201,
    );
    expectStatus(
      await app.api.put(
        `/groups/${group_id}/attendance`,
        {
          date: businessDate(),
          records: [
            { student_id: students[0], status: 'present' },
            { student_id: students[1], status: 'absent' },
          ],
        },
        { token: owner.token },
      ),
      200,
    );
    expectStatus(await post('/leads', { first_name: 'Lola', phone_number: '+998907770011' }), 201);
  });

  after(async () => {
    await app?.close();
  });

  it('sums up the education in one answer', async () => {
    const dashboard = expectStatus(
      await app.api.get('/dashboard', { token: owner.token }),
      200,
    ).data;

    assert.deepEqual(dashboard.students, { active: 2, joined_this_month: 2, left_this_month: 0 });
    assert.equal(dashboard.active_groups, 1);
    assert.equal(dashboard.leads.new, 1);
    assert.equal(dashboard.new_leads_this_month, 1);

    assert.equal(dashboard.revenue.this_month, 500000);
    assert.equal(dashboard.revenue.by_month.length, 6);
    assert.equal(dashboard.revenue.by_month[5].month, businessMonth());

    // Both charged 400 000 this month. Aziz paid 500 000 — overpaid, not a
    // debtor; one student's credit does not pay off another's debt.
    assert.deepEqual(dashboard.debt, { total: 400000, debtors: 1 });

    assert.equal(dashboard.attendance.rate, 0.5);
    assert.equal(dashboard.attendance.marked, 2);

    assert.equal(dashboard.today.length, 1);
    assert.equal(dashboard.today[0].group.id, group_id);
    assert.equal(dashboard.today[0].students_count, 2);
    assert.equal(dashboard.today[0].attendance_marked, true);

    // The owner alone is not staff; the default branch opens with one room.
    assert.deepEqual(dashboard.setup, {
      branches: 1,
      rooms: 1,
      courses: 1,
      staff: 0,
      groups: 1,
      students: 2,
      payments: 1,
    });
  });

  it('is behind reports.view', async () => {
    const role = await createRole(app.api, owner.token, 'Oqituvchi', ['groups.view']);
    const teacher = await createUser(app.api, owner.token, [role.id]);

    expectStatus(await app.api.get('/dashboard', { token: teacher.token }), 403);
  });

  it('gives the super admin the whole platform', async () => {
    const before = expectStatus(
      await app.api.get('/platform-stats', { token: super_token }),
      200,
    ).data;
    assert.equal(before.educations.total, 2);
    assert.deepEqual(before.subscriptions, { trial: 2, paid: 0, expired: 0 });
    assert.equal(before.registrations_by_month[5].count, 2);

    const tariff = expectStatus(
      await app.api.post(
        '/tariffs',
        { name: 'Ikki oylik', price: 600000, duration_days: 60 },
        { token: super_token },
      ),
      201,
    ).data;
    const request = expectStatus(
      await app.api.post('/billing/requests', { tariff_id: tariff.id }, { token: owner.token }),
      201,
    ).data;
    assert.equal(
      expectStatus(await app.api.get('/platform-stats', { token: super_token }), 200).data
        .pending_requests,
      1,
    );
    expectStatus(
      await app.api.patch(`/payment-requests/${request.id}/approve`, {}, { token: super_token }),
      200,
    );

    const after = expectStatus(
      await app.api.get('/platform-stats', { token: super_token }),
      200,
    ).data;
    assert.equal(after.pending_requests, 0);
    assert.equal(after.revenue.this_month, 600000);
    // A paid period bought during the trial applies its terms at once, so the
    // education counts as paid; it brings no MRR until the period begins.
    assert.deepEqual(after.subscriptions, { trial: 1, paid: 1, expired: 0 });
    assert.equal(after.mrr, 0);

    expectStatus(await app.api.get('/platform-stats', { token: owner.token }), 401);
  });
});
