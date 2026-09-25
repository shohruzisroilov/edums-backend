import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentsModule } from '../students/students.module';
import { LeadsController } from './controllers/leads.controller';
import { LeadEntity } from './entities/lead.entity';
import { LeadsService } from './services/leads.service';

@Module({
  imports: [TypeOrmModule.forFeature([LeadEntity]), StudentsModule],
  controllers: [LeadsController],
  providers: [LeadsService],
})
export class LeadsModule {}
