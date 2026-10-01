import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { CloseLeftEnrollments1790819144568 } from '../src/database/migrations/1790819144568-CloseLeftEnrollments';
import {
  Actor,
  createEducation,
  expectStatus,
  loginSuperAdmin,
  uniquePhone,
} from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

/**
 * The one-off migration that closes the stays an older release left open: of
 * students archived and groups finished before the services did it themselves.
 */
describe('Closing stays left open by an older release', () => {
  let app: TestApp;
  let owner: Actor;
  let education_id: string;
  let branch_id: string;
  let course_id: string;

  before(async () => {
    app = await createTestApp();
    const super_token = await loginSuperAdmin(app.api);
    ({ owner, education_id } = await createEducation(app.api, super_token, 'Markaz A'));

    branch_id = expectStatus(await get('/branches'), 200).data[0].id;
    course_id = expectStatus(await post('/courses', { name: 'IELTS', price: 400000 }), 201).data.id;
  });

  after(async () => {
    await app?.close();
  });

  function get(path: string) {
    return app.api.get(path, { token: owner.token });
  }
  function post(path: string, body: unknown) {
    return app.api.post(path, body, { token: owner.token });
  }

  async function groupWithStudent(name: string, lesson_start: string) {
    const group = expectStatus(
      await post('/groups', {
        name,
        course_id,
        branch_id,
        lesson_days: [1],
        start_date: '2026-01-01',
        lesson_start,
        lesson_end: `${lesson_start.slice(0, 2)}:45`,
      }),
      201,
    ).data;
    const student = expectStatus(
      await post('/students', {
        branch_id,
        first_name: name,
        last_name: 'Test',
        phone_number: uniquePhone(),
      }),
      201,
    ).data;
    expectStatus(
      await post(`/groups/${group.id}/students`, {
        student_id: student.id,
        joined_at: '2026-02-01',
      }),
      201,
    );

    return { group, student };
  }

  async function stays(student_id: string) {
    return expectStatus(await get(`/students/${student_id}/enrollments`), 200).data;
  }

  it('ends them on the day the status was set, or on the group’s end date', async () => {
    const archived = await groupWithStudent('A', '09:00');
    const finished = await groupWithStudent('F', '10:00');
    const ended = await groupWithStudent('E', '11:00');

    // What the older release left behind: the status changed, the stays open.
    await app.data_source.query(
      `UPDATE students SET status = 'archived', updated_at = '2026-03-10 07:00:00' WHERE id = $1`,
      [archived.student.id],
    );
    await app.data_source.query(
      `INSERT INTO audit_logs (education_id, actor_type, actor_id, action, entity_type, entity_id,
         summary, details, created_at)
       VALUES ($1, 'user', $2, 'group.update', 'group', $3, 'F', '{"status":"finished"}',
         '2026-04-20T10:00:00+05:00')`,
      [education_id, owner.id, finished.group.id],
    );
    await app.data_source.query(`UPDATE groups SET status = 'finished' WHERE id = $1`, [
      finished.group.id,
    ]);
    await app.data_source.query(
      `UPDATE groups SET status = 'finished', end_date = '2026-03-31',
         updated_at = '2026-05-02 07:00:00' WHERE id = $1`,
      [ended.group.id],
    );

    const runner = app.data_source.createQueryRunner();
    try {
      await new CloseLeftEnrollments1790819144568().up(runner);
    } finally {
      await runner.release();
    }

    assert.equal((await stays(archived.student.id))[0].left_at, '2026-03-10');
    assert.equal((await stays(finished.student.id))[0].left_at, '2026-04-20');
    assert.equal((await stays(ended.student.id))[0].left_at, '2026-03-31');
  });
});
