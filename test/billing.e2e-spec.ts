import * as assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Actor, createEducation, expectStatus, loginSuperAdmin } from './utils/fixtures';
import { TestApp, createTestApp } from './utils/test-app';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('Monthly and yearly tariffs', () => {
  let app: TestApp;
  let super_token: string;
  let owner: Actor;
  let yearly_id: string;
  let monthly_only_id: string;

  before(async () => {
    app = await createTestApp();
    super_token = await loginSuperAdmin(app.api);
    ({ owner } = await createEducation(app.api, super_token, 'Markaz A'));
  });

  after(async () => {
    await app?.close();
  });

  it('prices a year as twelve months less the discount', async () => {
    const yearly = expectStatus(
      await app.api.post(
        '/tariffs',
        { name: 'Yillik sinov', price: 200000, duration_days: 30, yearly_discount_percent: 20 },
        { token: super_token },
      ),
      201,
    ).data;
    assert.equal(yearly.yearly_discount_percent, 20);
    assert.equal(yearly.yearly_price, 1920000);
    yearly_id = yearly.id;

    const monthly_only = expectStatus(
      await app.api.post(
        '/tariffs',
        { name: 'Faqat oylik', price: 150000, duration_days: 30 },
        { token: super_token },
      ),
      201,
    ).data;
    assert.equal(monthly_only.yearly_discount_percent, null);
    assert.equal(monthly_only.yearly_price, null);
    monthly_only_id = monthly_only.id;

    // The seeded tariffs are sold by the year at 15% off.
    const listed = expectStatus(await app.api.get('/tariffs/public'), 200).data;
    const standart = listed.find((tariff: { name: string }) => tariff.name === 'Standart');
    assert.equal(standart.yearly_discount_percent, 15);
    assert.equal(standart.yearly_price, 3978000);

    expectStatus(
      await app.api.patch(
        `/tariffs/${yearly_id}`,
        { yearly_discount_percent: 95 },
        { token: super_token },
      ),
      400,
    );
  });

  it('asks for a year: the yearly price for 365 days', async () => {
    const request = expectStatus(
      await app.api.post(
        '/billing/requests',
        { tariff_id: yearly_id, period: 'year' },
        { token: owner.token },
      ),
      201,
    ).data;

    assert.equal(request.period, 'year');
    assert.equal(request.price, 1920000);
    assert.equal(request.duration_days, 365);
  });

  it('refuses a year of a tariff sold only by the month, and defaults to a month', async () => {
    expectStatus(
      await app.api.post(
        '/billing/requests',
        { tariff_id: monthly_only_id, period: 'year' },
        { token: owner.token },
      ),
      400,
    );

    const monthly = expectStatus(
      await app.api.post('/billing/requests', { tariff_id: yearly_id }, { token: owner.token }),
      201,
    ).data;
    assert.equal(monthly.period, 'month');
    assert.equal(monthly.price, 200000);
    assert.equal(monthly.duration_days, 30);
  });

  it('opens a year of access when a yearly request is approved', async () => {
    const yearly = expectStatus(
      await app.api.post(
        '/billing/requests',
        { tariff_id: yearly_id, period: 'year' },
        { token: owner.token },
      ),
      201,
    ).data;

    const before_approval = expectStatus(await app.api.get('/billing', { token: owner.token }), 200)
      .data.subscription;

    expectStatus(
      await app.api.patch(`/payment-requests/${yearly.id}/approve`, {}, { token: super_token }),
      200,
    );

    const after_approval = expectStatus(
      await app.api.get('/billing', { token: owner.token }),
      200,
    ).data;
    const added_days = Math.round(
      (new Date(after_approval.subscription.ends_at).getTime() -
        new Date(before_approval.ends_at).getTime()) /
        DAY_MS,
    );
    assert.equal(added_days, 365);
    assert.equal(after_approval.history[0].price, 1920000);
  });

  it('stops selling by the year once the discount is removed', async () => {
    const updated = expectStatus(
      await app.api.patch(
        `/tariffs/${yearly_id}`,
        { yearly_discount_percent: null },
        { token: super_token },
      ),
      200,
    ).data;
    assert.equal(updated.yearly_price, null);

    expectStatus(
      await app.api.post(
        '/billing/requests',
        { tariff_id: yearly_id, period: 'year' },
        { token: owner.token },
      ),
      400,
    );
  });
});
