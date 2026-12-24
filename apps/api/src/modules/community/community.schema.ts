import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { CommunityCategory } from '@tutorfinder/contracts';
import { Document } from 'mongoose';

@Schema({ collection: 'communities', timestamps: true })
export class CommunityEntity {
  @Prop({ required: true, trim: true, maxlength: 120 })
  name!: string;

  @Prop({ required: true, enum: CommunityCategory })
  category!: CommunityCategory;

  @Prop({ trim: true, maxlength: 160, default: '' })
  schoolName!: string;

  @Prop({ trim: true, maxlength: 120, default: '' })
  locality!: string;

  @Prop({ trim: true, maxlength: 600, default: '' })
  description!: string;

  @Prop({ required: true, index: true })
  createdByUserId!: string;

  @Prop({ type: [String], default: [] })
  memberUserIds!: string[];

  @Prop({ enum: ['GUARDIAN', 'TUTOR'], default: 'GUARDIAN', index: true })
  audience!: 'GUARDIAN' | 'TUTOR';

  @Prop({ default: true })
  isPublic!: boolean;
}

export type CommunityDocument = CommunityEntity & Document;
export const CommunitySchema = SchemaFactory.createForClass(CommunityEntity);
CommunitySchema.index({ category: 1, createdAt: -1 });

@Schema({ _id: false })
export class CommunityCommentEntity {
  @Prop({ required: true })
  id!: string;

  @Prop({ required: true })
  authorUserId!: string;

  @Prop({ required: true, trim: true, maxlength: 120 })
  authorName!: string;

  @Prop({ required: true, trim: true, maxlength: 800 })
  body!: string;

  @Prop({ default: () => new Date() })
  createdAt!: Date;
}

@Schema({ collection: 'community_posts', timestamps: true })
export class CommunityPostEntity {
  @Prop({ required: true, index: true })
  communityId!: string;

  @Prop({ required: true })
  authorUserId!: string;

  @Prop({ required: true, trim: true, maxlength: 120 })
  authorName!: string;

  @Prop({ required: true, trim: true, maxlength: 1200 })
  body!: string;

  @Prop({
    enum: ['REFERRAL', 'DISCUSSION', 'QUESTION', 'FEEDBACK'],
    default: 'DISCUSSION',
  })
  postType!: 'REFERRAL' | 'DISCUSSION' | 'QUESTION' | 'FEEDBACK';

  @Prop({ type: [String], default: [] })
  upvotedBy!: string[];

  @Prop({ type: [String], default: [] })
  downvotedBy!: string[];

  @Prop({ default: 0, index: true })
  score!: number;

  @Prop({ type: [CommunityCommentEntity], default: [] })
  comments!: CommunityCommentEntity[];

  @Prop({ default: 0 })
  reportCount!: number;
}

export type CommunityPostDocument = CommunityPostEntity & Document;
export const CommunityPostSchema =
  SchemaFactory.createForClass(CommunityPostEntity);
CommunityPostSchema.index({ communityId: 1, createdAt: -1 });

@Schema({ collection: 'community_messages', timestamps: true })
export class CommunityMessageEntity {
  @Prop({ required: true, index: true })
  communityId!: string;

  @Prop({ required: true })
  senderUserId!: string;

  @Prop({ required: true, trim: true, maxlength: 120 })
  senderName!: string;

  @Prop({ required: true, trim: true, maxlength: 1000 })
  text!: string;
}

export type CommunityMessageDocument = CommunityMessageEntity & Document;
export const CommunityMessageSchema = SchemaFactory.createForClass(
  CommunityMessageEntity,
);
CommunityMessageSchema.index({ communityId: 1, createdAt: 1 });
