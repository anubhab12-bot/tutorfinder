import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminController } from './admin/admin.controller';
import { CommunityController } from './community/community.controller';
import { CommunityGateway } from './community/community.gateway';
import {
  CommunityEntity,
  CommunityMessageEntity,
  CommunityMessageSchema,
  CommunityPostEntity,
  CommunityPostSchema,
  CommunitySchema,
} from './community/community.schema';
import { EnquiriesController } from './enquiries/enquiries.controller';
import {
  AuditLogEntity,
  AuditLogSchema,
  EnquiryEntity,
  EnquiryMessageEntity,
  EnquiryMessageSchema,
  EnquirySchema,
  OutboxEventEntity,
  OutboxEventSchema,
} from './enquiries/enquiry.schema';
import { ParentProfileEntity, ParentProfileSchema } from './parents/parent.schema';
import { ParentsController } from './parents/parents.controller';
import { TutorProfileEntity, TutorProfileSchema } from './tutors/tutor.schema';
import { TutorsController } from './tutors/tutors.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TutorProfileEntity.name, schema: TutorProfileSchema },
      { name: ParentProfileEntity.name, schema: ParentProfileSchema },
      { name: EnquiryEntity.name, schema: EnquirySchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: OutboxEventEntity.name, schema: OutboxEventSchema },
      { name: CommunityEntity.name, schema: CommunitySchema },
      { name: CommunityPostEntity.name, schema: CommunityPostSchema },
      { name: CommunityMessageEntity.name, schema: CommunityMessageSchema },
      { name: EnquiryMessageEntity.name, schema: EnquiryMessageSchema },
    ]),
  ],
  controllers: [
    TutorsController,
    ParentsController,
    EnquiriesController,
    AdminController,
    CommunityController,
  ],
  providers: [CommunityGateway],
})
export class MarketplaceModule {}
