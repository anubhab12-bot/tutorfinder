import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { EnquiryStatus, TeachingArrangement } from '@tutorfinder/contracts';
import { Document } from 'mongoose';

@Schema({ collection: 'enquiries', timestamps: true })
export class EnquiryEntity {
  @Prop({ required: true, index: true })
  parentUserId!: string;

  @Prop({ required: true, index: true })
  tutorId!: string;

  @Prop({ required: true, index: true })
  tutorUserId!: string;

  @Prop({ default: 'Parent' })
  parentName!: string;

  @Prop({ default: 'Tutor' })
  tutorName!: string;

  @Prop({ required: true })
  subject!: string;

  @Prop({ required: true })
  classLevel!: string;

  @Prop({ required: true, enum: TeachingArrangement })
  arrangement!: TeachingArrangement;

  @Prop({ required: true, maxlength: 1000 })
  message!: string;

  // Fee snapshot protects agreed terms from later public fee edits (BR-006)
  @Prop({ type: Number, default: null })
  quotedFeeAmount!: number | null;

  @Prop({ type: String, default: null })
  quotedFeeUnit!: string | null;

  @Prop({
    required: true,
    enum: EnquiryStatus,
    default: EnquiryStatus.PENDING,
    index: true,
  })
  status!: EnquiryStatus;

  @Prop({ default: '' })
  tutorResponse!: string;

  @Prop({ enum: ['ENQUIRY', 'CONFIRMED'], default: 'ENQUIRY', index: true })
  admissionStatus!: 'ENQUIRY' | 'CONFIRMED';

  @Prop({ type: Date, default: null })
  admissionConfirmedAt?: Date | null;

  @Prop({
    type: {
      classLevel: { type: String, required: true },
      subject: { type: String, required: true },
      tutorAgreed: { type: Boolean, default: false },
      guardianAgreed: { type: Boolean, default: false },
      proposedByRole: { type: String, required: true },
      proposedAt: { type: Date, default: Date.now },
    },
    default: null,
  })
  pendingAgreement?: {
    classLevel: string;
    subject: string;
    tutorAgreed: boolean;
    guardianAgreed: boolean;
    proposedByRole: string;
    proposedAt: Date;
  } | null;
}

export type EnquiryDocument = EnquiryEntity & Document;
export const EnquirySchema = SchemaFactory.createForClass(EnquiryEntity);
EnquirySchema.index({ parentUserId: 1, createdAt: -1 });
EnquirySchema.index({ tutorUserId: 1, status: 1, createdAt: -1 });

@Schema({ collection: 'enquiry_messages', timestamps: true })
export class EnquiryMessageEntity {
  @Prop({ required: true, index: true })
  enquiryId!: string;

  @Prop({ required: true })
  senderUserId!: string;

  @Prop({ required: true })
  senderRole!: string;

  @Prop({ required: true })
  senderName!: string;

  @Prop({ required: true, maxlength: 1500 })
  body!: string;

  @Prop({ type: String, default: null })
  stickerId?: string | null;

  @Prop({ type: String, default: null })
  gifUrl?: string | null;

  @Prop({ default: false })
  wasMasked!: boolean;
}

export type EnquiryMessageDocument = EnquiryMessageEntity & Document;
export const EnquiryMessageSchema =
  SchemaFactory.createForClass(EnquiryMessageEntity);
EnquiryMessageSchema.index({ enquiryId: 1, createdAt: 1 });

@Schema({ collection: 'audit_logs', timestamps: true })
export class AuditLogEntity {
  @Prop({ required: true, index: true })
  actorUserId!: string;

  @Prop({ required: true })
  action!: string;

  @Prop({ required: true })
  targetType!: string;

  @Prop({ required: true, index: true })
  targetId!: string;

  @Prop({ type: String, default: '' })
  remarks!: string;
}

export type AuditLogDocument = AuditLogEntity & Document;
export const AuditLogSchema = SchemaFactory.createForClass(AuditLogEntity);

@Schema({ collection: 'outbox_events', timestamps: true })
export class OutboxEventEntity {
  @Prop({ required: true, unique: true })
  eventId!: string;

  @Prop({ required: true })
  eventType!: string;

  @Prop({ required: true, default: 1 })
  eventVersion!: number;

  @Prop({ required: true })
  aggregateId!: string;

  @Prop({ type: Object, required: true })
  payload!: Record<string, unknown>;

  @Prop({ enum: ['PENDING', 'PUBLISHED', 'FAILED'], default: 'PENDING', index: true })
  status!: 'PENDING' | 'PUBLISHED' | 'FAILED';
}

export type OutboxEventDocument = OutboxEventEntity & Document;
export const OutboxEventSchema = SchemaFactory.createForClass(OutboxEventEntity);
