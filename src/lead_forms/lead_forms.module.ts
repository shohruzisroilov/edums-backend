import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseEntity } from '../courses/entities/course.entity';
import { LeadEntity } from '../leads/entities/lead.entity';
import { LeadFormController } from './controllers/lead_form.controller';
import { PublicLeadFormController } from './controllers/public_lead_form.controller';
import { LeadFormEntity } from './entities/lead_form.entity';
import { LeadFormsService } from './services/lead_forms.service';

@Module({
  imports: [TypeOrmModule.forFeature([LeadFormEntity, LeadEntity, CourseEntity])],
  controllers: [LeadFormController, PublicLeadFormController],
  providers: [LeadFormsService],
})
export class LeadFormsModule {}
