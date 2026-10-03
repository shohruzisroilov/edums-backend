/* eslint-disable @typescript-eslint/no-explicit-any */
import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { businessDate } from '../src/common/utils/dates';
import {
  Actor,
  createEducation,
  createRole,
  createUser,
  expectStatus,
  loginSuperAdmin,
  uniquePhone,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

const OWN = [
  'groups.view_own',
  'students.view_own',
  'attendance.view_own',
  'attendance.mark_own',
  'reports.view_own',
];

describe('Teacher scope (*_own permissions)', () => {
  let app: TestApp;
  let owner: Actor;
  /** The default teacher: every permission scoped to their own groups. */
  let teacher: Actor;
  /** Sees every group (groups.view) but marks only the ones they teach. */
  let senior: Actor;
  let own_group: string;
  let senior_group: string;
  /** In both groups. */
  let shared: string;
  /** Only in the senior teacher's group. */
  let outsider: string;

  const today = businessDate();
  const month = today.slice(0, 7);
  const start = `${month}-01`;

  before(async () => {
    app = await createTestApp();
    ({ owner } = await createEducation(app.api, await loginSuperAdmin(app.api), 'Scope'));

    const as = (token: string) => ({ token });
    const teacher_role = await createRole(app.api, owner.token, 'Ustoz', OWN);
    const senior_role = await createRole(app.api, owner.token, 'Katta ustoz', [
      'groups.view',
      'attendance.view_own',
      'attendance.mark_own',
    ]);
    teacher = await createUser(app.api, owner.token, [teacher_role.id]);
    senior = await createUser(app.api, owner.token, [senior_role.id]);

    const branch_id = expectStatus(await app.api.get('/branches', as(owner.token)), 200).data[0].id;
    const course_id = expectStatus(
      await app.api.post('/courses', { name: 'Matematika', price: 300000 }, as(owner.token)),
      201,
    ).data.id;

    const group = async (name: string, teacher_id: string, lesson_start: string) =>
      expectStatus(
        await app.api.post(
          '/groups',
          {
            name,
            course_id,
            branch_id,
            teacher_id,
            start_date: start,
            lesson_days: [1, 2, 3, 4, 5, 6, 7],
            lesson_start,
            lesson_end: lesson_start.replace(/^(\d\d)/, (h) => String(Number(h) + 1)),
          },
          as(owner.token),
        ),
        201,
      ).data.id;
    own_group = await group('MAT-1', teacher.id, '09:00');
    senior_group = await group('MAT-2', senior.id, '11:00');

    const student = async (first_name: string) =>
      expectStatus(
        await app.api.post(
          '/students',
          { branch_id, first_name, last_name: 'Test', phone_number: uniquePhone() },
          as(owner.token),
        ),
        201,
      ).data.id;
    shared = await student('Umumiy');
    outsider = await student('Begona');

    const enroll = async (group_id: string, student_id: string) =>
      expectStatus(
        await app.api.post(
          `/groups/${group_id}/students`,
          { student_id, joined_at: start },
          as(owner.token),
        ),
        201,
      );
    await enroll(own_group, shared);
    await enroll(senior_group, shared);
    await enroll(senior_group, outsider);
  });

  after(async () => {
    await app?.close();
  });

  const mark = (group_id: string, student_id: string, status: string, token: string) =>
    app.api.put(
      `/groups/${group_id}/attendance`,
      { date: today, records: [{ student_id, status }] },
      { token },
    );

  it('a teacher sees only the groups they teach and the students in them', async () => {
    const groups = expectStatus(await app.api.get('/groups', { token: teacher.token }), 200).data;
    assert.deepEqual(
      groups.map((item: any) => item.id),
      [own_group],
    );
    expectStatus(await app.api.get(`/groups/${senior_group}`, { token: teacher.token }), 404);

    const students = expectStatus(
      await app.api.get('/students', { token: teacher.token }),
      200,
    ).data;
    assert.deepEqual(
      students.map((item: any) => item.id),
      [shared],
    );
    expectStatus(await app.api.get(`/students/${outsider}`, { token: teacher.token }), 404);
  });

  it('attendance.mark_own marks only the groups one teaches, groups.view or not', async () => {
    // groups.view lets the senior teacher open the group, not mark it.
    expectStatus(await app.api.get(`/groups/${own_group}`, { token: senior.token }), 200);
    expectStatus(await mark(own_group, shared, 'present', senior.token), 404);

    expectStatus(await mark(senior_group, shared, 'absent', senior.token), 200);
    expectStatus(await mark(own_group, shared, 'present', teacher.token), 200);
    expectStatus(await mark(senior_group, outsider, 'present', teacher.token), 404);
  });

  it('a lesson number is a small positive integer', async () => {
    for (const lesson_order of [0, 1.5, 11]) {
      expectStatus(
        await app.api.put(
          `/groups/${own_group}/attendance`,
          { date: today, lesson_order, records: [{ student_id: shared, status: 'present' }] },
          { token: teacher.token },
        ),
        400,
      );
    }
  });

  it("attendance.view_own shows a student's marks from one's own groups only", async () => {
    const path = `/students/${shared}/attendance?month=${month}`;

    const own = expectStatus(await app.api.get(path, { token: teacher.token }), 200).data;
    assert.deepEqual(
      own.records.map((record: any) => record.group.id),
      [own_group],
    );
    assert.deepEqual(own.summary, { present: 1, absent: 0, late: 0, excused: 0 });

    const all = expectStatus(await app.api.get(path, { token: owner.token }), 200).data;
    assert.equal(all.records.length, 2);

    expectStatus(
      await app.api.get(`/groups/${senior_group}/attendance`, { token: teacher.token }),
      404,
    );
  });

  it("the teacher's dashboard counts the students in their groups now", async () => {
    const before_leaving = expectStatus(
      await app.api.get('/dashboard', { token: teacher.token }),
      200,
    ).data;
    assert.equal(before_leaving.students.active, 1);
    assert.equal(before_leaving.active_groups, 1);

    const stays = expectStatus(
      await app.api.get(`/groups/${own_group}/students`, { token: owner.token }),
      200,
    ).data;
    expectStatus(
      await app.api.patch(
        `/enrollments/${stays[0].id}`,
        { left_at: today },
        { token: owner.token },
      ),
      200,
    );

    // Still an active student of the education, but no longer this teacher's.
    const after_leaving = expectStatus(
      await app.api.get('/dashboard', { token: teacher.token }),
      200,
    ).data;
    assert.equal(after_leaving.students.active, 0);
  });

  it('enrolling goes by students.update, whoever teaches the group', async () => {
    const role = await createRole(app.api, owner.token, 'Qabulxona', [
      'students.view',
      'students.update',
      'groups.view_own',
    ]);
    const desk = await createUser(app.api, owner.token, [role.id]);

    expectStatus(
      await app.api.post(
        `/groups/${own_group}/students`,
        { student_id: outsider, joined_at: today },
        { token: desk.token },
      ),
      201,
    );
  });
});
