import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { timezoneStorage } from '../utils/dates';

@Injectable()
export class TimezoneInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const timezone = request.access?.education_timezone ?? 'Asia/Tashkent';

    return new Observable((subscriber) => {
      timezoneStorage.run(timezone, () => {
        next.handle().subscribe(subscriber);
      });
    });
  }
}
