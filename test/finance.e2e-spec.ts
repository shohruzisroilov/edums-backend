/* eslint-disable @typescript-eslint/no-explicit-any */
import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  businessDate,
  businessMonth,
  monthEnd,
  monthStart,
  nextMonth,
  previousMonth,
} from '../src/common/utils/dates';
import {
  Actor,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  loginSuperAdmin,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

describe('Payments, balances and attendance', () => {
  let app: TestApp;
  let owner: Actor;
  let other_owner: Actor;
  let group_id: string;
  let other_group_id: string;
  const students: Record<'a' | 'b' | 'c' | 'd', string> = { a: '', b: '', c: '', d: '' };

  const today = businessDate();
  const this_month = businessMonth();
  const last_month = previousMonth(this_month);
  const next_month = nextMonth(this_month);

  before(async () => {
    app = await createTestApp();
    const super_token = await loginSuperAdmin(app.api);

    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
    ({ owner: other_owner } = await createEducation(app.api, super_token, 'Markaz B'));

    const branch_id = expectStatus(await get('/branches'), 200).data[0].id;
    const course_id = expectStatus(await post('/courses', { name: 'IELTS', price: 400000 }), 201)
      .data.id;
    const every_day = {
      course_id,
      branch_id,
      lesson_days: [1, 2, 3, 4, 5, 6, 7],
      start_date: monthStart(previousMonth(last_month)),
      lesson_start: '10:00',
      lesson_end: '11:00',
    };

    group_id = expectStatus(await post('/groups', { name: 'G1', ...every_day }), 201).data.id;
    other_group_id = expectStatus(
      await post('/groups', {
        name: 'G2',
        ...every_day,
        lesson_start: '12:00',
        lesson_end: '13:00',
      }),
      201,
    ).data.id;

    for (const key of Object.keys(students) as Array<keyof typeof students>) {
      students[key] = expectStatus(
        await post('/students', {
          branch_id,
          first_name: key.toUpperCase(),
          last_name: 'Test',
          phone_number: `+99890000000${Object.keys(students).indexOf(key)}`,
        }),
        201,
      ).data.id;
    }

    // a: since last month; b: this month, discounted; c: starts next month;
    // d: last month only.
    await enrol(students.a, { joined_at: monthStart(last_month) });
    await enrol(students.b, { joined_at: monthStart(this_month), monthly_price: 300000 });
    await enrol(students.c, { joined_at: monthStart(next_month) });
    const d = await enrol(students.d, { joined_at: monthStart(last_month) });
    expectStatus(await patch(`/enrollments/${d.id}`, { left_at: monthEnd(last_month) }), 200);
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
  function patch(path: string, body: unknown, token = owner.token) {
    return app.api.patch(path, body, { token });
  }
  async function enrol(student_id: string, extra: Record<string, unknown>) {
    return expectStatus(await post(`/groups/${group_id}/students`, { student_id, ...extra }), 201)
      .data;
  }
  async function balance(student_id: string) {
    return expectStatus(await get(`/students/${student_id}/balance`), 200).data;
  }

  describe('balances', () => {
    it('charges every month a stay touches, at its own price', async () => {
      assert.equal((await balance(students.a)).charged, 800000);
      assert.equal((await balance(students.b)).charged, 300000);
      assert.equal((await balance(students.c)).charged, 0);
      assert.equal((await balance(students.d)).charged, 400000);
    });

    // A payment for a group the student is not in enrols them (the cashbox
    // takes both at once) — but only where an enrolment itself is allowed.
    it('refuses a payment that would enrol an archived student', async () => {
      const branch_id = expectStatus(await get('/branches'), 200).data[0].id;
      const archived = expectStatus(
        await post('/students', {
          branch_id,
          first_name: 'E',
          last_name: 'Test',
          phone_number: '+998900000009',
          status: 'archived',
        }),
        201,
      ).data.id;

      expectStatus(
        await post('/payments', { student_id: archived, group_id: other_group_id, amount: 1000 }),
        400,
      );
      assert.equal(
        expectStatus(await get(`/students/${archived}/enrollments`), 200).data.length,
        0,
      );
      assert.equal(expectStatus(await get(`/payments?student_id=${archived}`), 200).count, 0);
    });

    it('counts payments towards the balance', async () => {
      const payment = expectStatus(
        await post('/payments', {
          student_id: students.a,
          group_id,
          amount: 500000,
          method: 'card',
        }),
        201,
      ).data;
      assert.equal(payment.paid_at, today);
      assert.equal(payment.received_by.id, owner.id);

      expectStatus(
        await post('/payments', { student_id: students.b, group_id, amount: 300000 }),
        201,
      );

      const a = await balance(students.a);
      assert.equal(a.paid, 500000);
      assert.equal(a.balance, -300000);
      assert.equal(a.groups[0].monthly_price, 400000);

      assert.equal((await balance(students.b)).balance, 0);
    });

    it('lists debtors, biggest debt first, with the total', async () => {
      const debtors = expectStatus(await get('/debtors'), 200);

      assert.deepEqual(
        debtors.data.map((row: any) => [row.student.id, row.debt]),
        [
          [students.d, 400000],
          [students.a, 300000],
        ],
      );
      assert.equal(debtors.count, 2);
      assert.equal(debtors.total_debt, 700000);

      const page = expectStatus(await get('/debtors?limit=1&offset=1'), 200);
      assert.equal(page.data[0].student.id, students.a);
      assert.equal(page.count, 2);
      assert.equal(page.total_debt, 700000);
    });

    it('shows each balance in the students list, only to who may see payments', async () => {
      const list = expectStatus(await get('/students?limit=50'), 200).data;
      const by_id = new Map(list.map((row: any) => [row.id, row.balance]));
      assert.equal(by_id.get(students.a), -300000);
      assert.equal(by_id.get(students.b), 0);
      assert.equal(by_id.get(students.c), 0);
      assert.equal(by_id.get(students.d), -400000);

      const role = await createRole(app.api, owner.token, 'Qabulxona', ['students.view']);
      const reception = await createUser(app.api, owner.token, [role.id]);
      const hidden = expectStatus(await get('/students', reception.token), 200).data;
      assert.ok(hidden.length > 0);
      assert.ok(hidden.every((row: any) => !('balance' in row)));
    });

    it('sums the payments list over every match', async () => {
      const all = expectStatus(await get('/payments'), 200);
      assert.equal(all.count, 2);
      assert.equal(all.sum, 800000);

      const cards = expectStatus(await get('/payments?method=card'), 200);
      assert.equal(cards.sum, 500000);

      const before_today = expectStatus(await get(`/payments?to=${monthEnd(last_month)}`), 200);
      assert.equal(before_today.count, 0);
    });

    it('forgets a deleted payment', async () => {
      const [payment] = expectStatus(await get(`/payments?student_id=${students.b}`), 200).data;

      expectStatus(await app.api.delete(`/payments/${payment.id}`, { token: owner.token }), 200);
      assert.equal((await balance(students.b)).balance, -300000);
    });

    it('is closed to other educations and to users without the permission', async () => {
      expectStatus(await get(`/students/${students.a}/balance`, other_owner.token), 404);

      const role = await createRole(app.api, owner.token, 'Oqituvchi', ['groups.view']);
      const teacher = await createUser(app.api, owner.token, [role.id]);
      expectStatus(await get('/debtors', teacher.token), 403);
    });
  });

  describe('attendance', () => {
    it('marks today and shows it in the month', async () => {
      expectStatus(
        await app.api.put(
          `/groups/${group_id}/attendance`,
          {
            date: today,
            records: [
              { student_id: students.a, status: 'present' },
              { student_id: students.b, status: 'absent' },
            ],
          },
          { token: owner.token },
        ),
        200,
      );

      const month = expectStatus(await get(`/groups/${group_id}/attendance`), 200).data;
      assert.equal(month.month, this_month);
      assert.ok(month.lesson_dates.includes(today));
      // d left last month, c starts next month.
      assert.deepEqual(
        month.students.map((row: any) => row.student.id).sort(),
        [students.a, students.b].sort(),
      );

      const a = month.students.find((row: any) => row.student.id === students.a);
      assert.deepEqual(a.records[today], [{ status: 'present', order: 1 }]);
      // The stays tell the client on which days a student can be marked.
      assert.deepEqual(a.stays, [{ joined_at: monthStart(last_month), left_at: null }]);
    });

    it('overwrites a day marked again', async () => {
      expectStatus(
        await app.api.put(
          `/groups/${group_id}/attendance`,
          { date: today, records: [{ student_id: students.a, status: 'late' }] },
          { token: owner.token },
        ),
        200,
      );

      const summary = expectStatus(await get(`/students/${students.a}/attendance`), 200).data
        .summary;
      assert.deepEqual(summary, { present: 0, absent: 0, late: 1, excused: 0 });
    });

    it('refuses the future and students who were not in the group that day', async () => {
      expectStatus(
        await app.api.put(
          `/groups/${group_id}/attendance`,
          {
            date: monthStart(next_month),
            records: [{ student_id: students.a, status: 'present' }],
          },
          { token: owner.token },
        ),
        400,
      );
      expectStatus(
        await app.api.put(
          `/groups/${group_id}/attendance`,
          { date: today, records: [{ student_id: students.c, status: 'present' }] },
          { token: owner.token },
        ),
        400,
      );
    });
  });

  describe('leaving', () => {
    it('stops billing an archived student', async () => {
      const charged = (await balance(students.a)).charged;

      const student = expectStatus(
        await patch(`/students/${students.a}`, { status: 'archived' }),
        200,
      ).data;
      assert.deepEqual(student.groups, []);

      const stays = expectStatus(await get(`/students/${students.a}/enrollments`), 200).data;
      assert.ok(stays.every((stay: any) => stay.left_at === today));
      // This month is still charged, and no month after it will be.
      assert.equal((await balance(students.a)).charged, charged);
    });

    it('closes the stays of a group marked finished', async () => {
      expectStatus(await patch(`/groups/${group_id}`, { status: 'finished' }), 200);

      assert.equal(expectStatus(await get(`/groups/${group_id}/students`), 200).data.length, 0);
      // c's stay had not begun yet: it ends where it starts and costs nothing.
      assert.equal((await balance(students.c)).charged, 0);
    });
  });
});
