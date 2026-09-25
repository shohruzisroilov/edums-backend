import { BadRequestException } from '@nestjs/common';
import { LeadSource } from '../../leads/entities/lead.entity';

/**
 * What a website form sends, read loosely: the same endpoint takes our widget's
 * JSON, a hand-written form and a Tilda webhook (form-encoded, `Name` and
 * `Phone`), so field names are matched case-insensitively against a few
 * aliases and unknown fields are ignored rather than rejected.
 */
export interface LeadSubmission {
  first_name: string;
  last_name: string | null;
  phone_number: string;
  course_id: string | null;
  source: LeadSource;
  note: string | null;
}

const NAME_FIELDS = ['first_name', 'name', 'ism', 'fio', 'full_name', 'fullname'];
const LAST_NAME_FIELDS = ['last_name', 'familiya', 'surname'];
const PHONE_FIELDS = ['phone_number', 'phone', 'tel', 'telefon'];
const NOTE_FIELDS = ['note', 'comment', 'message', 'izoh', 'savol'];
const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign'];

/** Bots fill every field they find; people never see this one. */
export const HONEYPOT_FIELD = 'website';

const NAME_MAX = 100;
const NOTE_MAX = 2000;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Fields = Map<string, string>;

/** String fields only, keyed in lower case, trimmed, empty ones dropped. */
function readFields(body: unknown): Fields {
  const fields: Fields = new Map();

  if (body && typeof body === 'object') {
    for (const [name, value] of Object.entries(body)) {
      if (typeof value === 'string' && value.trim() !== '') {
        fields.set(name.toLowerCase(), value.trim());
      }
    }
  }

  return fields;
}

function pick(fields: Fields, names: string[]): string | null {
  for (const name of names) {
    const value = fields.get(name);
    if (value) return value;
  }

  return null;
}

/** Tilda checks a new webhook with a lone `test=test` and wants a 200 back. */
export function isTestRequest(body: unknown): boolean {
  return readFields(body).get('test') === 'test';
}

export function isSpam(body: unknown): boolean {
  return readFields(body).has(HONEYPOT_FIELD);
}

/**
 * `+998 (90) 123-45-67`, `998901234567` and `90 123 45 67` all become
 * `+998901234567`; anything else is not an Uzbek number.
 */
export function normalizePhone(value: string | null): string | null {
  if (!value) return null;

  const digits = value.replace(/\D/g, '');

  if (digits.length === 9) return `+998${digits}`;
  if (digits.length === 12 && digits.startsWith('998')) return `+${digits}`;

  return null;
}

export function parseSubmission(body: unknown): LeadSubmission {
  const fields = readFields(body);

  const name = pick(fields, NAME_FIELDS);
  if (!name) {
    throw new BadRequestException('Ism kiritilmagan');
  }

  const phone_number = normalizePhone(pick(fields, PHONE_FIELDS));
  if (!phone_number) {
    throw new BadRequestException('Telefon raqami notogri — +998XXXXXXXXX');
  }

  // Forms usually ask for one "name" field; a surname in it is split off.
  let first_name = name;
  let last_name = pick(fields, LAST_NAME_FIELDS);
  if (!last_name) {
    const [first, ...rest] = name.split(/\s+/);
    first_name = first;
    last_name = rest.length ? rest.join(' ') : null;
  }

  const course_id = pick(fields, ['course_id']);
  const source = pick(fields, ['source']);

  const email = pick(fields, ['email']);
  const utm = UTM_FIELDS.map((field) => [field, fields.get(field)] as const)
    .filter(([, value]) => value)
    .map(([field, value]) => `${field.slice(4)}=${value}`);

  const note = [
    pick(fields, NOTE_FIELDS),
    email && `Email: ${email}`,
    utm.length ? `UTM: ${utm.join(', ')}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    first_name: first_name.slice(0, NAME_MAX),
    last_name: last_name ? last_name.slice(0, NAME_MAX) : null,
    phone_number,
    course_id: course_id && UUID_REGEX.test(course_id) ? course_id : null,
    source: Object.values(LeadSource).includes(source as LeadSource)
      ? (source as LeadSource)
      : LeadSource.WEBSITE,
    note: note ? note.slice(0, NOTE_MAX) : null,
  };
}
