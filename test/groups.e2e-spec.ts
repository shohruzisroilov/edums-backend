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

describe('Courses, rooms and groups', () => {
  let app: TestApp;
  let owner: Actor;
  let other_owner: Actor;
  let branch_id: string;
  let course_id: string;
  let room_id: string;
  let first_group_id: string;

  const lessons = { start_date: '2026-10-01', lesson_start: '14:00', lesson_end: '15:30' };

  before(async () => {
    app = await createTestApp();
    const super_token = await loginSuperAdmin(app.api);

    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
    ({ owner: other_owner } = await createEducation(app.api, super_token, 'Markaz B'));

    branch_id = expectStatus(await app.api.get('/branches', { token: owner.token }), 200).data[0]
      .id;
  });

  after(async () => {
    await app?.close();
  });

  const post = (path: string, body: unknown, token = owner.token) =>
    app.api.post(path, body, { token });

  it('opens courses with unique names', async () => {
    course_id = expectStatus(
      await post('/courses', { name: 'IELTS', price: 400000, duration_months: 3 }),
      201,
    ).data.id;

    expectStatus(await post('/courses', { name: 'ielts', price: 1 }), 409);
  });

  it('puts rooms into a branch', async () => {
    room_id = expectStatus(await post('/rooms', { branch_id, name: '101', capacity: 12 }), 201).data
      .id;

    expectStatus(await post('/rooms', { branch_id, name: '101' }), 409);
  });

  it('lists teachers to pick without the users permission', async () => {
    const role = await createRole(app.api, owner.token, 'Guruh menejeri', ['groups.create']);
    const manager = await createUser(app.api, owner.token, [role.id]);

    const options = expectStatus(
      await app.api.get('/users/options', { token: manager.token }),
      200,
    ).data;

    assert.ok(options.some((user: any) => user.id === owner.id));
    assert.equal('phone_number' in options[0], false);
    expectStatus(await app.api.get('/groups', { token: manager.token }), 403);
  });

  it('opens a group with the course price and sorted weekdays', async () => {
    const group = expectStatus(
      await post('/groups', {
        name: 'IELTS-1',
        course_id,
        branch_id,
        room_id,
        teacher_id: owner.id,
        lesson_days: [5, 1, 3],
        ...lessons,
      }),
      201,
    ).data;

    first_group_id = group.id;
    assert.equal(group.price, 400000);
    assert.deepEqual(group.lesson_days, [1, 3, 5]);
    assert.equal(group.lesson_start, '14:00');
    assert.equal(group.room.name, '101');
    assert.equal(group.room.capacity, 12);
    assert.equal(group.teacher.id, owner.id);
  });

  it('refuses a room taken at that time', async () => {
    const response = await post('/groups', {
      name: 'Band xona',
      course_id,
      branch_id,
      room_id,
      lesson_days: [3],
      start_date: '2026-10-01',
      lesson_start: '15:00',
      lesson_end: '16:00',
    });

    expectStatus(response, 409);
    assert.match(response.body.message, /Xona band.*IELTS-1/);
  });

  it('refuses a teacher taken at that time, in another room', async () => {
    const other_room = expectStatus(await post('/rooms', { branch_id, name: '102' }), 201).data;
    const response = await post('/groups', {
      name: 'Band oqituvchi',
      course_id,
      branch_id,
      room_id: other_room.id,
      teacher_id: owner.id,
      lesson_days: [5],
      start_date: '2026-10-01',
      lesson_start: '14:30',
      lesson_end: '15:00',
    });

    expectStatus(response, 409);
    assert.match(response.body.message, /Oqituvchi band/);
  });

  it('allows back-to-back lessons and other weekdays', async () => {
    const base = { course_id, branch_id, room_id, start_date: '2026-10-01' };

    expectStatus(
      await post('/groups', {
        ...base,
        name: 'Keyingi dars',
        lesson_days: [1],
        lesson_start: '15:30',
        lesson_end: '17:00',
      }),
      201,
    );
    expectStatus(
      await post('/groups', {
        ...base,
        name: 'Seshanba',
        lesson_days: [2],
        lesson_start: '14:00',
        lesson_end: '15:30',
      }),
      201,
    );
  });

  it('does not count a group that ended before the other starts', async () => {
    expectStatus(
      await post('/groups', {
        name: 'Oldingi oqim',
        course_id,
        branch_id,
        room_id,
        lesson_days: [3],
        start_date: '2026-01-01',
        end_date: '2026-06-30',
        lesson_start: '14:00',
        lesson_end: '15:30',
      }),
      201,
    );
  });

  it('refuses a lesson that ends before it starts, and a room of another branch', async () => {
    expectStatus(
      await post('/groups', {
        name: 'Xato vaqt',
        course_id,
        branch_id,
        lesson_days: [6],
        start_date: '2026-10-01',
        lesson_start: '15:00',
        lesson_end: '14:00',
      }),
      400,
    );

    const second_branch = expectStatus(await post('/branches', { name: 'Yunusobod' }), 201).data;
    expectStatus(
      await post('/groups', {
        name: 'Boshqa filial xonasi',
        course_id,
        branch_id: second_branch.id,
        room_id,
        lesson_days: [6],
        ...lessons,
      }),
      400,
    );
  });

  it('frees the room once a group is finished', async () => {
    expectStatus(
      await app.api.patch(
        `/groups/${first_group_id}`,
        { status: 'finished' },
        { token: owner.token },
      ),
      200,
    );

    expectStatus(
      await post('/groups', {
        name: 'Yangi oqim',
        course_id,
        branch_id,
        room_id,
        lesson_days: [3],
        ...lessons,
      }),
      201,
    );
  });

  it('builds the schedule from active groups, earliest first', async () => {
    const schedule = expectStatus(
      await app.api.get('/groups/schedule', { token: owner.token }),
      200,
    ).data;

    assert.ok(schedule.every((group: any) => group.status === 'active'));
    assert.ok(!schedule.some((group: any) => group.id === first_group_id));

    const starts = schedule.map((group: any) => group.lesson_start);
    assert.deepEqual(starts, [...starts].sort());
  });

  it('keeps courses, rooms and branches that groups use', async () => {
    expectStatus(await app.api.delete(`/courses/${course_id}`, { token: owner.token }), 409);
    expectStatus(await app.api.delete(`/rooms/${room_id}`, { token: owner.token }), 409);
    expectStatus(await app.api.delete(`/branches/${branch_id}`, { token: owner.token }), 409);
  });

  it('does not show another education’s group', async () => {
    expectStatus(await app.api.get(`/groups/${first_group_id}`, { token: other_owner.token }), 404);
    expectStatus(
      await app.api.post(
        '/groups',
        { name: 'X', course_id, branch_id, lesson_days: [1], ...lessons },
        { token: other_owner.token },
      ),
      400,
    );
  });
});
