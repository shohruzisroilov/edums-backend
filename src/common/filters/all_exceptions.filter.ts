import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

/**
 * PostgreSQL errors that mean "the request was wrong", not "the server broke".
 * Services check what they can up front; these cover the rest — a value the
 * validation let through, or two requests racing past a check — so the client
 * gets a 4xx it can show instead of a 500.
 */
const DB_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  // not_null_violation
  '23502': { status: HttpStatus.BAD_REQUEST, message: 'Majburiy maydon bosh qoldirilgan' },
  // foreign_key_violation
  '23503': {
    status: HttpStatus.CONFLICT,
    message: 'Bu yozuvga boshqa malumotlar boglangan — amalni bajarib bolmaydi',
  },
  // unique_violation
  '23505': { status: HttpStatus.CONFLICT, message: 'Bunday yozuv allaqachon mavjud' },
  // check_violation
  '23514': { status: HttpStatus.BAD_REQUEST, message: 'Qiymat ruxsat etilgan oraliqda emas' },
  // invalid_text_representation, invalid_datetime_format, datetime_field_overflow,
  // numeric_value_out_of_range, string_data_right_truncation
  '22P02': { status: HttpStatus.BAD_REQUEST, message: 'Qiymat formati notogri' },
  '22007': { status: HttpStatus.BAD_REQUEST, message: 'Sana formati notogri' },
  '22008': { status: HttpStatus.BAD_REQUEST, message: 'Sana notogri' },
  '22003': { status: HttpStatus.BAD_REQUEST, message: 'Son juda katta' },
  '22001': { status: HttpStatus.BAD_REQUEST, message: 'Matn juda uzun' },
};

/**
 * Turns every thrown error into the same JSON envelope the successful
 * responses use, so clients never have to branch on two shapes.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const db_error =
      exception instanceof QueryFailedError
        ? DB_ERRORS[(exception as QueryFailedError & { code?: string }).code ?? '']
        : undefined;

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : (db_error?.status ?? HttpStatus.INTERNAL_SERVER_ERROR);

    let message: string | string[] = db_error?.message ?? 'Internal server error';

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      message =
        typeof body === 'string'
          ? body
          : (((body as Record<string, unknown>).message as string | string[]) ?? exception.message);
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else if (db_error) {
      // Still worth seeing: each of these is a check a service could make.
      this.logger.warn(
        `${request.method} ${request.url} -> ${status}: ${(exception as Error).message}`,
      );
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
