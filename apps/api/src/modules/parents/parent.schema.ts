import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  BatchSize,
  ChildGender,
  TeachingArrangement,
} from '@tutorfinder/contracts';
import { Document } from 'mongoose';

@Schema({ _id: false })
export class ChildRequirementEntity {
  @Prop({ required: true, trim: true, maxlength: 80 })
  name!: string;

  @Prop({ type: Number, min: 3, max: 22 })
  age?: number;

  @Prop({ required: true, trim: true, maxlength: 160 })
  schoolName!: string;

  @Prop({
    required: true,
    enum: ChildGender,
    default: ChildGender.PREFER_NOT_TO_SAY,
  })
  gender!: ChildGender;

  @Prop({ default: true })
  okWithCoEdBatch!: boolean;

  @Prop({ required: true })
  classLevel!: string;

  @Prop({ required: true })
  board!: string;

  @Prop({ type: [String], default: [] })
  subjects!: string[];

  @Prop({ required: true, enum: BatchSize, default: BatchSize.SMALL_GROUP })
  preferredBatchSize!: BatchSize;

  @Prop({
    required: true,
    enum: TeachingArrangement,
    default: TeachingArrangement.HOME_VISIT,
  })
  preferredArrangement!: TeachingArrangement;
}

@Schema({ collection: 'parent_profiles', timestamps: true })
export class ParentProfileEntity {
  @Prop({ required: true, unique: true, index: true })
  userId!: string;

  @Prop({ required: true, trim: true, maxlength: 120 })
  fullName!: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  state?: string;

  @Prop({ trim: true })
  city?: string;

  @Prop({ trim: true })
  pincode?: string;

  @Prop({ trim: true })
  locality?: string;

  @Prop({ type: Number, default: null })
  defaultLat!: number | null;

  @Prop({ type: Number, default: null })
  defaultLng!: number | null;

  @Prop({ default: false })
  locationConsentGranted!: boolean;

  @Prop({ default: false })
  parentalConsentAccepted!: boolean;

  @Prop({ type: [ChildRequirementEntity], default: [] })
  children!: ChildRequirementEntity[];
}

export type ParentProfileDocument = ParentProfileEntity & Document;
export const ParentProfileSchema =
  SchemaFactory.createForClass(ParentProfileEntity);
