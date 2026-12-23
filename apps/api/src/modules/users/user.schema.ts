import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { UserRole } from '@tutorfinder/contracts';
import { Document } from 'mongoose';

@Schema({ collection: 'users', timestamps: true })
export class UserEntity {
  @Prop({ required: true, trim: true, maxlength: 120 })
  fullName!: string;

  @Prop({ lowercase: true, trim: true, sparse: true })
  email?: string;

  @Prop({ trim: true, sparse: true })
  phone?: string;

  @Prop({ type: String, default: null, select: false })
  googleId?: string | null;

  @Prop({ enum: ['LOCAL', 'GOOGLE', 'MOBILE_OTP'], default: 'LOCAL' })
  authProvider!: 'LOCAL' | 'GOOGLE' | 'MOBILE_OTP';

  @Prop({ type: String, default: null, select: false })
  passwordHash!: string | null;

  @Prop({ required: true, enum: UserRole, default: UserRole.PARENT })
  role!: UserRole;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: false })
  emailVerified!: boolean;

  @Prop({ default: false })
  phoneVerified!: boolean;

  @Prop({ type: String, default: null, select: false })
  otpHash!: string | null;

  @Prop({ type: Date, default: null, select: false })
  otpExpiresAt!: Date | null;

  @Prop({ type: String, default: null, select: false })
  refreshTokenHash!: string | null;
}

export type UserDocument = UserEntity & Document;
export const UserSchema = SchemaFactory.createForClass(UserEntity);
UserSchema.index({ email: 1 }, { unique: true, sparse: true });
UserSchema.index({ phone: 1 }, { unique: true, sparse: true });
UserSchema.index({ googleId: 1 }, { unique: true, sparse: true });
