import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoginAttemptEntity } from './entities/login_attempt.entity';
import { LoginAttemptsService } from './services/login_attempts.service';

/** No controller: used by the two login endpoints (auth, super_admin). */
@Module({
  imports: [TypeOrmModule.forFeature([LoginAttemptEntity])],
  providers: [LoginAttemptsService],
  exports: [LoginAttemptsService],
})
export class LoginAttemptsModule {}
