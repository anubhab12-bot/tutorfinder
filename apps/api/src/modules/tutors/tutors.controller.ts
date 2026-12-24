import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  BatchGenderMode,
  BatchSize,
  EnquiryStatus,
  TeachingArrangement,
  TutorCommitment,
  TutorOccupation,
  TutorProfileStatus,
  UserRole,
} from '@tutorfinder/contracts';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { randomUUID } from 'crypto';
import { Request } from 'express';
import { Model } from 'mongoose';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../auth/auth.guards';
import { JwtPayload, verifyJwt } from '../auth/crypto.util';
import {
  computeRankingScore,
  fuzzCoordinate,
  haversineDistanceKm,
} from '../discovery/ranking.util';
import { buildDescriptiveTutorBio } from './bio-generator.util';
import { EnquiryDocument, EnquiryEntity } from '../enquiries/enquiry.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { UserDocument, UserEntity } from '../users/user.schema';
import { inferNextClassLevel, promoteSeatToNextClass } from './seat-promotion.util';
import { TutorProfileDocument, TutorProfileEntity } from './tutor.schema';

class UpsertBatchDto {
  @IsOptional()
  @IsString()
  batchId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  batchName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  classLevel?: string;

  @IsNumber()
  @Min(1)
  @Max(7)
  daysPerWeek!: number;

  @IsString()
  @MaxLength(120)
  scheduleDays!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'bookingStartDate must be YYYY-MM-DD',
  })
  bookingStartDate!: string;

  @IsOptional()
  @IsString()
  @Matches(/^(\d{4}-\d{2}-\d{2})?$/, {
    message: 'tuitionStartDate must be YYYY-MM-DD',
  })
  tuitionStartDate?: string;

  @IsNumber()
  @Min(0)
  @Max(200)
  carryoverCount!: number;

  @IsNumber()
  @Min(0)
  @Max(200)
  newSeatsToAdd!: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  carryoverAskDate?: string;
}

class CarryoverResponseDto {
  @IsEnum(['YES', 'NO'])
  decision!: 'YES' | 'NO';
}

class BookSeatDto {
  @IsNumber()
  @Min(1)
  @Max(400)
  seatNumber!: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  studentName?: string;
}

class AcceptingStudentsDto {
  @IsBoolean()
  isAcceptingStudents!: boolean;
}

class BatchAnnouncementDto {
  @IsString()
  @MinLength(3)
  @MaxLength(400)
  message!: string;
}

class UpsertTutorProfileDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  schooling?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  qualifications?: string[];

  @IsOptional()
  @IsEnum(TutorCommitment)
  commitment?: TutorCommitment;

  @IsOptional()
  @IsEnum(TutorOccupation)
  partTimeOccupation?: TutorOccupation;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  customJobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500000)
  profilePhotoUrl?: string;

  @IsOptional()
  @IsArray()
  @IsEnum(BatchSize, { each: true })
  batchSizes?: BatchSize[];

  @IsOptional()
  @IsEnum(BatchGenderMode)
  batchGenderMode?: BatchGenderMode;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableTimeSlots?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  yearsExperience?: number;

  @IsArray()
  @IsString({ each: true })
  subjects!: string[];

  @IsArray()
  @IsString({ each: true })
  classes!: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  boards?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @IsArray()
  @IsEnum(TeachingArrangement, { each: true })
  arrangements!: TeachingArrangement[];

  @IsString()
  @MaxLength(120)
  areaLabel!: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsNumber()
  @Min(1)
  @Max(30)
  serviceRadiusKm!: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableDays?: string[];

  @IsOptional()
  @IsBoolean()
  phoneOptIn?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpsertBatchDto)
  batches?: UpsertBatchDto[];
}

class AddFeeDto {
  @IsString()
  subject!: string;

  @IsString()
  classLevel!: string;

  @IsEnum(TeachingArrangement)
  arrangement!: TeachingArrangement;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsEnum(['HOURLY', 'MONTHLY', 'PER_SESSION'])
  billingUnit!: 'HOURLY' | 'MONTHLY' | 'PER_SESSION';
}

class ListingStatusDto {
  @IsEnum([TutorProfileStatus.APPROVED, TutorProfileStatus.PAUSED])
  status!: TutorProfileStatus.APPROVED | TutorProfileStatus.PAUSED;

  @IsBoolean()
  isPublished!: boolean;
}

class GenerateTutorBioDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  qualification?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  schooling?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  yearsExperience?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  subjects?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  classes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  boards?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  teachingMode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  keyPoints?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  tone?: 'professional' | 'warm' | 'concise';
}

@ApiTags('Tutors & Discovery')
@Controller('tutors')
export class TutorsController {
  constructor(
    @InjectModel(TutorProfileEntity.name)
    private readonly tutorModel: Model<TutorProfileDocument>,
    private readonly config: ConfigService,
    @Optional()
    private readonly notifications?: NotificationsService,
    @Optional()
    @InjectModel(EnquiryEntity.name)
    private readonly enquiryModel?: Model<EnquiryDocument>,
    @Optional()
    @InjectModel(UserEntity.name)
    private readonly userModel?: Model<UserDocument>,
  ) {}

  /** Parses an optional Bearer access token without rejecting unauthenticated callers. */
  private extractOptionalUser(req: Request): JwtPayload | null {
    const authHeader = req.headers?.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    if (!token) return null;
    const secret =
      this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-only-access-secret';
    const payload = verifyJwt(token, secret);
    return payload && payload.type === 'access' ? payload : null;
  }

  @Get('taxonomy')
  @ApiOperation({ summary: 'Return supported subjects, classes, and boards' })
  getTaxonomy() {
    return {
      subjects: [
        'Mathematics',
        'Physics',
        'Chemistry',
        'Biology',
        'General Science',
        'Environmental Science (EVS)',
        'Statistics',
        'Biotechnology',
        'Computer Science',
        'Informatics Practices',
        'Coding & Python',
        'Web Development',
        'Data Science & AI',
        'English',
        'Hindi',
        'Bengali',
        'Sanskrit',
        'French',
        'German',
        'Spanish',
        'Accountancy',
        'Business Studies',
        'Economics',
        'Commerce',
        'Finance & Taxation',
        'Entrepreneurship',
        'History',
        'Geography',
        'Political Science',
        'Civics',
        'Sociology',
        'Psychology',
        'Philosophy',
        'Legal Studies',
        'Home Science',
        'Dance (Classical & Contemporary)',
        'Singing & Vocal Music',
        'Instrumental Music (Guitar / Piano / Tabla)',
        'Drawing & Painting',
        'Art & Craft',
        'Drama & Theatre',
        'Spoken English & Public Speaking',
        'Chess',
        'Yoga & Fitness',
        'Competitive Exam Prep (JEE / NEET / Olympiad)',
      ],
      classes: [
        'Class 1-5',
        'Class 6-8',
        'Class 9',
        'Class 10',
        'Class 11',
        'Class 12',
      ],
      boards: ['CBSE', 'ICSE', 'State Board', 'IB'],
    };
  }

