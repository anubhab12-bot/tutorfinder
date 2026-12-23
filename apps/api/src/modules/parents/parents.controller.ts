import {
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TutorProfileStatus, UserRole } from '@tutorfinder/contracts';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Model } from 'mongoose';
import { ChildRequirementDto } from '../auth/auth.dto';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../auth/auth.guards';
import {
  computeRankingScore,
  haversineDistanceKm,
} from '../discovery/ranking.util';
import { TutorProfileDocument, TutorProfileEntity } from '../tutors/tutor.schema';
import { ParentProfileDocument, ParentProfileEntity } from './parent.schema';

class UpdateParentProfileDto {
  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  pincode?: string;

  @IsOptional()
  @IsString()
  locality?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  defaultLat?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  defaultLng?: number;

  @IsOptional()
  @IsBoolean()
  locationConsentGranted?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChildRequirementDto)
  children?: ChildRequirementDto[];
}

@ApiTags('Parents')
@Controller('parents')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.PARENT)
@ApiBearerAuth()
export class ParentsController {
  constructor(
    @InjectModel(ParentProfileEntity.name)
    private readonly parentModel: Model<ParentProfileDocument>,
    @InjectModel(TutorProfileEntity.name)
    private readonly tutorModel: Model<TutorProfileDocument>,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated parent profile and children requirements' })
  getMe(@Req() req: AuthenticatedRequest) {
    return this.parentModel.findOne({ userId: req.user!.sub });
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update parent locality, location consent, or children details' })
  updateMe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateParentProfileDto,
  ) {
    return this.parentModel.findOneAndUpdate(
      { userId: req.user!.sub },
      { $set: dto },
      { new: true, upsert: true },
    );
  }

  @Get('suggested-tutors')
  @ApiOperation({
    summary: 'Automatically suggest approved tutors matching registered children requirements',
  })
  async suggestedTutors(@Req() req: AuthenticatedRequest) {
    const profile = await this.parentModel.findOne({ userId: req.user!.sub });
    const subjects = Array.from(
      new Set((profile?.children ?? []).flatMap((c) => c.subjects)),
    );
    const classes = Array.from(
      new Set((profile?.children ?? []).map((c) => c.classLevel)),
    );

    const filter: Record<string, unknown> = {
      status: TutorProfileStatus.APPROVED,
      isPublished: true,
      isAcceptingStudents: true,
    };
    if (subjects.length > 0) filter.subjects = { $in: subjects };
    if (classes.length > 0) filter.classes = { $in: classes };

    const docs = await this.tutorModel.find(filter).limit(20).lean();
    const lat = profile?.defaultLat ?? 22.5726;
    const lng = profile?.defaultLng ?? 88.3639;

    return docs
      .map((doc) => {
        const [tLng, tLat] = doc.publicApproxLocation.coordinates;
        const distanceKm = haversineDistanceKm(lat, lng, tLat, tLng);
        return {
          id: String(doc._id),
          displayName: doc.displayName,
          subjects: doc.subjects,
          classes: doc.classes,
          boards: doc.boards,
          arrangements: doc.arrangements,
          areaLabel: doc.areaLabel,
          distanceKm,
          startingFee: doc.fees?.[0]?.amount ?? null,
          rankingScore: computeRankingScore({
            subjectClassMatch: 1,
            distanceKm,
            maxRadiusKm: 10,
            yearsExperience: doc.yearsExperience,
          }),
        };
      })
      .sort((a, b) => b.rankingScore - a.rankingScore);
  }
}
