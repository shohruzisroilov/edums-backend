import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { In, Repository } from 'typeorm';
import { businessDate } from '../../common/utils/dates';
import { CourseEntity } from '../../courses/entities/course.entity';
import { EducationStatus } from '../../educations/entities/education.entity';
import { LeadEntity, LeadStatus } from '../../leads/entities/lead.entity';
import { PublicLeadFormDto } from '../dtos/lead_form.dto';
import { LeadFormEntity } from '../entities/lead_form.entity';
import { SlidingWindowLimiter } from '../utils/rate_limiter';
import { isSpam, isTestRequest, parseSubmission } from '../utils/submission';

const KEY_REGEX = /^[A-Za-z0-9_-]{22}$/;

const OPEN_STATUSES = [LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.TRIAL];
const NOTE_MAX = 2000;

export type SubmitOutcome = 'created' | 'merged' | 'ignored';

@Injectable()
export class LeadFormsService {
  // Both counted per key, so issuing a new key starts afresh.
  /** One visitor: a typo and a resend fit, a script does not. Loose, since mobile carriers share IPs. */
  private readonly per_visitor = new SlidingWindowLimiter(10, 10 * 60 * 1000);
  /** The whole form, whoever sends — a ceiling for a flood from many addresses. */
  private readonly per_form = new SlidingWindowLimiter(200, 60 * 60 * 1000);

  constructor(
    @InjectRepository(LeadFormEntity)
    private readonly form_repository: Repository<LeadFormEntity>,
    @InjectRepository(LeadEntity)
    private readonly lead_repository: Repository<LeadEntity>,
    @InjectRepository(CourseEntity)
    private readonly course_repository: Repository<CourseEntity>,
  ) {}

  async get(education_id: string): Promise<LeadFormEntity | null> {
    return this.form_repository.findOne({ where: { education_id } });
  }

  /** Turns the form on, or swaps the key of one that is on — the old key stops working at once. */
  async issueKey(education_id: string): Promise<{ form: LeadFormEntity; created: boolean }> {
    const existing = await this.get(education_id);

    if (existing) {
      await this.form_repository.update(existing.id, { key: generateKey() });
      return {
        form: await this.form_repository.findOneByOrFail({ id: existing.id }),
        created: false,
      };
    }

    const form = await this.form_repository.save(
      this.form_repository.create({ education_id, key: generateKey() }),
    );

    return { form, created: true };
  }

  async disable(education_id: string): Promise<void> {
    const result = await this.form_repository.delete({ education_id });

    if (!result.affected) {
      throw new NotFoundException('Sayt formasi yoqilmagan');
    }
  }

  /** What the widget draws: the education's name and its open courses. */
  async findPublic(key: string): Promise<PublicLeadFormDto> {
    const form = await this.findActiveForm(key);
    const courses = await this.course_repository.find({
      select: { id: true, name: true },
      where: { education_id: form.education_id, is_active: true },
      order: { name: 'ASC' },
    });

    return {
      education_name: form.education.name,
      courses: courses.map(({ id, name }) => ({ id, name })),
    };
  }

  /**
   * Adds the lead, or — when the same phone already has an open lead — notes
   * the new request on it instead: people press "send" twice, and Tilda
   * retries a webhook it thinks has failed.
   *
   * Test pings and honeypot hits answer like a success and store nothing;
   * a bot told it was caught just tries harder.
   */
  async submit(key: string, body: unknown, ip: string, now = new Date()): Promise<SubmitOutcome> {
    const form = await this.findActiveForm(key);

    if (isTestRequest(body)) return 'ignored';

    const visitor_ok = this.per_visitor.take(`${form.key}:${ip}`, now.getTime());
    if (!visitor_ok || !this.per_form.take(form.key, now.getTime())) {
      throw new HttpException(
        'Juda kop sorov — birozdan keyin qayta urinib koring',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (isSpam(body)) return 'ignored';

    const submission = parseSubmission(body);
    const course_id = await this.activeCourseId(form.education_id, submission.course_id);

    const open_lead = await this.lead_repository.findOne({
      where: {
        education_id: form.education_id,
        phone_number: submission.phone_number,
        status: In(OPEN_STATUSES),
      },
      order: { created_at: 'DESC' },
    });

    if (open_lead) {
      const details = submission.note?.replace(/\n/g, '; ');
      const line = `${businessDate(now)}: saytdan qayta ariza${details ? ` — ${details}` : ''}`;
      const note = open_lead.note ? `${open_lead.note}\n${line}` : line;

      await this.lead_repository.update(open_lead.id, {
        // A note that is full stays as it is; the lead is already on the list.
        note: note.length <= NOTE_MAX ? note : open_lead.note,
        course_id: open_lead.course_id ?? course_id,
      });

      return 'merged';
    }

    await this.lead_repository.insert({
      education_id: form.education_id,
      first_name: submission.first_name,
      last_name: submission.last_name,
      phone_number: submission.phone_number,
      source: submission.source,
      status: LeadStatus.NEW,
      course_id,
      note: submission.note,
    });

    return 'created';
  }

  /** Suspended and deleted educations do not take leads either — to the caller that looks the same as a wrong key. */
  private async findActiveForm(key: string): Promise<LeadFormEntity> {
    const form = KEY_REGEX.test(key)
      ? await this.form_repository.findOne({ where: { key }, relations: { education: true } })
      : null;

    if (!form?.education || form.education.status !== EducationStatus.ACTIVE) {
      throw new NotFoundException('Forma topilmadi — kalit notogri yoki ochirilgan');
    }

    return form;
  }

  /** A course the form no longer offers is dropped, not refused: the lead matters more. */
  private async activeCourseId(
    education_id: string,
    course_id: string | null,
  ): Promise<string | null> {
    if (!course_id) return null;

    const exists = await this.course_repository.exists({
      where: { id: course_id, education_id, is_active: true },
    });

    return exists ? course_id : null;
  }
}

function generateKey(): string {
  return randomBytes(16).toString('base64url');
}
