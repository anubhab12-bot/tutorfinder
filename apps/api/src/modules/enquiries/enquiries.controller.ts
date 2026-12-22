import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  EnquiryStatus,
  TeachingArrangement,
  TutorProfileStatus,
  UserRole,
} from '@tutorfinder/contracts';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../auth/auth.guards';
import { TutorProfileDocument, TutorProfileEntity } from '../tutors/tutor.schema';
import {
  EnquiryDocument,
  EnquiryEntity,
  OutboxEventDocument,
  OutboxEventEntity,
} from './enquiry.schema';

class CreateEnquiryDto {
  @IsString()
  tutorId!: string;

  @IsString()
  subject!: string;

  @IsString()
  classLevel!: string;

  @IsEnum(TeachingArrangement)
  arrangement!: TeachingArrangement;

  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  message!: string;
}

class UpdateEnquiryStatusDto {
  @IsEnum([
    EnquiryStatus.VIEWED,
    EnquiryStatus.ACCEPTED,
    EnquiryStatus.DECLINED,
    EnquiryStatus.CANCELLED,
  ])
  status!: EnquiryStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  tutorResponse?: string;
}

@ApiTags('Enquiries')
@Controller('enquiries')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class EnquiriesController {
  constructor(
    @InjectModel(EnquiryEntity.name)
    private readonly enquiryModel: Model<EnquiryDocument>,
    @InjectModel(OutboxEventEntity.name)
    private readonly outboxModel: Model<OutboxEventDocument>,
    @InjectModel(TutorProfileEntity.name)
    private readonly tutorModel: Model<TutorProfileDocument>,
  ) {}

  @Post()
  @Roles(UserRole.PARENT)
  @ApiOperation({
    summary: 'Create parent enquiry (succeeds independently of notification outages)',
  })
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateEnquiryDto) {
    const tutor = await this.tutorModel.findOne({
      _id: dto.tutorId,
      status: TutorProfileStatus.APPROVED,
      isPublished: true,
    });
    if (!tutor) {
      throw new NotFoundException('Approved tutor not found.');
    }

    const matchingFee = tutor.fees.find(
      (f) =>
        f.isActive &&
        f.subject === dto.subject &&
        f.arrangement === dto.arrangement,
    );

    const enquiry = await this.enquiryModel.create({
      parentUserId: req.user!.sub,
      tutorId: String(tutor._id),
      tutorUserId: tutor.userId,
      subject: dto.subject,
      classLevel: dto.classLevel,
      arrangement: dto.arrangement,
      message: dto.message.trim(),
      quotedFeeAmount: matchingFee?.amount ?? null,
      quotedFeeUnit: matchingFee?.billingUnit ?? null,
      status: EnquiryStatus.PENDING,
    });

    // Write outbox record (non-blocking if RabbitMQ is temporarily offline)
    await this.outboxModel.create({
      eventId: randomUUID(),
      eventType: 'enquiry.created.v1',
      eventVersion: 1,
      aggregateId: String(enquiry._id),
      payload: {
        enquiryId: String(enquiry._id),
        tutorId: String(tutor._id),
        subject: dto.subject,
        arrangement: dto.arrangement,
      },
      status: 'PENDING',
    });

    return enquiry;
  }

  @Get('my')
  @ApiOperation({ summary: 'List enquiries owned by authenticated parent or tutor' })
  async myEnquiries(@Req() req: AuthenticatedRequest) {
    const role = req.user!.role as UserRole;
    const filter =
      role === UserRole.TUTOR
        ? { tutorUserId: req.user!.sub }
        : { parentUserId: req.user!.sub };
    return this.enquiryModel.find(filter).sort({ createdAt: -1 }).limit(100);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update enquiry status with server-side ownership checks' })
  async updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateEnquiryStatusDto,
  ) {
    const enquiry = await this.enquiryModel.findById(id);
    if (!enquiry) {
      throw new NotFoundException('Enquiry not found.');
    }

    const userId = req.user!.sub;
    const isParent = enquiry.parentUserId === userId;
    const isTutor = enquiry.tutorUserId === userId;

    if (!isParent && !isTutor) {
      throw new ForbiddenException('You do not own this enquiry.');
    }
    if (isParent && dto.status !== EnquiryStatus.CANCELLED) {
      throw new ForbiddenException('Parents can only cancel their own enquiries.');
    }

    enquiry.status = dto.status;
    if (isTutor && dto.tutorResponse !== undefined) {
      enquiry.tutorResponse = dto.tutorResponse.trim();
    }
    await enquiry.save();
    return enquiry;
  }
}
