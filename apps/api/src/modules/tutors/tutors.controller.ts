import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  BatchGenderMode,
  BatchSize,
  TeachingArrangement,
  TutorCommitment,
  TutorOccupation,
  TutorProfileStatus,
  UserRole,
} from '@tutorfinder/contracts';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Model } from 'mongoose';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../auth/auth.guards';
import {
  computeRankingScore,
  fuzzCoordinate,
  haversineDistanceKm,
} from '../discovery/ranking.util';
import { TutorProfileDocument, TutorProfileEntity } from './tutor.schema';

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
  ) {}

  @Get('taxonomy')
  @ApiOperation({ summary: 'Return supported subjects, classes, and boards' })
  getTaxonomy() {
    return {
      subjects: [
        'Mathematics',
        'Physics',
        'Chemistry',
        'Biology',
        'English',
        'Computer Science',
        'Accountancy',
        'Economics',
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

        return {
          id: String(doc._id),
          displayName: doc.displayName,
          profilePhotoUrl: doc.profilePhotoUrl ?? '',
          bio: doc.bio,
          schooling: doc.schooling ?? '',
          qualifications: doc.qualifications,
          yearsExperience: doc.yearsExperience,
          commitment: doc.commitment,
          partTimeOccupation: doc.partTimeOccupation ?? null,
          customJobTitle: doc.customJobTitle ?? '',
          subjects: doc.subjects,
          classes: doc.classes,
          boards: doc.boards,
          languages: doc.languages,
          arrangements: doc.arrangements,
          batchSizes: doc.batchSizes ?? [],
          batchGenderMode: doc.batchGenderMode,
          availableTimeSlots: doc.availableTimeSlots ?? [],
          availableDays: doc.availableDays ?? [],
          areaLabel: doc.areaLabel,
          approxCoordinates: { lat: tLat, lng: tLng },
          distanceKm,
          serviceRadiusKm: doc.serviceRadiusKm,
          startingFee,
          billingUnit: matchingFee?.billingUnit ?? doc.fees?.[0]?.billingUnit ?? 'MONTHLY',
          ratingAverage: doc.ratingCount >= 3 ? doc.ratingAverage : null,
          ratingCount: doc.ratingCount,
          verified: doc.status === TutorProfileStatus.APPROVED,
          rankingScore: score,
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

    const intro =
      tone === 'warm'
        ? `<p>I am a dedicated home tutor with <strong>${qualText}</strong> and <strong>${expText}</strong>, helping students build confidence in <strong>${subjects}</strong>.</p>`
        : tone === 'concise'
          ? `<p><strong>${qualText}</strong> · <strong>${expText}</strong>. Teaching <strong>${subjects}</strong> for ${classes} (${boards}) via ${modeText}.</p>`
          : `<p>Experienced educator with <strong>${qualText}</strong> and <strong>${expText}</strong>, specializing in <strong>${subjects}</strong> for ${classes} (${boards}).</p>`;

    const bullets = [
      `<li><strong>Teaching Mode:</strong> Available for ${modeText}.</li>`,
      `<li><strong>Focus:</strong> Concept clarity, exam readiness, and regular progress feedback for parents.</li>`,
      ...(highlights ? [`<li><strong>Highlights:</strong> ${highlights}</li>`] : []),
    ].join('');

    return {
      html: `${intro}<ul>${bullets}</ul>`,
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

  @Get(':id')
  @ApiOperation({ summary: 'Get public tutor profile (privacy-safe)' })
  async getPublicProfile(@Param('id') id: string) {
    const doc = await this.tutorModel.findOne({
      _id: id,
      status: TutorProfileStatus.APPROVED,
      isPublished: true,
    });
    if (!doc) {
      throw new NotFoundException('Approved tutor profile not found.');
    }
    const [tLng, tLat] = doc.publicApproxLocation.coordinates;
    return {
      id: String(doc._id),
      userId: doc.userId,
      displayName: doc.displayName,
      profilePhotoUrl: doc.profilePhotoUrl ?? '',
      bio: doc.bio,
      schooling: doc.schooling ?? '',
      qualifications: doc.qualifications,
      yearsExperience: doc.yearsExperience,
      commitment: doc.commitment,
      partTimeOccupation: doc.partTimeOccupation ?? null,
      customJobTitle: doc.customJobTitle ?? '',
      subjects: doc.subjects,
      classes: doc.classes,
      boards: doc.boards,
      languages: doc.languages,
      arrangements: doc.arrangements,
      batchSizes: doc.batchSizes ?? [],
      batchGenderMode: doc.batchGenderMode,
      availableTimeSlots: doc.availableTimeSlots ?? [],
      fees: doc.fees.filter((f) => f.isActive),
      areaLabel: doc.areaLabel,
      approxCoordinates: { lat: tLat, lng: tLng },
      serviceRadiusKm: doc.serviceRadiusKm,
      availableDays:
        doc.availableDays?.length > 0
          ? doc.availableDays
          : (doc.availableTimeSlots ?? []),
      verificationNotice:
        'Identity and qualification documents reviewed by TutorFinder. Does not constitute a criminal background check or guarantee of academic outcomes.',
      ratingAverage: doc.ratingCount >= 3 ? doc.ratingAverage : null,
      ratingCount: doc.ratingCount,
      phoneOptIn: doc.phoneOptIn,
    };
  }
}