  @Get('nearby')
  @ApiOperation({
    summary:
      'Discover approved, published tutors using GeoJSON 2dsphere + ranking (privacy-safe)',
  })
  async findNearby(
    @Req() req: Request,
    @Query('lat') latStr?: string,
    @Query('lng') lngStr?: string,
    @Query('radiusKm') radiusStr?: string,
    @Query('minDistanceKm') minDistStr?: string,
    @Query('maxDistanceKm') maxDistStr?: string,
    @Query('subject') subject?: string,
    @Query('classLevel') classLevel?: string,
    @Query('board') board?: string,
    @Query('arrangement') arrangement?: TeachingArrangement,
    @Query('batchSize') batchSize?: string,
    @Query('minPrice') minPriceStr?: string,
    @Query('budgetMax') budgetStr?: string,
  ) {
    const lat = latStr ? Number(latStr) : 22.5726;
    const lng = lngStr ? Number(lngStr) : 88.3639;
    const radiusKm = Math.min(Math.max(Number(radiusStr ?? maxDistStr ?? 10) || 10, 1), 30);
    const minDistanceKm = minDistStr ? Number(minDistStr) : 0;
    const maxDistanceKm = maxDistStr ? Number(maxDistStr) : radiusKm;
    const minPrice = minPriceStr ? Number(minPriceStr) : null;
    const budgetMax = budgetStr ? Number(budgetStr) : null;

    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new BadRequestException('Invalid latitude or longitude coordinates.');
    }

