import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TutorProfileStatus, UserRole } from '@tutorfinder/contracts';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { Model } from 'mongoose';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../auth/auth.guards';
import { AuditLogDocument, AuditLogEntity } from '../enquiries/enquiry.schema';
import { TutorProfileDocument, TutorProfileEntity } from '../tutors/tutor.schema';

class VerifyTutorDto {
  @IsEnum([
    TutorProfileStatus.APPROVED,
    TutorProfileStatus.REJECTED,
    TutorProfileStatus.CHANGES_REQUESTED,
    TutorProfileStatus.SUSPENDED,
  ])
  decision!: TutorProfileStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  remarks?: string;
}

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
@ApiBearerAuth()
export class AdminController {
  constructor(
    @InjectModel(TutorProfileEntity.name)
    private readonly tutorModel: Model<TutorProfileDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
  ) {}

  @Get('tutors/pending')
  @ApiOperation({ summary: 'List tutors pending verification review' })
  pendingTutors() {
    return this.tutorModel
      .find({ status: TutorProfileStatus.PENDING_VERIFICATION })
      .sort({ updatedAt: 1 })
      .limit(100);
  }

  @Patch('tutors/:id/verify')
  @ApiOperation({ summary: 'Approve, reject, request changes, or suspend a tutor with audit record' })
  async verifyTutor(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: VerifyTutorDto,
  ) {
    const tutor = await this.tutorModel.findById(id);
    if (!tutor) {
      throw new NotFoundException('Tutor profile not found.');
    }

    tutor.status = dto.decision;
    tutor.reviewRemarks = dto.remarks?.trim() ?? '';
    tutor.isPublished = dto.decision === TutorProfileStatus.APPROVED;
    await tutor.save();

    await this.auditModel.create({
      actorUserId: req.user!.sub,
      action: `TUTOR_STATUS_${dto.decision}`,
      targetType: 'tutor_profile',
      targetId: String(tutor._id),
      remarks: tutor.reviewRemarks,
    });

    return {
      id: String(tutor._id),
      status: tutor.status,
      isPublished: tutor.isPublished,
      reviewRemarks: tutor.reviewRemarks,
    };
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'View recent append-only administrative audit records' })
  auditLogs() {
    return this.auditModel.find().sort({ createdAt: -1 }).limit(100);
  }
}
