/* eslint-disable @typescript-eslint/no-explicit-any */
import * as assert from 'node:assert/strict';
import { TestApi, TestResponse } from './test-api';

export const SUPER_ADMIN = {
  phone_number: process.env.SUPERADMIN_PHONE_NUMBER || '+998901234567',
  password: process.env.SUPERADMIN_PASSWORD || 'SuperAdmin@123',
};

export const PASSWORD = 'Str0ngP@ssw0rd';

let phone_counter = 0;

/** A phone no other fixture in this file has used. Each file has its own database. */
export function uniquePhone(): string {
  phone_counter += 1;

  return `+99891${String(1_000_000 + phone_counter).slice(-7)}`;
}

/** Asserts the status, showing the body when it is wrong, and returns the body. */
export function expectStatus<T = any>(response: TestResponse<T>, status: number): T {
  assert.equal(response.status, status, JSON.stringify(response.body));

  return response.body;
}

export interface Actor {
  id: string;
  phone_number: string;
  token: string;
}

export async function loginSuperAdmin(api: TestApi): Promise<string> {
  return expectStatus(await api.post('/super_admin/login', SUPER_ADMIN), 200).token;
}

export async function login(api: TestApi, phone_number: string, password = PASSWORD) {
  return expectStatus(await api.post('/auth/login', { phone_number, password }), 200);
}

/** An education made by the super admin, with its first owner signed in. */
export async function createEducation(
  api: TestApi,
  super_token: string,
  name = 'Test markaz',
): Promise<{ education_id: string; owner: Actor }> {
  const education = expectStatus(
    await api.post('/educations', { name, phone_number: uniquePhone() }, { token: super_token }),
    201,
  ).data;

  const phone_number = uniquePhone();
  const owner = expectStatus(
    await api.post(
      `/educations/${education.id}/owners`,
      { first_name: 'Owner', last_name: name, phone_number, password: PASSWORD },
      { token: super_token },
    ),
    201,
  ).data;

  const { token } = await login(api, phone_number);

  return { education_id: education.id, owner: { id: owner.id, phone_number, token } };
}

export async function createRole(
  api: TestApi,
  token: string,
  name: string,
  permissions: string[],
): Promise<{ id: string }> {
  return expectStatus(await api.post('/roles', { name, permissions }, { token }), 201).data;
}

/** A user of the actor's education, signed in. */
export async function createUser(api: TestApi, token: string, role_ids: string[]): Promise<Actor> {
  const phone_number = uniquePhone();
  const user = expectStatus(
    await api.post(
      '/users',
      { first_name: 'Test', last_name: 'User', phone_number, password: PASSWORD, role_ids },
      { token },
    ),
    201,
  ).data;

  return { id: user.id, phone_number, token: (await login(api, phone_number)).token };
}
