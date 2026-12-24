import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type NotificationType =
  | 'ENQUIRY_RECEIVED'
  | 'MESSAGE_RECEIVED'
  | 'ADMISSION_CONFIRMED'
  | 'SEAT_BOOKED'
  | 'BATCH_50_PERCENT'
  | 'BATCH_FULL'
  | 'BATCH_ANNOUNCEMENT'
  | 'WAITLIST_SEAT_OPEN'
  | 'TUITION_START_ANNOUNCED';

@Schema({ collection: 'notifications', timestamps: true })
export class NotificationEntity {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true })
  type!: NotificationType;

  @Prop({ required: true, trim: true, maxlength: 140 })
  title!: string;

  @Prop({ required: true, trim: true, maxlength: 400 })
  body!: string;

  @Prop({ default: '/messages' })
  link!: string;

  @Prop({ default: false, index: true })
  read!: boolean;
}

export type NotificationDocument = NotificationEntity & Document;
export const NotificationSchema =
  SchemaFactory.createForClass(NotificationEntity);
NotificationSchema.index({ userId: 1, createdAt: -1 });

@Schema({ _id: false })
export class PushKeysEntity {
  @Prop({ required: true })
  p256dh!: string;

  @Prop({ required: true })
  auth!: string;
}

@Schema({ collection: 'push_subscriptions', timestamps: true })
export class PushSubscriptionEntity {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true, unique: true })
  endpoint!: string;

  @Prop({ type: PushKeysEntity, required: true })
  keys!: PushKeysEntity;

  @Prop({ default: '' })
  userAgent!: string;
}

export type PushSubscriptionDocument = PushSubscriptionEntity & Document;
export const PushSubscriptionSchema = SchemaFactory.createForClass(
  PushSubscriptionEntity,
);
