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

describe('Lead form on the education website', () => {
  let app: TestApp;
  let super_token: string;
  let owner: Actor;
  let other_owner: Actor;
  let course_id: string;
  let closed_course_id: string;
  let other_course_id: string;

  before(async () => {
    app = await createTestApp();
    super_token = await loginSuperAdmin(app.api);

    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
    ({ owner: other_owner } = await createEducation(app.api, super_token, 'Markaz B'));

    course_id = expectStatus(await post('/courses', { name: 'IELTS', price: 400000 }), 201).data.id;
    closed_course_id = expectStatus(
      await post('/courses', { name: 'Eski kurs', price: 100000, is_active: false }),
      201,
    ).data.id;
    other_course_id = expectStatus(
      await post('/courses', { name: 'Boshqa', price: 1 }, other_owner.token),
      201,
    ).data.id;
  });

  after(async () => {
    await app?.close();
  });

  function get(path: string, token = owner.token) {
    return app.api.get(path, { token });
  }
  function post(path: string, body?: unknown, token = owner.token) {
    return app.api.post(path, body, { token });
  }

  /** A fresh key, so every test gets its own rate-limit budget. */
  async function issueKey(token = owner.token): Promise<string> {
    return expectStatus(await post('/lead-form', undefined, token), 201).data.key;
  }

  function submit(key: string, body: unknown) {
    return app.api.post(`/public/lead-forms/${key}/leads`, body);
  }

  async function leadsByPhone(phone: string, token = owner.token): Promise<any[]> {
    return expectStatus(await get(`/leads?search=${encodeURIComponent(phone)}`, token), 200).data;
  }

  it('is off until turned on, and only settings.manage may manage it', async () => {
    assert.equal(expectStatus(await get('/lead-form'), 200).data, null);

    const role = await createRole(app.api, owner.token, 'Sotuv', ['leads.view', 'leads.create']);
    const seller = await createUser(app.api, owner.token, [role.id]);
    expectStatus(await get('/lead-form', seller.token), 403);
    expectStatus(await post('/lead-form', undefined, seller.token), 403);

    const key = await issueKey();
    assert.match(key, /^[A-Za-z0-9_-]{22}$/);
    assert.equal(expectStatus(await get('/lead-form'), 200).data.key, key);

    const log = expectStatus(await get('/audit-logs?entity_type=lead_form'), 200).data;
    assert.ok(log.some((row: any) => row.action === 'lead_form.create'));
  });

  it('describes the form: education name and active courses only', async () => {
    const key = await issueKey();
    const form = expectStatus(await app.api.get(`/public/lead-forms/${key}`), 200).data;

    assert.equal(form.education_name, 'Markaz A');
    assert.deepEqual(
      form.courses.map((course: any) => course.id),
      [course_id],
    );

    expectStatus(await app.api.get('/public/lead-forms/not-a-key'), 404);
    expectStatus(await app.api.get('/public/lead-forms/AAAAAAAAAAAAAAAAAAAAAA'), 404);
  });

  it('takes a JSON lead into the education that owns the key', async () => {
    const key = await issueKey();
    const body = expectStatus(
      await submit(key, {
        first_name: 'Aziz Karimov',
        phone_number: '+998 (90) 555-11-22',
        course_id,
        note: 'Kechqurun',
        utm_source: 'instagram',
        utm_campaign: 'sentyabr',
      }),
      200,
    );
    assert.equal(body.success, true);

    const [lead] = await leadsByPhone('+998905551122');
    assert.equal(lead.first_name, 'Aziz');
    assert.equal(lead.last_name, 'Karimov');
    assert.equal(lead.source, 'website');
    assert.equal(lead.status, 'new');
    assert.equal(lead.course?.id ?? lead.course_id, course_id);
    assert.match(lead.note, /Kechqurun/);
    assert.match(lead.note, /UTM: source=instagram, campaign=sentyabr/);

    assert.equal((await leadsByPhone('+998905551122', other_owner.token)).length, 0);
  });

  it('takes a Tilda webhook: form-encoded, capitalised names, test ping', async () => {
    const key = await issueKey();
    const send = (fields: Record<string, string>) =>
      app.api.raw(`/public/lead-forms/${key}/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(fields).toString(),
      });

    const ping = await send({ test: 'test' });
    assert.equal(ping.status, 200);

    const response = await send({
      Name: 'Dilnoza',
      Phone: '90 555 33 44',
      Email: 'dilnoza@example.com',
      formid: 'form123',
      tranid: '1:2',
    });
    assert.equal(response.status, 200);

    const [lead] = await leadsByPhone('+998905553344');
    assert.equal(lead.first_name, 'Dilnoza');
    assert.equal(lead.last_name, null);
    assert.match(lead.note, /Email: dilnoza@example.com/);
  });

  it('refuses a missing name or a phone that is not Uzbek', async () => {
    const key = await issueKey();

    expectStatus(await submit(key, { phone_number: '+998905550000' }), 400);
    expectStatus(await submit(key, { first_name: 'Ali', phone_number: '12345' }), 400);
    expectStatus(await submit(key, { first_name: 'Ali', phone_number: '+7 912 345 67 89' }), 400);
  });

  it('keeps one open lead per phone and notes the repeat on it', async () => {
    const key = await issueKey();
    const phone = '+998905557788';

    expectStatus(await submit(key, { first_name: 'Olim', phone_number: phone }), 200);
    expectStatus(
      await submit(key, { first_name: 'Olim', phone_number: phone, note: 'Yana yozdim' }),
      200,
    );

    let leads = await leadsByPhone(phone);
    assert.equal(leads.length, 1);
    assert.match(leads[0].note, /saytdan qayta ariza — Yana yozdim/);

    // A lost lead is closed: coming back is a new chance.
    expectStatus(
      await app.api.patch(`/leads/${leads[0].id}`, { status: 'lost' }, { token: owner.token }),
      200,
    );
    expectStatus(await submit(key, { first_name: 'Olim', phone_number: phone }), 200);

    leads = await leadsByPhone(phone);
    assert.equal(leads.length, 2);
  });

  it('drops a course that is closed or belongs to someone else', async () => {
    const key = await issueKey();

    for (const [phone, id] of [
      ['+998905550101', closed_course_id],
      ['+998905550102', other_course_id],
    ]) {
      expectStatus(
        await submit(key, { first_name: 'Kurs', phone_number: phone, course_id: id }),
        200,
      );
      const [lead] = await leadsByPhone(phone);
      assert.equal(lead.course_id ?? lead.course?.id ?? null, null);
    }
  });

  it('answers a honeypot hit like a success and stores nothing', async () => {
    const key = await issueKey();

    expectStatus(
      await submit(key, {
        first_name: 'Bot',
        phone_number: '+998905550999',
        website: 'http://spam.example',
      }),
      200,
    );
    assert.equal((await leadsByPhone('+998905550999')).length, 0);
  });

  it('limits one visitor to 10 requests in 10 minutes', async () => {
    const key = await issueKey();

    for (let i = 0; i < 10; i += 1) {
      expectStatus(await submit(key, { first_name: 'Ali', phone_number: '+998905554400' }), 200);
    }
    expectStatus(await submit(key, { first_name: 'Ali', phone_number: '+998905554400' }), 429);
  });

  it('stops the old key when a new one is issued, and every key when turned off', async () => {
    const old_key = await issueKey();
    const new_key = await issueKey();
    assert.notEqual(old_key, new_key);

    expectStatus(await app.api.get(`/public/lead-forms/${old_key}`), 404);
    expectStatus(await submit(old_key, { first_name: 'A', phone_number: '+998905556600' }), 404);
    expectStatus(await app.api.get(`/public/lead-forms/${new_key}`), 200);

    expectStatus(await app.api.delete('/lead-form', { token: owner.token }), 200);
    expectStatus(await app.api.get(`/public/lead-forms/${new_key}`), 404);
    expectStatus(await app.api.delete('/lead-form', { token: owner.token }), 404);
    assert.equal(expectStatus(await get('/lead-form'), 200).data, null);
  });

  it('closes the form of a suspended education', async () => {
    const key = await issueKey(other_owner.token);
    expectStatus(await app.api.get(`/public/lead-forms/${key}`), 200);

    const educations = expectStatus(
      await app.api.get('/educations?search=Markaz%20B', { token: super_token }),
      200,
    ).data;
    expectStatus(
      await app.api.patch(
        `/educations/${educations[0].id}`,
        { status: 'suspended' },
        { token: super_token },
      ),
      200,
    );

    expectStatus(await app.api.get(`/public/lead-forms/${key}`), 404);
  });

  it('serves the widget script and allows any website origin on /api/public', async () => {
    const script = await app.api.raw('/public/lead-form.js');
    assert.equal(script.status, 200);
    assert.match(script.headers.get('content-type') ?? '', /javascript/);
    assert.match(await script.text(), /edums:lead/);

    const preflight = await app.api.raw('/public/lead-forms/abc/leads', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://markaz-sayti.uz',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  });
});
