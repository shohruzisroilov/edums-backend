/* eslint-disable @typescript-eslint/no-explicit-any */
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

describe('Students, enrolments and leads', () => {
  let app: TestApp;
  let owner: Actor;
  let other_owner: Actor;
  let branch_id: string;
  let group_id: string;
  let finished_group_id: string;
  let student_id: string;
  let enrollment_id: string;

  before(async () => {
    app = await createTestApp();
    const super_token = await loginSuperAdmin(app.api);

    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
    ({ owner: other_owner } = await createEducation(app.api, super_token, 'Markaz B'));

    branch_id = expectStatus(await get('/branches'), 200).data[0].id;
    const course_id = expectStatus(await post('/courses', { name: 'IELTS', price: 400000 }), 201)
      .data.id;
    const lessons = { start_date: '2026-01-01', lesson_start: '10:00', lesson_end: '11:00' };

    group_id = expectStatus(
      await post('/groups', { name: 'G1', course_id, branch_id, lesson_days: [1], ...lessons }),
      201,
    ).data.id;
    finished_group_id = expectStatus(
      await post('/groups', {
        name: 'G0',
        course_id,
        branch_id,
        lesson_days: [2],
        status: 'finished',
        ...lessons,
      }),
      201,
    ).data.id;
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

  const student = (extra: Record<string, unknown> = {}) => ({
    branch_id,
    first_name: 'Aziz',
    last_name: 'Karimov',
    ...extra,
  });

  describe('students', () => {
    it('needs a phone to reach them — theirs or a parent’s', async () => {
      expectStatus(await post('/students', student()), 400);

      const created = expectStatus(
        await post('/students', student({ parent_phone: '+998901112244', phone_number: '' })),
        201,
      ).data;

      student_id = created.id;
      assert.equal(created.phone_number, null);
      assert.equal(created.branch.id, branch_id);
      assert.deepEqual(created.groups, []);
    });

    it('is not visible to another education', async () => {
      expectStatus(await get(`/students/${student_id}`, other_owner.token), 404);
    });
  });

  describe('enrolments', () => {
    it('puts a student into a group at the group price', async () => {
      const enrollment = expectStatus(
        await post(`/groups/${group_id}/students`, { student_id, joined_at: '2026-09-01' }),
        201,
      ).data;

      enrollment_id = enrollment.id;
      assert.equal(enrollment.monthly_price, 400000);
      assert.equal(enrollment.left_at, null);
    });

    it('refuses a second open stay in the same group', async () => {
      expectStatus(await post(`/groups/${group_id}/students`, { student_id }), 409);
    });

    it('refuses a finished group', async () => {
      expectStatus(await post(`/groups/${finished_group_id}/students`, { student_id }), 400);
    });

    it('takes a discounted price and counts the group', async () => {
      const second = expectStatus(
        await post('/students', student({ first_name: 'Bek', phone_number: '+998901112255' })),
        201,
      ).data;

      const enrollment = expectStatus(
        await post(`/groups/${group_id}/students`, {
          student_id: second.id,
          monthly_price: 300000,
        }),
        201,
      ).data;
      assert.equal(enrollment.monthly_price, 300000);

      const group = expectStatus(await get(`/groups/${group_id}`), 200).data;
      assert.equal(group.students_count, 2);

      const in_group = expectStatus(await get(`/students?group_id=${group_id}`), 200);
      assert.equal(in_group.count, 2);
      assert.deepEqual(in_group.data[0].groups, [{ id: group_id, name: 'G1' }]);
    });

    it('closes a stay when the student leaves, and opens a new one on return', async () => {
      expectStatus(await patch(`/enrollments/${enrollment_id}`, { left_at: '2026-08-01' }), 400);
      expectStatus(await patch(`/enrollments/${enrollment_id}`, { left_at: '2026-10-31' }), 200);

      const now = expectStatus(await get(`/groups/${group_id}/students`), 200).data;
      const ever = expectStatus(
        await get(`/groups/${group_id}/students?include_left=true`),
        200,
      ).data;
      assert.equal(now.length, 1);
      assert.equal(ever.length, 2);

      expectStatus(await post(`/groups/${group_id}/students`, { student_id }), 201);

      const history = expectStatus(await get(`/students/${student_id}/enrollments`), 200).data;
      assert.equal(history.length, 2);
    });

    it('keeps students and groups that have history', async () => {
      expectStatus(await app.api.delete(`/students/${student_id}`, { token: owner.token }), 409);
      expectStatus(await app.api.delete(`/groups/${group_id}`, { token: owner.token }), 409);
    });

    it('does not enrol an archived student', async () => {
      const archived = expectStatus(
        await post('/students', student({ phone_number: '+998901112266', status: 'archived' })),
        201,
      ).data;

      expectStatus(await post(`/groups/${group_id}/students`, { student_id: archived.id }), 400);
    });
  });

  describe('leads', () => {
    let lead_id: string;

    it('opens a lead as new; "won" only comes from converting', async () => {
      expectStatus(
        await post('/leads', { first_name: 'Lola', phone_number: '+998907770011', status: 'won' }),
        400,
      );

      const lead = expectStatus(
        await post('/leads', {
          first_name: 'Lola',
          phone_number: '+998907770011',
          source: 'instagram',
        }),
        201,
      ).data;

      lead_id = lead.id;
      assert.equal(lead.status, 'new');
      expectStatus(await patch(`/leads/${lead_id}`, { status: 'won' }), 400);

      const stats = expectStatus(await get('/leads/stats'), 200).data;
      assert.equal(stats.new, 1);
    });

    it('converts only with students.create, and enrols only with students.update', async () => {
      const lead_manager = await createUser(app.api, owner.token, [
        (await createRole(app.api, owner.token, 'Lid menejeri', ['leads.view', 'leads.update'])).id,
      ]);
      expectStatus(
        await post(
          `/leads/${lead_id}/convert`,
          { branch_id, last_name: 'Aliyeva' },
          lead_manager.token,
        ),
        403,
      );

      const registrar = await createUser(app.api, owner.token, [
        (
          await createRole(app.api, owner.token, 'Qabul', [
            'leads.view',
            'leads.update',
            'students.create',
          ])
        ).id,
      ]);
      expectStatus(
        await post(
          `/leads/${lead_id}/convert`,
          { branch_id, last_name: 'Aliyeva', group_id },
          registrar.token,
        ),
        403,
      );
    });

    it('opens the student, enrols them and marks the lead won — at once', async () => {
      const lead = expectStatus(
        await post(`/leads/${lead_id}/convert`, { branch_id, last_name: 'Aliyeva', group_id }),
        200,
      ).data;

      assert.equal(lead.status, 'won');
      assert.equal(lead.student.last_name, 'Aliyeva');

      const in_group = expectStatus(await get(`/groups/${group_id}/students`), 200).data;
      assert.ok(in_group.some((item: any) => item.student.id === lead.student.id));

      expectStatus(await post(`/leads/${lead_id}/convert`, { branch_id, last_name: 'X' }), 409);
      expectStatus(await patch(`/leads/${lead_id}`, { status: 'lost' }), 400);
    });

    it('rolls the student back when enrolling fails', async () => {
      const lead = expectStatus(
        await post('/leads', { first_name: 'Olim', phone_number: '+998907770022' }),
        201,
      ).data;
      const before = expectStatus(await get('/students'), 200).count;

      expectStatus(
        await post(`/leads/${lead.id}/convert`, {
          branch_id,
          last_name: 'Olimov',
          group_id: finished_group_id,
        }),
        400,
      );

      assert.equal(expectStatus(await get('/students'), 200).count, before);
      assert.equal(expectStatus(await get(`/leads/${lead.id}`), 200).data.status, 'new');
    });
  });
});
