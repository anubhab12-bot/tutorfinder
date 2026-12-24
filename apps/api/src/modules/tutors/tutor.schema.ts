import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  BatchGenderMode,
  BatchSize,
  TeachingArrangement,
  TutorCommitment,
  TutorOccupation,
  TutorProfileStatus,
} from '@tutorfinder/contracts';
import { Document } from 'mongoose';

@Schema({ _id: false })
export class GeoPoint {
  @Prop({ type: String, enum: ['Point'], required: true, default: 'Point' })
  type!: 'Point';

  @Prop({ type: [Number], required: true })
  coordinates!: [number, number]; // [longitude, latitude]
}

@Schema({ _id: false })
export class TutorFeeEntry {
  @Prop({ required: true })
  subject!: string;

  @Prop({ required: true })
  classLevel!: string;

  @Prop({ required: true, enum: TeachingArrangement })
  arrangement!: TeachingArrangement;

  @Prop({ required: true, min: 0 })
  amount!: number;

  @Prop({ default: 'INR' })
  currency!: string;

  @Prop({ enum: ['HOURLY', 'MONTHLY', 'PER_SESSION'], default: 'MONTHLY' })
  billingUnit!: 'HOURLY' | 'MONTHLY' | 'PER_SESSION';

  @Prop({ default: () => new Date() })
  effectiveFrom!: Date;

  @Prop({ default: true })
  isActive!: boolean;
}

@Schema({ collection: 'tutor_profiles', timestamps: true })
export class TutorProfileEntity {
  @Prop({ required: true, unique: true, index: true })
  userId!: string;

  @Prop({ required: true, trim: true, maxlength: 120 })
  displayName!: string;

  @Prop({ default: '', maxlength: 1500 })
  bio!: string;

  @Prop({ default: '', trim: true, maxlength: 200 })
  schooling!: string;

  @Prop({ type: [String], default: [] })
  qualifications!: string[];

  @Prop({ enum: TutorCommitment, default: TutorCommitment.FULL_TIME })
  commitment!: TutorCommitment;

  @Prop({ type: String, enum: TutorOccupation, default: null })
  partTimeOccupation?: TutorOccupation | null;

  @Prop({ default: '', trim: true, maxlength: 120 })
  customJobTitle!: string;

  @Prop({ default: '', trim: true, maxlength: 500000 })
  profilePhotoUrl!: string;

  @Prop({ default: 0, min: 0, max: 60 })
  yearsExperience!: number;

  @Prop({ type: [String], default: [], index: true })
  subjects!: string[];

  @Prop({ type: [String], default: [], index: true })
  classes!: string[];

  @Prop({ type: [String], default: [] })
  boards!: string[];

  @Prop({ type: [String], default: ['English'] })
  languages!: string[];

  @Prop({ type: [String], enum: TeachingArrangement, default: [TeachingArrangement.HOME_VISIT] })
  arrangements!: TeachingArrangement[];

  @Prop({ type: [String], enum: BatchSize, default: [BatchSize.SMALL_GROUP] })
  batchSizes!: BatchSize[];

  @Prop({ enum: BatchGenderMode, default: BatchGenderMode.CO_ED })
  batchGenderMode!: BatchGenderMode;

  @Prop({ type: [String], default: [] })
  availableTimeSlots!: string[];

  @Prop({ type: [TutorFeeEntry], default: [] })
  fees!: TutorFeeEntry[];

  @Prop({ default: '' })
  areaLabel!: string;

  @Prop({ default: 5, min: 1, max: 30 })
  serviceRadiusKm!: number;

  // Approximate public location ONLY — never expose raw home address
  @Prop({ type: GeoPoint, required: true })
  publicApproxLocation!: GeoPoint;

  // Private base location (select: false — never serialized publicly)
  @Prop({ type: GeoPoint, select: false })
  privateLocation?: GeoPoint;

  @Prop({ type: [String], default: [] })
  availableDays!: string[];

  @Prop({ default: true })
  isAcceptingStudents!: boolean;

  @Prop({ default: false })
  isPublished!: boolean;

  @Prop({ default: false })
  phoneOptIn!: boolean;

  @Prop({
    required: true,
    enum: TutorProfileStatus,
    default: TutorProfileStatus.DRAFT,
    index: true,
  })
  status!: TutorProfileStatus;

  @Prop({ default: '' })
  reviewRemarks!: string;

  @Prop({ default: 0 })
  ratingCount!: number;

  @Prop({ default: 0 })
  ratingAverage!: number;
}

export type TutorProfileDocument = TutorProfileEntity & Document;
export const TutorProfileSchema = SchemaFactory.createForClass(TutorProfileEntity);
TutorProfileSchema.index({ publicApproxLocation: '2dsphere' });
TutorProfileSchema.index({ status: 1, isPublished: 1, isAcceptingStudents: 1 });