    const caller = this.extractOptionalUser(req);
    const filter: Record<string, unknown> = {
      status: TutorProfileStatus.APPROVED,
      isPublished: true,
      isAcceptingStudents: true,
      publicApproxLocation: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: radiusKm * 1000,
        },
      },
    };

    if (subject) filter.subjects = subject;
    if (classLevel) filter.classes = classLevel;
    if (board) filter.boards = board;
    if (arrangement) filter.arrangements = arrangement;
    if (batchSize) filter.batchSizes = batchSize;

    const docs = await this.tutorModel.find(filter).limit(50).lean();

    const results = docs
      .map((doc) => {
        const [tLng, tLat] = doc.publicApproxLocation.coordinates;
        const distanceKm = haversineDistanceKm(lat, lng, tLat, tLng);
        const matchingFee = doc.fees?.find(
          (f) =>
            f.isActive &&
            (!subject || f.subject === subject) &&
            (!arrangement || f.arrangement === arrangement),
        );
        const startingFee = matchingFee?.amount ?? doc.fees?.[0]?.amount ?? null;
        const score = computeRankingScore({
          subjectClassMatch: subject && classLevel ? 1 : 0.8,
          distanceKm,
          maxRadiusKm: radiusKm,
          yearsExperience: doc.yearsExperience,
          feeAmount: startingFee,
          budgetMax,
          availabilityMatch: null,
        });

        const hidePersonal =
          caller?.role === UserRole.TUTOR && doc.userId !== caller.sub;

        return {
          id: String(doc._id),
          displayName: doc.displayName,
          profilePhotoUrl: hidePersonal ? '' : (doc.profilePhotoUrl ?? ''),
          bio: hidePersonal ? '' : doc.bio,
          schooling: hidePersonal ? '' : (doc.schooling ?? ''),
          qualifications: hidePersonal ? [] : doc.qualifications,
          yearsExperience: doc.yearsExperience,
          commitment: hidePersonal ? undefined : doc.commitment,
          partTimeOccupation: hidePersonal ? null : (doc.partTimeOccupation ?? null),
          customJobTitle: hidePersonal ? '' : (doc.customJobTitle ?? ''),
          subjects: doc.subjects,
          classes: doc.classes,
          boards: doc.boards,
          languages: doc.languages,
          arrangements: doc.arrangements,
          batchSizes: doc.batchSizes ?? [],
          batchGenderMode: doc.batchGenderMode,
          availableTimeSlots: hidePersonal ? [] : (doc.availableTimeSlots ?? []),
          availableDays: hidePersonal ? [] : (doc.availableDays ?? []),
          batches: hidePersonal ? [] : this.mapPublicBatches(doc.batches),
          areaLabel: hidePersonal ? 'Nearby area' : doc.areaLabel,
          approxCoordinates: { lat: tLat, lng: tLng },
          distanceKm,
          serviceRadiusKm: doc.serviceRadiusKm,
          startingFee,
          billingUnit: matchingFee?.billingUnit ?? doc.fees?.[0]?.billingUnit ?? 'MONTHLY',
          ratingAverage: doc.ratingCount >= 3 ? doc.ratingAverage : null,
          ratingCount: doc.ratingCount,
          verified: doc.status === TutorProfileStatus.APPROVED,
          rankingScore: score,
          isPeerRedacted: hidePersonal,
        };
      })
      .filter((item) => {
        if (item.distanceKm < minDistanceKm || item.distanceKm > maxDistanceKm) return false;
        if (minPrice != null && (item.startingFee == null || item.startingFee < minPrice)) return false;
        if (budgetMax != null && (item.startingFee == null || item.startingFee > budgetMax)) return false;
        return true;
      });

    results.sort((a, b) => b.rankingScore - a.rankingScore || a.distanceKm - b.distanceKm);
    return { items: results, total: results.length, radiusKm };
  }

  @Post('generate-bio')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate a short tutor bio from onboarding points' })
  async generateBio(@Body() dto: GenerateTutorBioDto) {
    const subjects = dto.subjects?.length ? dto.subjects.join(', ') : 'core academic subjects';
    const classes = dto.classes?.length ? dto.classes.join(', ') : 'school students';
    const boards = dto.boards?.length ? dto.boards.join(', ') : 'CBSE & ICSE';
    const exp = Number(dto.yearsExperience) || 0;
    const expText = exp > 0 ? `${exp}+ years of teaching experience` : 'a strong academic foundation';
    const qualText = dto.qualification ? `${dto.qualification}${dto.schooling ? ` (${dto.schooling})` : ''}` : dto.schooling || 'qualified educator';
    const modeText =
      dto.teachingMode === 'HOME_VISIT'
        ? 'one-on-one home visits'
        : dto.teachingMode === 'TUTOR_LOCATION'
          ? 'structured sessions at my teaching location'
          : 'both home visits and sessions at my teaching location';
    const highlights = dto.keyPoints?.trim();
    const tone = dto.tone ?? 'professional';

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        const prompt = `Write a concise, ${tone} tutor profile bio in clean HTML (<p>, <strong>, <ul><li> only, no links/phones/emails, max 90 words) for ${dto.displayName || 'a home tutor'}:
- Qualification: ${qualText}
- Experience: ${expText}
- Subjects: ${subjects}
- Classes: ${classes}
- Boards: ${boards}
- Teaching mode: ${modeText}
${highlights ? `- Key highlights: ${highlights}` : ''}`;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
            }),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const rawHtml = data.candidates?.[0]?.content?.parts?.[0]?.text
            ?.replace(/^```html\s*/i, '')
            .replace(/```$/i, '')
            .trim();
          if (rawHtml) {
            return { html: rawHtml, source: 'gemini' };
          }
        }
      } catch {
        // Fall through to deterministic template
      }
    }

    return {
      html: buildDescriptiveTutorBio(dto),
      source: 'template',
    };
  }

  @Post('profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create or update authenticated tutor profile' })
  async upsertProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpsertTutorProfileDto,
  ) {
    const approxLng = fuzzCoordinate(dto.longitude);
    const approxLat = fuzzCoordinate(dto.latitude);

    const existingProfile = await this.tutorModel.findOne({ userId: req.user!.sub }).lean();
    const existingBatchesById = new Map(
      (existingProfile?.batches ?? []).map((b) => [b.batchId, b]),
    );

    const profile = await this.tutorModel.findOneAndUpdate(
      { userId: req.user!.sub },
      {
        $set: {
          displayName: dto.displayName.trim(),
          bio: dto.bio ?? '',
          schooling: dto.schooling?.trim() ?? '',
          qualifications: dto.qualifications ?? [],
          yearsExperience: dto.yearsExperience ?? 0,
          commitment: dto.commitment ?? TutorCommitment.FULL_TIME,
          partTimeOccupation:
            dto.commitment === TutorCommitment.PART_TIME
              ? (dto.partTimeOccupation ?? null)
              : null,
          customJobTitle: dto.customJobTitle?.trim() ?? '',
          ...(dto.profilePhotoUrl !== undefined
            ? { profilePhotoUrl: dto.profilePhotoUrl }
            : {}),
          subjects: dto.subjects,
          classes: dto.classes,
          boards: dto.boards ?? [],
          languages: dto.languages ?? ['English'],
          arrangements: dto.arrangements,
          batchSizes: dto.batchSizes ?? [BatchSize.SMALL_GROUP],
          batchGenderMode: dto.batchGenderMode ?? BatchGenderMode.CO_ED,
          availableTimeSlots: dto.availableTimeSlots ?? [],
          areaLabel: dto.areaLabel.trim(),
          serviceRadiusKm: dto.serviceRadiusKm,
          publicApproxLocation: {
            type: 'Point',
            coordinates: [approxLng, approxLat],
          },
          privateLocation: {
            type: 'Point',
            coordinates: [dto.longitude, dto.latitude],
          },
          availableDays: dto.availableDays ?? [],
          phoneOptIn: dto.phoneOptIn ?? false,
          ...(dto.batches && (!existingProfile || existingProfile.batches.length === 0)
            ? {
                batches: dto.batches.map((b) => ({
                  batchId: b.batchId || randomUUID(),
                  batchName: b.batchName.trim(),
                  daysPerWeek: b.daysPerWeek,
                  scheduleDays: b.scheduleDays.trim(),
                  bookingStartDate: b.bookingStartDate,
                  carryoverCount: b.carryoverCount,
                  newSeatsToAdd: b.newSeatsToAdd,
                  bookedSeats:
                    (b.batchId ? existingBatchesById.get(b.batchId)?.bookedSeats : []) ?? [],
                })),
              }
            : {}),
        },
        $setOnInsert: {
          status: TutorProfileStatus.APPROVED,
          isPublished: true,
          isAcceptingStudents: true,
        },
      },
      { new: true, upsert: true },
    );

    return profile;
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  async getMyProfile(@Req() req: AuthenticatedRequest) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) {
      throw new NotFoundException('Tutor profile not yet created.');
    }
    return profile;
  }

  @Get('me/metrics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get private summary metrics & batch roster for authenticated tutor' })
  async getMyMetrics(@Req() req: AuthenticatedRequest) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub }).lean();
    if (!profile) {
      throw new NotFoundException('Tutor profile not yet created.');
    }
    const enquiries = this.enquiryModel
      ? await this.enquiryModel.find({ tutorUserId: req.user!.sub }).lean()
      : [];
    const bookedParentIds = new Set(
      (profile.batches ?? []).flatMap((b) =>
        (b.bookedSeats ?? []).map((s) => s.parentUserId),
      ),
    );
    const confirmedFromChatIds = new Set(
      enquiries
        .filter((e) => e.admissionStatus === 'CONFIRMED')
        .map((e) => e.parentUserId),
    );
    const combinedConfirmedIds = new Set([
      ...bookedParentIds,
      ...confirmedFromChatIds,
    ]);
    const confirmedStudents = combinedConfirmedIds.size;
    const pendingEnquiries = enquiries.filter(
      (e) => e.admissionStatus !== 'CONFIRMED' && !bookedParentIds.has(e.parentUserId),
    ).length;

    let totalSeats = 0;
    let filledSeats = 0;
    const batchesRoster = (profile.batches ?? []).map((b) => {
      const batchTotal = b.carryoverCount + b.newSeatsToAdd;
      const booked = b.bookedSeats ?? [];
      totalSeats += batchTotal;
      filledSeats += b.carryoverCount + booked.length;
      return {
        batchId: b.batchId,
        batchName: b.batchName,
        carryoverCount: b.carryoverCount,
        newSeatsToAdd: b.newSeatsToAdd,
        waitlistCount: b.waitlistUserIds?.length ?? 0,
        bookedSeats: booked.map((s) => ({
          seatNumber: s.seatNumber,
          parentUserId: s.parentUserId,
          studentName: s.studentName || 'Student',
          bookedAt: s.bookedAt,
        })),
      };
    });

    const baseFee = profile.fees?.find((f) => f.isActive)?.amount ?? profile.fees?.[0]?.amount ?? 0;
    return {
      isAcceptingStudents: profile.isAcceptingStudents ?? true,
      pendingEnquiries,
      confirmedStudents,
      totalSeats,
      filledSeats,
      estimatedMonthlyTotal: filledSeats * baseFee,
      batchesRoster,
    };
  }

  @Patch('accepting-students')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Pause or resume accepting new student enquiries' })
  async setAcceptingStudents(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AcceptingStudentsDto,
  ) {
    const profile = await this.tutorModel.findOneAndUpdate(
      { userId: req.user!.sub },
      { $set: { isAcceptingStudents: dto.isAcceptingStudents } },
      { new: true },
    );
    if (!profile) {
      throw new NotFoundException('Tutor profile not found.');
    }
    return { isAcceptingStudents: profile.isAcceptingStudents };
  }

  @Post('fees')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  async addFee(@Req() req: AuthenticatedRequest, @Body() dto: AddFeeDto) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) {
      throw new NotFoundException('Create your tutor profile before adding fees.');
    }
    // Preserve fee history by marking previous matching entry inactive
    for (const f of profile.fees) {
      if (
        f.isActive &&
        f.subject === dto.subject &&
        f.classLevel === dto.classLevel &&
        f.arrangement === dto.arrangement
      ) {
        f.isActive = false;
      }
    }
    profile.fees.push({
      ...dto,
      currency: 'INR',
      effectiveFrom: new Date(),
      isActive: true,
    });
    await profile.save();
    return profile.fees;
  }

  @Post('submit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  async submitForVerification(@Req() req: AuthenticatedRequest) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) {
      throw new NotFoundException('Tutor profile not found.');
    }
    if (profile.subjects.length === 0 || profile.classes.length === 0) {
      throw new BadRequestException(
        'At least one subject and class are required before submitting.',
      );
    }
    profile.status = TutorProfileStatus.PENDING_VERIFICATION;
    await profile.save();
    return { status: profile.status };
  }

  @Patch('listing-status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  async updateListingStatus(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ListingStatusDto,
  ) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) {
      throw new NotFoundException('Tutor profile not found.');
    }
    if (
      profile.status !== TutorProfileStatus.APPROVED &&
      profile.status !== TutorProfileStatus.PAUSED
    ) {
      throw new BadRequestException(
        'Only approved tutors can publish or pause their listing.',
      );
    }
    profile.status = dto.status;
    profile.isPublished = dto.status === TutorProfileStatus.APPROVED && dto.isPublished;
    await profile.save();
    return { status: profile.status, isPublished: profile.isPublished };
  }

  @Post('batches')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add or update a tutor batch with carryover & available seats' })
  async upsertBatch(@Req() req: AuthenticatedRequest, @Body() dto: UpsertBatchDto) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) {
      throw new NotFoundException('Create your tutor profile before managing batches.');
    }

    const idx = dto.batchId
      ? profile.batches.findIndex((b) => b.batchId === dto.batchId)
      : -1;

    let announcedBatch: {
      batchName: string;
      tuitionStartDate: string;
      parentUserIds: string[];
    } | null = null;

    let openedWaitlist: { batchName: string; userIds: string[] } | null = null;

    if (idx >= 0) {
      const existing = profile.batches[idx];
      const nextTuitionDate = dto.tuitionStartDate?.trim() ?? '';
      if (nextTuitionDate && nextTuitionDate !== (existing.tuitionStartDate ?? '')) {
        announcedBatch = {
          batchName: dto.batchName.trim(),
          tuitionStartDate: nextTuitionDate,
          parentUserIds: Array.from(
            new Set((existing.bookedSeats ?? []).map((s) => s.parentUserId)),
          ),
        };
      }
      const prevAvail = Math.max(0, existing.newSeatsToAdd - (existing.bookedSeats?.length ?? 0));
      const nextAvail = Math.max(0, dto.newSeatsToAdd - (existing.bookedSeats?.length ?? 0));
      if (prevAvail === 0 && nextAvail > 0 && (existing.waitlistUserIds?.length ?? 0) > 0) {
        openedWaitlist = {
          batchName: dto.batchName.trim(),
          userIds: [...(existing.waitlistUserIds ?? [])],
        };
        existing.waitlistUserIds = [];
        existing.milestoneFullNotified = false;
      }
      existing.batchName = dto.batchName.trim();
      existing.classLevel = dto.classLevel?.trim() ?? '';
      existing.daysPerWeek = dto.daysPerWeek;
      existing.scheduleDays = dto.scheduleDays.trim();
      existing.bookingStartDate = dto.bookingStartDate;
      existing.tuitionStartDate = nextTuitionDate;
      existing.carryoverCount = dto.carryoverCount;
      existing.newSeatsToAdd = dto.newSeatsToAdd;
      const nextAskDate = dto.carryoverAskDate?.trim() ?? '';
      if (nextAskDate !== (existing.carryoverAskDate ?? '')) {
        existing.carryoverAskDate = nextAskDate;
        existing.carryoverPromptSent = false;
      }
    } else {
      profile.batches.push({
        batchId: dto.batchId || randomUUID(),
        batchName: dto.batchName.trim(),
        classLevel: dto.classLevel?.trim() ?? '',
        daysPerWeek: dto.daysPerWeek,
        scheduleDays: dto.scheduleDays.trim(),
        bookingStartDate: dto.bookingStartDate,
        tuitionStartDate: dto.tuitionStartDate?.trim() ?? '',
        milestone50Notified: false,
        carryoverCount: dto.carryoverCount,
        newSeatsToAdd: dto.newSeatsToAdd,
        carryoverAskDate: dto.carryoverAskDate?.trim() ?? '',
        carryoverPromptSent: false,
        carryoverResponses: [],
        bookedSeats: [],
        announcements: [],
        waitlistUserIds: [],
      });
    }

    await profile.save();
    await this.syncScheduledCarryoverPrompts(profile);

    if (this.notifications) {
      await this.notifications.syncTutorBatchMilestones(req.user!.sub);
    }

    if (announcedBatch && this.notifications) {
      await Promise.all(
        announcedBatch.parentUserIds.map((pId) =>
          this.notifications!.notifyUser(pId, {
            type: 'TUITION_START_ANNOUNCED',
            title: `Tuition start date set for ${announcedBatch!.batchName}`,
            body: `${profile.displayName} announced tuition starts on ${announcedBatch!.tuitionStartDate}.`,
            link: `/tutor/${String(profile._id)}`,
          }),
        ),
      );
    }

    if (openedWaitlist && this.notifications) {
      await Promise.all(
        openedWaitlist.userIds.map((pId) =>
          this.notifications!.notifyUser(pId, {
            type: 'WAITLIST_SEAT_OPEN',
            title: `Seat opened in ${openedWaitlist!.batchName}`,
            body: `${profile.displayName} added new seats in ${openedWaitlist!.batchName}. Book now before it fills!`,
            link: `/tutor/${String(profile._id)}`,
          }),
        ),
      );
    }

    return this.mapPublicBatches(profile.batches);
  }

  @Delete('batches/:batchId/seats/:seatNumber')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Release a booked seat from a tutor batch' })
  async releaseSeat(
    @Req() req: AuthenticatedRequest,
    @Param('batchId') batchId: string,
    @Param('seatNumber') seatNumberStr: string,
  ) {
    const seatNumber = Number(seatNumberStr);
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) throw new NotFoundException('Tutor profile not found.');

    const batch = profile.batches.find((b) => b.batchId === batchId);
    if (!batch) throw new NotFoundException('Batch not found.');

    const target = (batch.bookedSeats ?? []).find((s) => s.seatNumber === seatNumber);
    if (!target) throw new NotFoundException('Booked seat not found.');

    batch.bookedSeats = (batch.bookedSeats ?? []).filter((s) => s.seatNumber !== seatNumber);
    batch.milestoneFullNotified = false;
    const waitlist = [...(batch.waitlistUserIds ?? [])];
    batch.waitlistUserIds = [];
    await profile.save();

    const stillHasSeat = (profile.batches ?? []).some((b) =>
      (b.bookedSeats ?? []).some((s) => s.parentUserId === target.parentUserId),
    );
    if (!stillHasSeat && this.enquiryModel) {
      await this.enquiryModel.updateMany(
        {
          tutorId: String(profile._id),
          parentUserId: target.parentUserId,
          admissionStatus: 'CONFIRMED',
        },
        {
          $set: {
            admissionStatus: 'ENQUIRY',
            status: EnquiryStatus.VIEWED,
            pendingAgreement: null,
          },
        },
      );
    }

    if (this.notifications) {
      await this.notifications.notifyUser(target.parentUserId, {
        type: 'SEAT_BOOKED',
        title: `Seat S${seatNumber} released in ${batch.batchName}`,
        body: `${profile.displayName} released Seat S${seatNumber} in ${batch.batchName}.`,
        link: `/tutor/${String(profile._id)}`,
      });
      await Promise.all(
        waitlist.map((pId) =>
          this.notifications!.notifyUser(pId, {
            type: 'WAITLIST_SEAT_OPEN',
            title: `Seat opened in ${batch.batchName}`,
            body: `A seat just opened in ${profile.displayName}'s ${batch.batchName}. Book now!`,
            link: `/tutor/${String(profile._id)}`,
          }),
        ),
      );
    }

    return this.mapPublicBatches(profile.batches);
  }

  @Post('batches/:batchId/seats/:seatNumber/promote')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Promote & carry over an enrolled student seat to the next class batch' })
  async promoteSeat(
    @Req() req: AuthenticatedRequest,
    @Param('batchId') batchId: string,
    @Param('seatNumber') seatNumberStr: string,
    @Body() body?: { targetBatchId?: string; targetClassLevel?: string },
  ) {
    const seatNumber = Number(seatNumberStr);
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) throw new NotFoundException('Tutor profile not found.');

    const fromBatch = profile.batches.find((b) => b.batchId === batchId);
    const waitlist = [...(fromBatch?.waitlistUserIds ?? [])];

    let result;
    try {
      result = promoteSeatToNextClass(profile.batches, batchId, seatNumber, {
        targetBatchId: body?.targetBatchId?.trim() || undefined,
        targetClassLevel: body?.targetClassLevel?.trim() || undefined,
      });
    } catch (err) {
      throw new NotFoundException(
        err instanceof Error ? err.message : 'Unable to promote seat.',
      );
    }

    if (fromBatch) {
      fromBatch.milestoneFullNotified = false;
      fromBatch.waitlistUserIds = [];
    }
    profile.markModified('batches');
    await profile.save();

    if (this.notifications) {
      await this.notifications.syncTutorBatchMilestones(req.user!.sub);
      await this.notifications.notifyUser(result.parentUserId, {
        type: 'SEAT_BOOKED',
        title: `Promoted & carried over to ${result.nextClassLevel}`,
        body: `${profile.displayName} carried over ${result.studentName} from ${result.fromBatchName} to ${result.targetBatchName} (Seat S${result.assignedSeatNumber}).`,
        link: `/tutor/${String(profile._id)}`,
      });
      await Promise.all(
        waitlist.map((pId) =>
          this.notifications!.notifyUser(pId, {
            type: 'WAITLIST_SEAT_OPEN',
            title: `Seat opened in ${result.fromBatchName}`,
            body: `A seat just opened in ${profile.displayName}'s ${result.fromBatchName}. Book now!`,
            link: `/tutor/${String(profile._id)}`,
          }),
        ),
      );
    }

    return {
      batches: this.mapPublicBatches(profile.batches),
      promotion: {
        studentName: result.studentName,
        fromBatchName: result.fromBatchName,
        targetBatchName: result.targetBatchName,
        assignedSeatNumber: result.assignedSeatNumber,
        nextClassLevel: result.nextClassLevel,
        createdNewBatch: result.createdNewBatch,
      },
    };
  }

  @Post('batches/:batchId/announce')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send class update or reschedule notice to enrolled parents' })
  async announceBatch(
    @Req() req: AuthenticatedRequest,
    @Param('batchId') batchId: string,
    @Body() dto: BatchAnnouncementDto,
  ) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) throw new NotFoundException('Tutor profile not found.');
    const batch = profile.batches.find((b) => b.batchId === batchId);
    if (!batch) throw new NotFoundException('Batch not found.');

    const entry = {
      id: randomUUID(),
      message: dto.message.trim(),
      createdAt: new Date(),
    };
    batch.announcements = [entry, ...(batch.announcements ?? [])].slice(0, 15);
    await profile.save();

    const parentIds = Array.from(
      new Set((batch.bookedSeats ?? []).map((s) => s.parentUserId)),
    );
    if (this.notifications && parentIds.length > 0) {
      await Promise.all(
        parentIds.map((pId) =>
          this.notifications!.notifyUser(pId, {
            type: 'BATCH_ANNOUNCEMENT',
            title: `${batch.batchName}: Class Notice`,
            body: `${profile.displayName}: ${entry.message}`,
            link: `/tutor/${String(profile._id)}`,
          }),
        ),
      );
    }

    return {
      notifiedCount: parentIds.length,
      batches: this.mapPublicBatches(profile.batches),
    };
  }

  @Post(':id/batches/:batchId/waitlist')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PARENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Join waitlist for a full batch to be notified when a seat opens' })
  async joinWaitlist(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('batchId') batchId: string,
  ) {
    const profile = await this.tutorModel.findOneAndUpdate(
      { _id: id, 'batches.batchId': batchId },
      { $addToSet: { 'batches.$.waitlistUserIds': req.user!.sub } },
      { new: true },
    );
    if (!profile) throw new NotFoundException('Batch not found.');
    const batch = profile.batches.find((b) => b.batchId === batchId);
    return {
      joined: true,
      waitlistCount: batch?.waitlistUserIds?.length ?? 0,
    };
  }

  @Post(':id/batches/:batchId/book')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PARENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Book an available seat in a tutor batch (3-month join window)' })
  async bookSeat(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('batchId') batchId: string,
    @Body() dto: BookSeatDto,
  ) {
    const profile = await this.tutorModel.findOne({
      _id: id,
      status: TutorProfileStatus.APPROVED,
      isPublished: true,
    });
    if (!profile) {
      throw new NotFoundException('Approved tutor not found.');
    }

    const batch = profile.batches.find((b) => b.batchId === batchId);
    if (!batch) {
      throw new NotFoundException('Batch not found.');
    }

    const start = new Date(`${batch.bookingStartDate}T00:00:00.000Z`);
    const end = new Date(start);
    end.setMonth(end.getMonth() + 3);
    end.setHours(23, 59, 59, 999);
    const now = new Date();
    if (now < start || now > end) {
      throw new BadRequestException(
        `Admission for this batch is only open for the first 3 months (${batch.bookingStartDate} to ${end.toISOString().slice(0, 10)}).`,
      );
    }

    const minOpenSeat = batch.carryoverCount + 1;
    const maxSeat = batch.carryoverCount + batch.newSeatsToAdd;
    if (dto.seatNumber < minOpenSeat || dto.seatNumber > maxSeat) {
      throw new BadRequestException(
        dto.seatNumber <= batch.carryoverCount
          ? 'This seat is blocked for an existing carryover student.'
          : 'Invalid seat number for this batch.',
      );
    }

    const updated = await this.tutorModel.findOneAndUpdate(
      {
        _id: id,
        batches: {
          $elemMatch: {
            batchId,
            'bookedSeats.seatNumber': { $ne: dto.seatNumber },
          },
        },
      },
      {
        $push: {
          'batches.$.bookedSeats': {
            seatNumber: dto.seatNumber,
            parentUserId: req.user!.sub,
            studentName: dto.studentName?.trim() ?? '',
            bookedAt: new Date(),
          },
        },
      },
      { new: true },
    );

    if (!updated) {
      throw new BadRequestException('Seat was already booked by another student.');
    }

    const updatedBatch = updated.batches.find((b) => b.batchId === batchId);
    if (this.notifications) {
      await this.notifications.notifyUser(updated.userId, {
        type: 'SEAT_BOOKED',
        title: `Seat S${dto.seatNumber} booked in ${batch.batchName}`,
        body: `${dto.studentName?.trim() || 'A student'} booked Seat S${dto.seatNumber}.`,
        link: `/tutor/${String(updated._id)}`,
      });
      await this.notifications.notifyUser(req.user!.sub, {
        type: 'SEAT_BOOKED',
        title: `Seat S${dto.seatNumber} confirmed`,
        body: `Your seat in ${batch.batchName} with ${updated.displayName} is confirmed.`,
        link: `/tutor/${String(updated._id)}`,
      });

      if (updatedBatch) {
        await this.notifications.syncTutorBatchMilestones(updated.userId);
      }
    }

    return {
      bookedSeatNumber: dto.seatNumber,
      batches: this.mapPublicBatches(updated.batches),
    };
  }

  @Patch('batches/:batchId/carryover-schedule')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Schedule the annual carryover Yes/No poll date & time for a batch' })
  async scheduleCarryoverPoll(
    @Req() req: AuthenticatedRequest,
    @Param('batchId') batchId: string,
    @Body() body: { carryoverAskDate?: string; carryoverAskIso?: string },
  ) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) throw new NotFoundException('Tutor profile not found.');
    const batch = profile.batches.find((b) => b.batchId === batchId);
    if (!batch) throw new NotFoundException('Batch not found.');

    const rawDate = (body?.carryoverAskDate ?? '').trim();
    if (
      rawDate &&
      !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/.test(rawDate)
    ) {
      throw new BadRequestException(
        'Invalid date/time format. Use YYYY-MM-DD or YYYY-MM-DDTHH:mm.',
      );
    }

    const storedValue = body?.carryoverAskIso?.trim() || rawDate;
    batch.carryoverAskDate = storedValue;
    batch.carryoverPromptSent = false;
    profile.markModified('batches');
    await profile.save();
    await this.syncScheduledCarryoverPrompts(profile);

    if (storedValue && !batch.carryoverPromptSent && this.notifications) {
      const nextClass = inferNextClassLevel(batch.classLevel, batch.batchName);
      await this.notifications.notifyUser(req.user!.sub, {
        type: 'SEAT_BOOKED',
        title: `Carryover poll scheduled: ${batch.batchName}`,
        body: `Enrolled guardians will be asked (Yes / No) for ${nextClass} on ${rawDate.replace('T', ' ')}.`,
        link: `/tutor/${String(profile._id)}`,
      });
    }

    return {
      batches: this.mapPublicBatches(profile.batches, req.user!.sub),
      carryoverAskDate: storedValue,
    };
  }

  @Post('batches/:batchId/ask-carryover')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send annual carryover Yes/No poll to enrolled guardians in a batch' })
  async askCarryoverNow(
    @Req() req: AuthenticatedRequest,
    @Param('batchId') batchId: string,
  ) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) throw new NotFoundException('Tutor profile not found.');
    const batch = profile.batches.find((b) => b.batchId === batchId);
    if (!batch) throw new NotFoundException('Batch not found.');

    if (!batch.carryoverAskDate) {
      batch.carryoverAskDate = new Date().toISOString().slice(0, 10);
    }
    batch.carryoverPromptSent = true;
    profile.markModified('batches');
    await profile.save();

    const nextClass = inferNextClassLevel(batch.classLevel, batch.batchName);
    if (this.notifications) {
      await Promise.all(
        (batch.bookedSeats ?? []).map((s) =>
          this.notifications!.notifyUser(s.parentUserId, {
            type: 'SEAT_BOOKED',
            title: `Carryover to ${nextClass}? (Yes / No)`,
            body: `${profile.displayName} is asking if you want to carry over ${s.studentName} from ${batch.batchName} to ${nextClass}. Respond Yes to auto-book your next-class seat.`,
            link: `/parent`,
          }),
        ),
      );
    }

    return {
      batches: this.mapPublicBatches(profile.batches, req.user!.sub),
      notifiedCount: batch.bookedSeats?.length ?? 0,
    };
  }

  @Post(':id/batches/:batchId/carryover-response')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PARENT, UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Guardian responds Yes or No to carry over child to the next promotional class' })
  async respondCarryover(
    @Req() req: AuthenticatedRequest,
    @Param('id') tutorId: string,
    @Param('batchId') batchId: string,
    @Body() dto: CarryoverResponseDto,
  ) {
    const profile = await this.tutorModel.findById(tutorId);
    if (!profile) throw new NotFoundException('Tutor profile not found.');

    const batch = profile.batches.find((b) => b.batchId === batchId);
    if (!batch) throw new NotFoundException('Batch not found.');

    const userId = req.user!.sub;
    let mySeat = (batch.bookedSeats ?? []).find(
      (s) => s.parentUserId === userId,
    );
    let confirmedEnquiryName = '';
    if (!mySeat && this.enquiryModel) {
      const confirmedEnq = await this.enquiryModel
        .findOne({
          parentUserId: userId,
          tutorId: String(profile._id),
          admissionStatus: 'CONFIRMED',
        })
        .lean();
      if (confirmedEnq) {
        confirmedEnquiryName = confirmedEnq.parentName;
      }
    }
    if (!mySeat && !confirmedEnquiryName) {
      throw new ForbiddenException('You do not have a booked seat or confirmed admission in this batch.');
    }
    const studentName = mySeat?.studentName || confirmedEnquiryName || 'Student';

    const responses = batch.carryoverResponses ?? [];
    const existingIdx = responses.findIndex((r) => r.parentUserId === userId);
    if (existingIdx !== -1 && responses[existingIdx].decision === 'YES') {
      return {
        batches: this.mapPublicBatches(profile.batches, userId),
        decision: 'YES' as const,
        targetBatchName: responses[existingIdx].targetBatchName,
        assignedSeatNumber: responses[existingIdx].assignedSeatNumber,
      };
    }

    let targetBatchName = '';
    let assignedSeatNumber: number | null = null;
    let nextClassLevel = inferNextClassLevel(batch.classLevel, batch.batchName);

    if (dto.decision === 'YES') {
      if (mySeat) {
        const promo = promoteSeatToNextClass(
          profile.batches,
          batchId,
          mySeat.seatNumber,
          { keepSourceSeat: true },
        );
        targetBatchName = promo.targetBatchName;
        assignedSeatNumber = promo.assignedSeatNumber;
        nextClassLevel = promo.nextClassLevel;
      } else {
        // Confirmed guardian without a source seat in bookedSeats: temporarily add & promote
        batch.bookedSeats.push({
          seatNumber: batch.carryoverCount + batch.newSeatsToAdd + 1,
          parentUserId: userId,
          studentName,
          bookedAt: new Date(),
        });
        const tempSeatNum = batch.bookedSeats[batch.bookedSeats.length - 1].seatNumber;
        const promo = promoteSeatToNextClass(
          profile.batches,
          batchId,
          tempSeatNum,
          { keepSourceSeat: false },
        );
        targetBatchName = promo.targetBatchName;
        assignedSeatNumber = promo.assignedSeatNumber;
        nextClassLevel = promo.nextClassLevel;
      }
    }

    const entry = {
      parentUserId: userId,
      studentName,
      decision: dto.decision,
      respondedAt: new Date(),
      targetBatchName,
      assignedSeatNumber,
    };
    if (existingIdx !== -1) {
      responses[existingIdx] = entry;
    } else {
      responses.push(entry);
    }
    batch.carryoverResponses = responses;
    profile.markModified('batches');
    await profile.save();

    if (this.notifications) {
      await this.notifications.syncTutorBatchMilestones(profile.userId);
      await this.notifications.notifyUser(profile.userId, {
        type: 'SEAT_BOOKED',
        title:
          dto.decision === 'YES'
            ? `Carryover YES: ${studentName} → ${nextClassLevel}`
            : `Carryover NO: ${studentName}`,
        body:
          dto.decision === 'YES'
            ? `${studentName}'s guardian agreed to carry over. Seat S${assignedSeatNumber} was automatically booked in ${targetBatchName}.`
            : `${studentName}'s guardian declined carryover to ${nextClassLevel}.`,
        link: `/tutor/${String(profile._id)}`,
      });
    }

    return {
      batches: this.mapPublicBatches(profile.batches, userId),
      decision: dto.decision,
      targetBatchName,
      assignedSeatNumber,
    };
  }

  @Get('my-carryover-requests')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PARENT, UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List active carryover Yes/No prompts for the signed-in guardian' })
  async myCarryoverRequests(@Req() req: AuthenticatedRequest) {
    const userId = req.user!.sub;
    const today = new Date().toISOString().slice(0, 10);

    const confirmedEnquiries = this.enquiryModel
      ? await this.enquiryModel
          .find({ parentUserId: userId, admissionStatus: 'CONFIRMED' })
          .lean()
      : [];
    const confirmedTutorIds = Array.from(
      new Set(confirmedEnquiries.map((e) => e.tutorId).filter(Boolean)),
    );

    const profiles = await this.tutorModel.find({
      $or: [
        { 'batches.bookedSeats.parentUserId': userId },
        ...(confirmedTutorIds.length ? [{ _id: { $in: confirmedTutorIds } }] : []),
      ],
    });

    const items: {
      tutorId: string;
      tutorName: string;
      batchId: string;
      batchName: string;
      currentClassLevel: string;
      nextClassLevel: string;
      studentName: string;
      carryoverAskDate: string;
      myDecision: 'YES' | 'NO' | null;
      targetBatchName?: string;
      assignedSeatNumber?: number | null;
    }[] = [];

    for (const profile of profiles) {
      await this.syncScheduledCarryoverPrompts(profile);
      const confirmedForTutor = confirmedEnquiries.find(
        (e) => e.tutorId === String(profile._id),
      );
      for (const b of profile.batches ?? []) {
        const mySeat = (b.bookedSeats ?? []).find(
          (s) => s.parentUserId === userId,
        );
        if (!mySeat && !confirmedForTutor) continue;
        const isDue =
          Boolean(b.carryoverPromptSent) || this.isCarryoverDue(b.carryoverAskDate);
        if (!isDue) continue;
        const resp = (b.carryoverResponses ?? []).find(
          (r) => r.parentUserId === userId,
        );
        items.push({
          tutorId: String(profile._id),
          tutorName: profile.displayName,
          batchId: b.batchId,
          batchName: b.batchName,
          currentClassLevel: b.classLevel || '',
          nextClassLevel: inferNextClassLevel(b.classLevel, b.batchName),
          studentName: mySeat?.studentName || confirmedForTutor?.parentName || 'Student',
          carryoverAskDate: b.carryoverAskDate || today,
          myDecision: resp?.decision ?? null,
          targetBatchName: resp?.targetBatchName,
          assignedSeatNumber: resp?.assignedSeatNumber ?? null,
        });
      }
    }

    return { items };
  }

  private isCarryoverDue(askDate?: string): boolean {
    if (!askDate) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(askDate)) {
      return new Date().toISOString().slice(0, 10) >= askDate;
    }
    const ts = new Date(askDate).getTime();
    return !Number.isNaN(ts) && Date.now() >= ts;
  }

  private async syncScheduledCarryoverPrompts(
    profile: TutorProfileDocument,
  ): Promise<void> {
    let changed = false;
    const toNotify: {
      parentUserId: string;
      studentName: string;
      batchName: string;
      nextClass: string;
    }[] = [];

    for (const b of profile.batches ?? []) {
      if (
        this.isCarryoverDue(b.carryoverAskDate) &&
        !b.carryoverPromptSent &&
        (b.bookedSeats?.length ?? 0) > 0
      ) {
        b.carryoverPromptSent = true;
        changed = true;
        const nextClass = inferNextClassLevel(b.classLevel, b.batchName);
        for (const s of b.bookedSeats ?? []) {
          toNotify.push({
            parentUserId: s.parentUserId,
            studentName: s.studentName,
            batchName: b.batchName,
            nextClass,
          });
        }
      }
    }

    if (changed) {
      profile.markModified('batches');
      await profile.save();
      if (this.notifications) {
        const batchCounts = new Map<string, { nextClass: string; count: number }>();
        for (const n of toNotify) {
          const prev = batchCounts.get(n.batchName);
          batchCounts.set(n.batchName, {
            nextClass: n.nextClass,
            count: (prev?.count ?? 0) + 1,
          });
        }
        await Promise.all([
          ...toNotify.map((n) =>
            this.notifications!.notifyUser(n.parentUserId, {
              type: 'SEAT_BOOKED',
              title: `Carryover to ${n.nextClass}? (Yes / No)`,
              body: `${profile.displayName} is asking if you want to carry over ${n.studentName} from ${n.batchName} to ${n.nextClass}.`,
              link: `/parent`,
            }),
          ),
          ...Array.from(batchCounts.entries()).map(([batchName, info]) =>
            this.notifications!.notifyUser(profile.userId, {
              type: 'SEAT_BOOKED',
              title: `Carryover poll sent: ${batchName}`,
              body: `Asked ${info.count} enrolled guardian(s) to carry over to ${info.nextClass}.`,
              link: `/tutor/${String(profile._id)}`,
            }),
          ),
        ]);
      }
    }
  }

  private maskPhoneDisplay(phone?: string | null): string {
    const clean = (phone ?? '').replace(/\s+/g, '');
    if (!clean || clean.length < 6) return '+91 •••••• ••••';
    const prefix = clean.startsWith('+') ? clean.slice(0, 3) : '+91';
    const digits = clean.replace(/\D/g, '');
    const last4 = digits.slice(-4);
    const first2 = digits.length >= 10 ? digits.slice(-10, -8) : '';
    return `${prefix} ${first2 || '••'}••••${last4}`;
  }

  private mapPublicBatches(
    batches: TutorProfileEntity['batches'],
    callerUserId?: string,
  ) {
    const today = new Date().toISOString().slice(0, 10);
    return (batches ?? []).map((b) => {
      const start = new Date(`${b.bookingStartDate}T00:00:00.000Z`);
      const end = new Date(start);
      end.setMonth(end.getMonth() + 3);
      const responses = b.carryoverResponses ?? [];
      const myResp = callerUserId
        ? responses.find((r) => r.parentUserId === callerUserId)
        : undefined;
      const isCarryoverDue =
        Boolean(b.carryoverPromptSent) || this.isCarryoverDue(b.carryoverAskDate);
      return {
        batchId: b.batchId,
        batchName: b.batchName,
        classLevel: b.classLevel || '',
        nextClassLevel: inferNextClassLevel(b.classLevel, b.batchName),
        daysPerWeek: b.daysPerWeek,
        scheduleDays: b.scheduleDays,
        bookingStartDate: b.bookingStartDate,
        bookingEndDate: Number.isNaN(end.getTime()) ? b.bookingStartDate : end.toISOString().slice(0, 10),
        tuitionStartDate: b.tuitionStartDate || '',
        carryoverCount: b.carryoverCount,
        newSeatsToAdd: b.newSeatsToAdd,
        carryoverAskDate: b.carryoverAskDate || '',
        carryoverPromptActive: isCarryoverDue,
        carryoverYesCount: responses.filter((r) => r.decision === 'YES').length,
        carryoverNoCount: responses.filter((r) => r.decision === 'NO').length,
        myCarryoverDecision: myResp?.decision ?? null,
        bookedSeatNumbers: (b.bookedSeats ?? []).map((s) => s.seatNumber),
        announcements: (b.announcements ?? []).slice(0, 5),
        waitlistCount: b.waitlistUserIds?.length ?? 0,
      };
    });
  }

  @Post(':id/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PARENT, UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit or update guardian star rating and optional feedback comment' })
  async submitReview(
    @Req() req: AuthenticatedRequest,
    @Param('id') tutorId: string,
    @Body() body: { rating?: number; comment?: string },
  ) {
    const rating = Math.round(Number(body?.rating));
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be between 1 and 5 stars.');
    }
    const comment = (body?.comment ?? '').trim().slice(0, 600);

    const profile = await this.tutorModel.findById(tutorId);
    if (!profile) throw new NotFoundException('Tutor profile not found.');
    if (profile.userId === req.user!.sub) {
      throw new ForbiddenException('You cannot review your own profile.');
    }

    const callerUser = this.userModel
      ? await this.userModel.findById(req.user!.sub).select('fullName').lean()
      : null;
    const parentName = callerUser?.fullName || 'Guardian';

    const reviews = [...(profile.reviews ?? [])];
    const existingIdx = reviews.findIndex((r) => r.parentUserId === req.user!.sub);
    const entry = {
      id: existingIdx !== -1 ? reviews[existingIdx].id : randomUUID(),
      parentUserId: req.user!.sub,
      parentName,
      rating,
      comment,
      createdAt: new Date(),
    };
    if (existingIdx !== -1) {
      reviews[existingIdx] = entry;
    } else {
      reviews.unshift(entry);
    }

    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    profile.reviews = reviews;
    profile.ratingCount = reviews.length;
    profile.ratingAverage = Math.round((sum / reviews.length) * 10) / 10;
    profile.markModified('reviews');
    await profile.save();

    if (this.notifications) {
      await this.notifications.notifyUser(profile.userId, {
        type: 'SEAT_BOOKED',
        title: `New ${rating}★ feedback from ${parentName}`,
        body: comment ? comment.slice(0, 120) : `${parentName} rated you ${rating}/5 stars.`,
        link: `/tutor/${String(profile._id)}`,
      });
    }

    return {
      ratingAverage: profile.ratingAverage,
      ratingCount: profile.ratingCount,
      reviews: profile.reviews,
    };
  }

  @Post('calendar-slots')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a real tuition calendar time slot' })
  async addCalendarSlot(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      date?: string;
      startTime?: string;
      endTime?: string;
      title?: string;
    },
  ) {
    const date = (body?.date ?? '').trim();
    const startTime = (body?.startTime ?? '').trim();
    const endTime = (body?.endTime ?? '').trim();
    const title = (body?.title ?? 'Tuition Session').trim().slice(0, 120);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('Valid date (YYYY-MM-DD) is required.');
    }
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      throw new BadRequestException('Valid startTime and endTime (HH:mm) are required.');
    }

    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) throw new NotFoundException('Tutor profile not found.');

    const slots = [...(profile.tuitionSlots ?? [])];
    slots.push({
      slotId: randomUUID(),
      date,
      startTime,
      endTime,
      title: title || 'Tuition Session',
      bookedByParentId: null,
      bookedByName: null,
      bookedAt: null,
    });
    slots.sort((a, b) =>
      `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`),
    );
    profile.tuitionSlots = slots;
    profile.markModified('tuitionSlots');
    await profile.save();

    return { tuitionSlots: profile.tuitionSlots };
  }

  @Delete('calendar-slots/:slotId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a tuition calendar time slot' })
  async deleteCalendarSlot(
    @Req() req: AuthenticatedRequest,
    @Param('slotId') slotId: string,
  ) {
    const profile = await this.tutorModel.findOne({ userId: req.user!.sub });
    if (!profile) throw new NotFoundException('Tutor profile not found.');

    profile.tuitionSlots = (profile.tuitionSlots ?? []).filter(
      (s) => s.slotId !== slotId,
    );
    profile.markModified('tuitionSlots');
    await profile.save();

    return { tuitionSlots: profile.tuitionSlots };
  }

  @Post(':id/calendar-slots/:slotId/book')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PARENT, UserRole.TUTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Guardian books an available tuition time slot on the calendar' })
  async bookCalendarSlot(
    @Req() req: AuthenticatedRequest,
    @Param('id') tutorId: string,
    @Param('slotId') slotId: string,
  ) {
    const callerUser = this.userModel
      ? await this.userModel.findById(req.user!.sub).select('fullName').lean()
      : null;
    const bookedByName = callerUser?.fullName || 'Guardian';

    const updated = await this.tutorModel.findOneAndUpdate(
      {
        _id: tutorId,
        tuitionSlots: {
          $elemMatch: {
            slotId,
            bookedByParentId: null,
          },
        },
      },
      {
        $set: {
          'tuitionSlots.$.bookedByParentId': req.user!.sub,
          'tuitionSlots.$.bookedByName': bookedByName,
          'tuitionSlots.$.bookedAt': new Date(),
        },
      },
      { new: true },
    );

    if (!updated) {
      throw new BadRequestException('This tuition time slot is already booked or unavailable.');
    }

    const bookedSlot = (updated.tuitionSlots ?? []).find((s) => s.slotId === slotId);
    if (this.notifications && bookedSlot) {
      await this.notifications.notifyUser(updated.userId, {
        type: 'SEAT_BOOKED',
        title: `Tuition time booked: ${bookedSlot.date} ${bookedSlot.startTime}`,
        body: `${bookedByName} booked ${bookedSlot.title} (${bookedSlot.startTime} – ${bookedSlot.endTime}).`,
        link: `/tutor/${String(updated._id)}`,
      });
    }

    return {
      tuitionSlots: updated.tuitionSlots ?? [],
      bookedSlot,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get public tutor profile (privacy-safe)' })
  async getPublicProfile(@Req() req: Request, @Param('id') id: string) {
    const doc = await this.tutorModel.findOne({
      _id: id,
      status: TutorProfileStatus.APPROVED,
      isPublished: true,
    });
    if (!doc) {
      throw new NotFoundException('Approved tutor profile not found.');
    }
    await this.syncScheduledCarryoverPrompts(doc);
    const caller = this.extractOptionalUser(req);
    const hidePersonal =
      caller?.role === UserRole.TUTOR && doc.userId !== caller.sub;

    let contactPhone = '';
    let contactPhoneUnlocked = false;
    if (!hidePersonal) {
      const tutorUser = this.userModel
        ? await this.userModel.findById(doc.userId).select('phone').lean()
        : null;
      const hasSeatBooked =
        Boolean(caller?.sub) &&
        (doc.batches ?? []).some((b) =>
          (b.bookedSeats ?? []).some((s) => s.parentUserId === caller!.sub),
        );
      const hasConfirmedAdmission =
        Boolean(caller?.sub && this.enquiryModel) &&
        Boolean(
          await this.enquiryModel!.exists({
            parentUserId: caller!.sub,
            tutorId: String(doc._id),
            admissionStatus: 'CONFIRMED',
          }),
        );
      contactPhoneUnlocked =
        caller?.sub === doc.userId || hasSeatBooked || hasConfirmedAdmission;
      if (tutorUser?.phone) {
        contactPhone = contactPhoneUnlocked
          ? tutorUser.phone
          : this.maskPhoneDisplay(tutorUser.phone);
      } else if (!contactPhoneUnlocked) {
        contactPhone = '+91 •••••• ••••';
      }
    }

    const [tLng, tLat] = doc.publicApproxLocation.coordinates;
    return {
      id: String(doc._id),
      userId: hidePersonal ? undefined : doc.userId,
      displayName: doc.displayName,
      profilePhotoUrl: hidePersonal ? '' : (doc.profilePhotoUrl ?? ''),
      bio: hidePersonal ? '' : doc.bio,
      schooling: hidePersonal ? '' : (doc.schooling ?? ''),
      qualifications: hidePersonal ? [] : doc.qualifications,
      yearsExperience: doc.yearsExperience,
      commitment: hidePersonal ? undefined : doc.commitment,
      partTimeOccupation: hidePersonal ? null : (doc.partTimeOccupation ?? null),
      customJobTitle: hidePersonal ? '' : (doc.customJobTitle ?? ''),
      subjects: doc.subjects,
      classes: doc.classes,
      boards: doc.boards,
      languages: doc.languages,
      arrangements: doc.arrangements,
      batchSizes: doc.batchSizes ?? [],
      batchGenderMode: doc.batchGenderMode,
      availableTimeSlots: hidePersonal ? [] : (doc.availableTimeSlots ?? []),
      fees: doc.fees.filter((f) => f.isActive),
      batches: hidePersonal ? [] : this.mapPublicBatches(doc.batches, caller?.sub),
      areaLabel: hidePersonal ? 'Nearby area' : doc.areaLabel,
      approxCoordinates: { lat: tLat, lng: tLng },
      serviceRadiusKm: doc.serviceRadiusKm,
      availableDays: hidePersonal
        ? []
        : doc.availableDays?.length > 0
          ? doc.availableDays
          : (doc.availableTimeSlots ?? []),
      verificationNotice:
        'Identity and qualification documents reviewed by TutorFinder. Does not constitute a criminal background check or guarantee of academic outcomes.',
      ratingAverage: doc.ratingCount >= 1 ? doc.ratingAverage : null,
      ratingCount: doc.ratingCount,
      reviews: hidePersonal ? [] : (doc.reviews ?? []),
      tuitionSlots: hidePersonal ? [] : (doc.tuitionSlots ?? []),
      isAcceptingStudents: doc.isAcceptingStudents ?? true,
      phoneOptIn: hidePersonal ? false : doc.phoneOptIn,
      contactPhone: hidePersonal ? '' : contactPhone,
      contactPhoneUnlocked: hidePersonal ? false : contactPhoneUnlocked,
      isPeerRedacted: hidePersonal,
    };
  }
}
