/* eslint-disable @typescript-eslint/no-explicit-any */
import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { businessMonth, monthStart } from '../src/common/utils/dates';
import {
  Actor,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  loginSuperAdmin,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

describe('Expenses and salaries', () => {
  let app: TestApp;
  let owner: Actor;
  let teacher: Actor;
  const month = businessMonth();

  before(async () => {
    app = await createTestApp();
    const super_token = await loginSuperAdmin(app.api);
    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));

    const role = await createRole(app.api, owner.token, 'Oqituvchi', ['groups.view']);
    teacher = await createUser(app.api, owner.token, [role.id]);

    const branch_id = expectStatus(await get('/branches'), 200).data[0].id;
    const course_id = expectStatus(await post('/courses', { name: 'IELTS', price: 400000 }), 201)
      .data.id;
    const group_id = expectStatus(
      await post('/groups', {
        name: 'G1',
        course_id,
        branch_id,
        teacher_id: teacher.id,
        lesson_days: [1, 3, 5],
        start_date: '2025-01-01',
        lesson_start: '10:00',
        lesson_end: '11:00',
      }),
      201,
    ).data.id;

    for (const [index, name] of ['Aziz', 'Bek', 'Vali'].entries()) {
      const student = expectStatus(
        await post('/students', {
          branch_id,
          first_name: name,
          last_name: 'Test',
          phone_number: `+99890200000${index}`,
        }),
        201,
      ).data;
      expectStatus(
        await post(`/groups/${group_id}/students`, {
          student_id: student.id,
          joined_at: monthStart(month),
        }),
        201,
      );
      if (index === 0) {
        expectStatus(
          await post('/payments', { student_id: student.id, group_id, amount: 400000 }),
          201,
        );
      }
    }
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
  function put(path: string, body: unknown) {
    return app.api.put(path, body, { token: owner.token });
  }
  async function teacherRow() {
    const sheet = expectStatus(await get(`/salaries?month=${month}`), 200).data;
    return sheet.rows.find((row: any) => row.user.id === teacher.id);
  }

  describe('expenses', () => {
    it('records expenses and sums them', async () => {
      expectStatus(await post('/expenses', { category: 'rent', amount: 5000000 }), 201);
      expectStatus(
        await post('/expenses', { category: 'marketing', amount: 1000000, note: 'Instagram' }),
        201,
      );

      const list = expectStatus(await get('/expenses'), 200);
      assert.equal(list.count, 2);
      assert.equal(list.sum, 6000000);
      assert.equal(expectStatus(await get('/expenses?category=rent'), 200).sum, 5000000);
    });

    it('leaves the salary category to salary payouts', async () => {
      expectStatus(await post('/expenses', { category: 'salary', amount: 1 }), 400);
    });
  });

  describe('salaries', () => {
    it('lists a teacher of an active group even without a rate', async () => {
      const row = await teacherRow();

      assert.equal(row.rate, null);
      assert.equal(row.groups_count, 1);
      assert.equal(row.students_count, 3);
      assert.equal(row.revenue, 400000);
      assert.equal(row.accrued, 0);
    });

    it('accrues by the rate', async () => {
      expectStatus(
        await put(`/salaries/rates/${teacher.id}`, { type: 'percent', value: 150 }),
        400,
      );

      expectStatus(await put(`/salaries/rates/${teacher.id}`, { type: 'percent', value: 30 }), 200);
      assert.equal((await teacherRow()).accrued, 120000);

      expectStatus(
        await put(`/salaries/rates/${teacher.id}`, { type: 'per_student', value: 50000 }),
        200,
      );
      assert.equal((await teacherRow()).accrued, 150000);

      expectStatus(
        await put(`/salaries/rates/${teacher.id}`, { type: 'fixed', value: 3000000 }),
        200,
      );
      assert.equal((await teacherRow()).accrued, 3000000);
    });

    it('pays a salary as an expense, and cancels both together', async () => {
      const payout = expectStatus(
        await post('/salaries/payouts', { user_id: teacher.id, month, amount: 1000000 }),
        201,
      ).data;

      const row = await teacherRow();
      assert.equal(row.paid, 1000000);
      assert.equal(row.balance, 2000000);

      const salary_expenses = expectStatus(await get('/expenses?category=salary'), 200);
      assert.equal(salary_expenses.count, 1);
      assert.equal(salary_expenses.data[0].is_salary_payout, true);
      expectStatus(
        await app.api.delete(`/expenses/${salary_expenses.data[0].id}`, { token: owner.token }),
        400,
      );

      const dashboard = expectStatus(await get('/dashboard'), 200).data;
      assert.equal(dashboard.expenses.this_month, 7000000);
      assert.equal(dashboard.profit_this_month, 400000 - 7000000);

      expectStatus(
        await app.api.delete(`/salaries/payouts/${payout.id}`, { token: owner.token }),
        200,
      );
      assert.equal((await teacherRow()).paid, 0);
      assert.equal(expectStatus(await get('/expenses?category=salary'), 200).count, 0);
    });

    it('is behind the salaries permissions', async () => {
      expectStatus(await get('/salaries', teacher.token), 403);
      expectStatus(await get('/expenses', teacher.token), 403);
    });
  });
});
