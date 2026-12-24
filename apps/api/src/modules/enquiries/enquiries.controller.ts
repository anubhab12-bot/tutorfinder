import {
  BadRequestException,
  Body,
  Controller,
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
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  EnquiryStatus,
  TeachingArrangement,
  TutorProfileStatus,
  UserRole,
} from '@tutorfinder/contracts';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../auth/auth.guards';
import { NotificationsService } from '../notifications/notifications.service';
import { TutorProfileDocument, TutorProfileEntity } from '../tutors/tutor.schema';
import { UserDocument, UserEntity } from '../users/user.schema';
import { analyzeAdmissionIntent } from './admission-intent.util';
import { maskContactInfo } from './contact-masker.util';
import {
  EnquiryDocument,
  EnquiryEntity,
  EnquiryMessageDocument,
  EnquiryMessageEntity,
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
  @MinLength(2)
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

class SendEnquiryMessageDto {
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  body?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  stickerId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  gifUrl?: string;
}

class ConfirmAdmissionDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  classLevel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  subject?: string;
}

class AgreeBatchDto extends ConfirmAdmissionDto {
  @IsBoolean()
  agree!: boolean;
}

@ApiTags('Enquiries')
@Controller('enquiries')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class EnquiriesController {
  constructor(
    @InjectModel(EnquiryEntity.name)
    private readonly enquiryModel: Model<EnquiryDocument>,
    @InjectModel(EnquiryMessageEntity.name)
    private readonly messageModel: Model<EnquiryMessageDocument>,
    @InjectModel(OutboxEventEntity.name)
    private readonly outboxModel: Model<OutboxEventDocument>,
    @InjectModel(TutorProfileEntity.name)
    private readonly tutorModel: Model<TutorProfileDocument>,
    @InjectModel(UserEntity.name)
    private readonly userModel: Model<UserDocument>,
    @Optional()
    private readonly notifications?: NotificationsService,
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

    const parentUser = await this.userModel.findById(req.user!.sub).lean();
    const parentName = parentUser?.fullName ?? 'Parent';
    const existing = await this.enquiryModel.findOne({
      parentUserId: req.user!.sub,
      tutorId: String(tutor._id),
    });

    if (existing) {
      const isConfirmed = existing.admissionStatus === 'CONFIRMED';
      const maskedFollowup = maskContactInfo(dto.message.trim(), isConfirmed);
      await this.messageModel.create({
        enquiryId: String(existing._id),
        senderUserId: req.user!.sub,
        senderRole: UserRole.PARENT,
        senderName: parentName,
        body: maskedFollowup.text,
        wasMasked: maskedFollowup.wasMasked,
      });
      existing.subject = dto.subject;
      existing.classLevel = dto.classLevel;
      existing.arrangement = dto.arrangement;
      await existing.save();
      if (this.notifications) {
        await this.notifications.notifyUser(tutor.userId, {
          type: 'ENQUIRY_RECEIVED',
          title: `New message from ${parentName}`,
          body: `${dto.subject} (${dto.classLevel}): ${maskedFollowup.text.slice(0, 100)}`,
          link: `/messages?enquiryId=${String(existing._id)}`,
        });
      }
      return { enquiry: existing, wasMasked: maskedFollowup.wasMasked };
    }

    const maskedInitial = maskContactInfo(dto.message.trim(), false);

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
      parentName,
      tutorName: tutor.displayName,
      subject: dto.subject,
      classLevel: dto.classLevel,
      arrangement: dto.arrangement,
      message: maskedInitial.text,
      quotedFeeAmount: matchingFee?.amount ?? tutor.fees?.[0]?.amount ?? null,
      quotedFeeUnit: matchingFee?.billingUnit ?? tutor.fees?.[0]?.billingUnit ?? null,
      status: EnquiryStatus.PENDING,
      admissionStatus: 'ENQUIRY',
    });

    await this.messageModel.create({
      enquiryId: String(enquiry._id),
      senderUserId: req.user!.sub,
      senderRole: UserRole.PARENT,
      senderName: parentName,
      body: maskedInitial.text,
      wasMasked: maskedInitial.wasMasked,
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

    if (this.notifications) {
      await this.notifications.notifyUser(tutor.userId, {
        type: 'ENQUIRY_RECEIVED',
        title: `New enquiry from ${parentName}`,
        body: `${dto.subject} · ${dto.classLevel}: ${maskedInitial.text.slice(0, 100)}`,
        link: `/messages?enquiryId=${String(enquiry._id)}`,
      });
    }

    return { enquiry, wasMasked: maskedInitial.wasMasked };
  }

  @Get('my')
  @ApiOperation({ summary: 'List enquiries owned by authenticated parent or tutor' })
  async myEnquiries(@Req() req: AuthenticatedRequest) {
    const userId = req.user!.sub;
    const tutorProfile = await this.tutorModel.findOne({ userId }).lean();
    const filter = tutorProfile
      ? {
          $or: [
            { tutorUserId: userId },
            { tutorId: String(tutorProfile._id) },
            { parentUserId: userId },
          ],
        }
      : { parentUserId: userId };
    return this.enquiryModel.find(filter).sort({ updatedAt: -1, createdAt: -1 }).limit(100);
  }

  @Get('gifs')
  @ApiOperation({ summary: 'Search GIFs for admission chat (uses GIPHY_API_KEY if configured)' })
  async searchGifs(@Query('q') q?: string) {
    const query = (q ?? '').trim();
    const giphyKey = process.env.GIPHY_API_KEY?.trim();
    if (giphyKey) {
      try {
        const endpoint = query
          ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(query)}&limit=16&rating=g`
          : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(giphyKey)}&limit=16&rating=g`;
        const res = await fetch(endpoint);
        if (res.ok) {
          const data = (await res.json()) as {
            data?: {
              id: string;
              title: string;
              images?: { fixed_height_small?: { url?: string } };
            }[];
          };
          const items = (data.data ?? [])
            .map((g) => ({
              id: g.id,
              title: g.title || 'GIF',
              url: g.images?.fixed_height_small?.url ?? '',
            }))
            .filter((g) => g.url.startsWith('https://'));
          if (items.length > 0) {
            return { items, source: 'giphy' };
          }
        }
      } catch {
        // Fall back to curated GIFs
      }
    }

    const curated = [
      { id: 'gif-hi', title: 'Hello wave', url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN3Q3YmN5dG5yNmlwZWU3M3N6NWNxNWZ0cTNvYzFqdWZxMWJvbiZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3o7abB06u9bNzA8lu8/giphy.gif' },
      { id: 'gif-thumbs', title: 'Thumbs up', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif' },
      { id: 'gif-yes', title: 'Yes great', url: 'https://media.giphy.com/media/3ohzdIuqJoo8QdKlnW/giphy.gif' },
      { id: 'gif-clap', title: 'Applause bravo', url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif' },
      { id: 'gif-study', title: 'Studying books', url: 'https://media.giphy.com/media/3o7btPCcdNniyf0ArS/giphy.gif' },
      { id: 'gif-thanks', title: 'Thank you', url: 'https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/giphy.gif' },
      { id: 'gif-ok', title: 'Okay cool', url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif' },
      { id: 'gif-party', title: 'Celebrate confirmed', url: 'https://media.giphy.com/media/26u4cqiYI30juCOGY/giphy.gif' },
    ];

    const filtered = query
      ? curated.filter((g) => g.title.toLowerCase().includes(query.toLowerCase()))
      : curated;
    return { items: filtered.length ? filtered : curated, source: 'curated' };
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Get enquiry admission chat messages (parent & tutor only)' })
  async getMessages(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const enquiry = await this.enquiryModel.findById(id);
    if (!enquiry) {
      throw new NotFoundException('Enquiry not found.');
    }
    const userId = req.user!.sub;
    if (enquiry.parentUserId !== userId && enquiry.tutorUserId !== userId) {
      throw new ForbiddenException('You do not have access to this enquiry chat.');
    }
    const rawMessages = await this.messageModel
      .find({ enquiryId: String(enquiry._id) })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();
    const messages = rawMessages.map((m) => {
      if (m.senderName === 'TutorFinder System' || !m.body) return m;
      const masked = maskContactInfo(m.body, false);
      return masked.wasMasked
        ? { ...m, body: masked.text, wasMasked: true }
        : m;
    });
    const tutor = await this.tutorModel.findById(enquiry.tutorId).select('subjects').lean();
    const detectedIntent = analyzeAdmissionIntent(
      messages,
      enquiry,
      tutor?.subjects ?? [],
    );
    return { enquiry, messages, detectedIntent };
  }

  @Post(':id/messages')
  @ApiOperation({
    summary:
      'Send admission chat message (masks phone/email/links until admission is confirmed)',
  })
  async sendMessage(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: SendEnquiryMessageDto,
  ) {
    const enquiry = await this.enquiryModel.findById(id);
    if (!enquiry) {
      throw new NotFoundException('Enquiry not found.');
    }
    const userId = req.user!.sub;
    const isParent = enquiry.parentUserId === userId;
    const isTutor = enquiry.tutorUserId === userId;
    if (!isParent && !isTutor) {
      throw new ForbiddenException('You do not have access to this enquiry chat.');
    }

    const sender = await this.userModel.findById(userId).lean();
    const isConfirmed = enquiry.admissionStatus === 'CONFIRMED';
    const rawBody = (dto.body ?? '').trim();
    const stickerId = dto.stickerId?.trim() || null;
    const gifUrl = dto.gifUrl?.trim() || null;

    if (
      gifUrl &&
      !/^https:\/\/(media\d*\.giphy\.com|media\.tenor\.com)\/.+\.(gif|webp)(\?.*)?$/i.test(
        gifUrl,
      )
    ) {
      throw new BadRequestException('Only verified Giphy or Tenor GIF URLs are allowed.');
    }

    if (!rawBody && !stickerId && !gifUrl) {
      throw new NotFoundException('Message body, sticker, or GIF is required.');
    }

    const masked = rawBody
      ? maskContactInfo(rawBody, isConfirmed)
      : { text: stickerId ?? 'GIF', wasMasked: false };

    const message = await this.messageModel.create({
      enquiryId: String(enquiry._id),
      senderUserId: userId,
      senderRole: req.user!.role,
      senderName: sender?.fullName ?? (isTutor ? enquiry.tutorName : enquiry.parentName),
      body: masked.text,
      stickerId,
      gifUrl,
      wasMasked: masked.wasMasked,
    });

    if (isTutor && enquiry.status === EnquiryStatus.PENDING) {
      enquiry.status = EnquiryStatus.VIEWED;
      await enquiry.save();
    }

    if (this.notifications) {
      const recipientId = isTutor ? enquiry.parentUserId : enquiry.tutorUserId;
      const senderLabel =
        sender?.fullName ?? (isTutor ? enquiry.tutorName : enquiry.parentName);
      await this.notifications.notifyUser(recipientId, {
        type: 'MESSAGE_RECEIVED',
        title: `New message from ${senderLabel}`,
        body: masked.text.slice(0, 120),
        link: `/messages?enquiryId=${String(enquiry._id)}`,
      });
    }

    const allMessages = await this.messageModel
      .find({ enquiryId: String(enquiry._id) })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();
    const tutor = await this.tutorModel.findById(enquiry.tutorId).select('subjects').lean();
    const detectedIntent = analyzeAdmissionIntent(
      allMessages,
      enquiry,
      tutor?.subjects ?? [],
    );

    return {
      message,
      wasMasked: masked.wasMasked,
      notice: masked.wasMasked
        ? 'Sharing phone numbers, emails, addresses, or external links is prohibited. Everything must be done via TutorFinder.'
        : null,
      detectedIntent,
    };
  }

  @Post(':id/agree-batch')
  @ApiOperation({ summary: 'Record mutual tutor/guardian agreement to create & confirm a batch' })
  async agreeBatch(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: AgreeBatchDto,
  ) {
    const enquiry = await this.enquiryModel.findById(id);
    if (!enquiry) {
      throw new NotFoundException('Enquiry not found.');
    }
    const userId = req.user!.sub;
    const isTutor = enquiry.tutorUserId === userId;
    const isGuardian = enquiry.parentUserId === userId;
    if (!isTutor && !isGuardian) {
      throw new ForbiddenException('You do not own this enquiry.');
    }

    const existing = enquiry.pendingAgreement;
    const targetClassLevel =
      dto.classLevel?.trim() || existing?.classLevel || enquiry.classLevel;
    const targetSubject =
      dto.subject?.trim() || existing?.subject || enquiry.subject;
    const actorLabel = isTutor ? enquiry.tutorName : enquiry.parentName;
    const otherUserId = isTutor ? enquiry.parentUserId : enquiry.tutorUserId;
    const otherLabel = isTutor ? 'Guardian' : 'Tutor';

    if (!dto.agree) {
      enquiry.pendingAgreement = null;
      await enquiry.save();
      await this.messageModel.create({
        enquiryId: String(enquiry._id),
        senderUserId: userId,
        senderRole: req.user!.role,
        senderName: 'TutorFinder System',
        body: `${actorLabel} declined batch creation for ${targetClassLevel} (${targetSubject}).`,
        wasMasked: false,
      });
      return { enquiry, finalized: false };
    }

    const sameTarget =
      existing &&
      existing.classLevel.toLowerCase() === targetClassLevel.toLowerCase();

    const tutorAgreed = isTutor ? true : (sameTarget ? existing.tutorAgreed : false);
    const guardianAgreed = isGuardian
      ? true
      : (sameTarget ? existing.guardianAgreed : false);

    if (tutorAgreed && guardianAgreed) {
      enquiry.pendingAgreement = null;
      const finalized = await this.finalizeMutualBatchConfirmation(
        enquiry,
        userId,
        req.user!.role,
        targetClassLevel,
        targetSubject,
      );
      return { enquiry: finalized, finalized: true };
    }

    enquiry.pendingAgreement = {
      classLevel: targetClassLevel,
      subject: targetSubject,
      tutorAgreed,
      guardianAgreed,
      proposedByRole: req.user!.role,
      proposedAt: new Date(),
    };
    await enquiry.save();

    await this.messageModel.create({
      enquiryId: String(enquiry._id),
      senderUserId: userId,
      senderRole: req.user!.role,
      senderName: 'TutorFinder System',
      body: `${actorLabel} agreed to create & confirm ${targetClassLevel} (${targetSubject}). Waiting for ${otherLabel}'s agreement to finalize & reserve Seat S1.`,
      wasMasked: false,
    });

    if (this.notifications) {
      await this.notifications.notifyUser(otherUserId, {
        type: 'ADMISSION_CONFIRMED',
        title: `Batch agreement requested: ${targetClassLevel}`,
        body: `${actorLabel} agreed to create ${targetClassLevel} (${targetSubject}). Open chat to confirm your agreement.`,
        link: `/messages?enquiryId=${String(enquiry._id)}`,
      });
    }

    return { enquiry, finalized: false };
  }

  @Patch(':id/confirm-admission')
  @ApiOperation({ summary: 'Confirm admission (or additional class seat) in chat' })
  async confirmAdmission(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto?: ConfirmAdmissionDto,
  ) {
    const enquiry = await this.enquiryModel.findById(id);
    if (!enquiry) {
      throw new NotFoundException('Enquiry not found.');
    }
    const userId = req.user!.sub;
    if (enquiry.parentUserId !== userId && enquiry.tutorUserId !== userId) {
      throw new ForbiddenException('You do not own this enquiry.');
    }

    const targetClassLevel = dto?.classLevel?.trim() || enquiry.classLevel;
    const targetSubject = dto?.subject?.trim() || enquiry.subject;
    enquiry.pendingAgreement = null;
    return this.finalizeMutualBatchConfirmation(
      enquiry,
      userId,
      req.user!.role,
      targetClassLevel,
      targetSubject,
    );
  }

  private async finalizeMutualBatchConfirmation(
    enquiry: EnquiryDocument,
    userId: string,
    role: string,
    targetClassLevel: string,
    targetSubject: string,
  ) {

    enquiry.admissionStatus = 'CONFIRMED';
    enquiry.status = EnquiryStatus.ACCEPTED;
    if (!enquiry.admissionConfirmedAt) {
      enquiry.admissionConfirmedAt = new Date();
    }
    await enquiry.save();

    let bookedNote = '';
    const tutor = await this.tutorModel.findById(enquiry.tutorId);
    if (tutor) {
      const today = new Date().toISOString().slice(0, 10);
      const classKey = targetClassLevel.toLowerCase();
      const compactClassKey = classKey.replace(/\s+/g, '');
      const batches = tutor.batches ?? [];

      const batchMatchesClass = (b: { classLevel?: string; batchName: string }) => {
        const bLevel = (b.classLevel ?? '').trim().toLowerCase();
        if (bLevel) {
          return bLevel === classKey || bLevel.replace(/\s+/g, '') === compactClassKey;
        }
        if (!classKey) return false;
        const nameLower = b.batchName.toLowerCase();
        const nameCompact = nameLower.replace(/\s+/g, '');
        return nameLower.includes(classKey) || nameCompact.includes(compactClassKey);
      };

      const batchMentionsAnyClass = (b: { classLevel?: string; batchName: string }) => {
        if (b.classLevel?.trim()) return true;
        return (
          /\b(?:class|std|grade)\s*\d+\b/i.test(b.batchName) ||
          /class\d+/i.test(b.batchName) ||
          /\b(?:nursery|lkg|ukg|kg|jee|neet)\b/i.test(b.batchName) ||
          /\b(?:1[0-2]|[1-9])(?:st|nd|rd|th)\b/i.test(b.batchName)
        );
      };

      // Prefer a batch matching the student's classLevel; only fall back to truly class-agnostic batches
      const matchingBatches = [
        ...batches.filter((b) => batchMatchesClass(b)),
        ...batches.filter((b) => !batchMatchesClass(b) && !batchMentionsAnyClass(b)),
      ];

      let bookedExisting = false;
      for (const batch of matchingBatches) {
        const start = new Date(`${batch.bookingStartDate}T00:00:00.000Z`);
        const end = new Date(start);
        end.setMonth(end.getMonth() + 3);
        const endStr = Number.isNaN(end.getTime()) ? '' : end.toISOString().slice(0, 10);
        if (!endStr || today < batch.bookingStartDate || today > endStr) {
          continue;
        }

        const alreadyBooked = (batch.bookedSeats ?? []).find(
          (s) => s.parentUserId === enquiry.parentUserId,
        );
        if (alreadyBooked) {
          bookedNote = ` Seat S${alreadyBooked.seatNumber} (${batch.batchName}) is reserved.`;
          bookedExisting = true;
          break;
        }

        const taken = new Set((batch.bookedSeats ?? []).map((s) => s.seatNumber));
        const minSeat = batch.carryoverCount + 1;
        const maxSeat = batch.carryoverCount + batch.newSeatsToAdd;
        let nextSeat: number | null = null;
        for (let s = minSeat; s <= maxSeat; s++) {
          if (!taken.has(s)) {
            nextSeat = s;
            break;
          }
        }

        if (nextSeat !== null) {
          const updated = await this.tutorModel.findOneAndUpdate(
            {
              _id: enquiry.tutorId,
              batches: {
                $elemMatch: {
                  batchId: batch.batchId,
                  'bookedSeats.seatNumber': { $ne: nextSeat },
                },
              },
            },
            {
              $push: {
                'batches.$.bookedSeats': {
                  seatNumber: nextSeat,
                  parentUserId: enquiry.parentUserId,
                  studentName: enquiry.parentName,
                  bookedAt: new Date(),
                },
              },
            },
            { new: true },
          );
          if (updated) {
            bookedNote = ` Seat S${nextSeat} (${batch.batchName}) has been automatically booked.`;
            bookedExisting = true;
            if (this.notifications) {
              await this.notifications.syncTutorBatchMilestones(
                enquiry.tutorUserId,
              );
            }
            break;
          }
        }
      }

      // Smart fallback: if tutor has no batch for this class yet, auto-create a batch and reserve Seat S1
      if (!bookedExisting) {
        const autoBatchName = `${targetClassLevel} ${targetSubject} Batch`.trim();
        const newBatchId = randomUUID();
        tutor.batches.push({
          batchId: newBatchId,
          batchName: autoBatchName,
          classLevel: targetClassLevel,
          daysPerWeek: 2,
          scheduleDays: 'Timing to be finalized by tutor',
          bookingStartDate: today,
          tuitionStartDate: '',
          milestone50Notified: false,
          milestoneFullNotified: false,
          carryoverCount: 0,
          newSeatsToAdd: 5,
          bookedSeats: [
            {
              seatNumber: 1,
              parentUserId: enquiry.parentUserId,
              studentName: enquiry.parentName,
              bookedAt: new Date(),
            },
          ],
          announcements: [],
          waitlistUserIds: [],
        });
        await tutor.save();
        bookedNote = ` A new batch (${autoBatchName}) was automatically created with Seat S1 reserved — the tutor can finalize batch timings & tuition start date on their profile.`;
        if (this.notifications) {
          await this.notifications.notifyUser(enquiry.tutorUserId, {
            type: 'SEAT_BOOKED',
            title: `New ${targetClassLevel} batch auto-created (Seat S1)`,
            body: `${enquiry.parentName} confirmed admission for ${targetSubject} (${targetClassLevel}). Open your Tutor Profile to set batch days, timings & tuition start date.`,
            link: `/tutor/${enquiry.tutorId}`,
          });
        }
      }
    }

    await this.messageModel.create({
      enquiryId: String(enquiry._id),
      senderUserId: userId,
      senderRole: role,
      senderName: 'TutorFinder System',
      body: `Admission confirmed for ${targetClassLevel} (${targetSubject})!${bookedNote} All communication & scheduling must stay on TutorFinder — sharing personal contact details or addresses is prohibited.`,
      wasMasked: false,
    });

    if (this.notifications) {
      await this.notifications.notifyUser(enquiry.parentUserId, {
        type: 'ADMISSION_CONFIRMED',
        title: `Admission confirmed with ${enquiry.tutorName}`,
        body: `Confirmed for ${targetSubject} (${targetClassLevel}).${bookedNote}`,
        link: `/messages?enquiryId=${String(enquiry._id)}`,
      });
      await this.notifications.notifyUser(enquiry.tutorUserId, {
        type: 'ADMISSION_CONFIRMED',
        title: `Admission confirmed with ${enquiry.parentName}`,
        body: `Confirmed for ${targetSubject} (${targetClassLevel}).${bookedNote}`,
        link: `/messages?enquiryId=${String(enquiry._id)}`,
      });
    }

    return enquiry;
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
