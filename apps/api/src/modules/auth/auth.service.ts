import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { UserRole } from '@tutorfinder/contracts';
import { createVerify, randomInt } from 'crypto';
import { Model } from 'mongoose';
import {
  ParentProfileDocument,
  ParentProfileEntity,
} from '../parents/parent.schema';
import { UserDocument, UserEntity } from '../users/user.schema';
import {
  FirebasePhoneAuthDto,
  ForgotPasswordDto,
  GoogleAuthDto,
  LoginDto,
  RegisterDto,
  RequestOtpDto,
  ResetPasswordDto,
  VerifyOtpDto,
} from './auth.dto';
import {
  hashPassword,
  hashToken,
  signJwt,
  verifyJwt,
  verifyPassword,
} from './crypto.util';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private firebaseCertsCache: { certs: Record<string, string>; expiresAt: number } | null = null;

  constructor(
    @InjectModel(UserEntity.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(ParentProfileEntity.name)
    private readonly parentProfileModel: Model<ParentProfileDocument>,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Clean up legacy googleId: null docs so MongoDB sparse unique index skips non-Google users
    try {
      await this.userModel.updateMany(
        { googleId: null },
        { $unset: { googleId: '' } },
      );
    } catch (err) {
      this.logger.warn(`Skipping googleId null cleanup: ${String(err)}`);
    }
  }

  private get accessSecret(): string {
    return (
      this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-only-access-secret'
    );
  }

  private get refreshSecret(): string {
    return (
      this.config.get<string>('JWT_REFRESH_SECRET') ?? 'dev-only-refresh-secret'
    );
  }

  private normalizePhone(raw: string): string {
    return raw.replace(/[^\d+]/g, '');
  }

  private issueTokens(user: UserDocument) {
    const payload = {
      sub: String(user._id),
      email: user.email ?? '',
      role: user.role,
    };
    const accessToken = signJwt(
      { ...payload, type: 'access' },
      this.accessSecret,
      7 * 24 * 60 * 60,
    );
    const refreshToken = signJwt(
      { ...payload, type: 'refresh' },
      this.refreshSecret,
      7 * 24 * 60 * 60,
    );
    return { accessToken, refreshToken };
  }

  private sanitizeUser(user: UserDocument) {
    return {
      id: String(user._id),
      fullName: user.fullName,
      email: user.email ?? null,
      phone: user.phone ?? null,
      role: user.role,
      authProvider: user.authProvider,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
    };
  }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.userModel.findOne({ email }).lean();
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const phone = dto.phone ? this.normalizePhone(dto.phone) : undefined;
    let user: UserDocument;
    try {
      user = await this.userModel.create({
        fullName: dto.fullName.trim(),
        email,
        ...(phone ? { phone } : {}),
        authProvider: 'LOCAL',
        passwordHash: hashPassword(dto.password),
        role: dto.role,
        isActive: true,
        emailVerified: false,
        phoneVerified: false,
      });
    } catch (err: unknown) {
      const mongoErr = err as { code?: number; keyPattern?: Record<string, unknown> };
      if (mongoErr?.code === 11000) {
        if (mongoErr.keyPattern?.phone) {
          throw new ConflictException('An account with this mobile number already exists.');
        }
        throw new ConflictException('An account with this email already exists.');
      }
      throw err;
    }

    if (dto.role === UserRole.PARENT) {
      await this.parentProfileModel.create({
        userId: String(user._id),
        fullName: user.fullName,
        phone,
        locality: dto.locality?.trim(),
        defaultLat: dto.defaultLat ?? null,
        defaultLng: dto.defaultLng ?? null,
        locationConsentGranted: dto.locationConsentGranted ?? false,
        parentalConsentAccepted: dto.parentalConsentAccepted ?? false,
        children: dto.children ?? [],
      });
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userModel
      .findOne({ email, isActive: true })
      .select('+passwordHash +refreshTokenHash');

    if (
      !user ||
      !user.passwordHash ||
      !verifyPassword(dto.password, user.passwordHash)
    ) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
  }

  async googleAuth(dto: GoogleAuthDto) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) {
      throw new BadRequestException(
        'Google Sign-In is not configured on this server yet (set GOOGLE_CLIENT_ID).',
      );
    }

    // Verify Google ID token via Google's tokeninfo endpoint (no extra heavy SDK)
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.idToken)}`,
    );
    if (!verifyRes.ok) {
      throw new UnauthorizedException('Invalid Google ID token.');
    }
    const profile = (await verifyRes.json()) as {
      aud?: string;
      sub?: string;
      email?: string;
      email_verified?: string;
      name?: string;
    };
    if (profile.aud !== clientId || !profile.sub || !profile.email) {
      throw new UnauthorizedException('Google token audience or email mismatch.');
    }

    const email = profile.email.toLowerCase();
    let user = await this.userModel
      .findOne({ $or: [{ googleId: profile.sub }, { email }] })
      .select('+googleId +refreshTokenHash');

    if (!user) {
      user = await this.userModel.create({
        fullName: profile.name?.trim() || email.split('@')[0],
        email,
        googleId: profile.sub,
        authProvider: 'GOOGLE',
        passwordHash: null,
        role: dto.role ?? UserRole.PARENT,
        emailVerified: profile.email_verified === 'true',
        isActive: true,
      });
    } else if (!user.googleId) {
      user.googleId = profile.sub;
      user.emailVerified = true;
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
  }

  async requestMobileOtp(dto: RequestOtpDto) {
    const phone = this.normalizePhone(dto.phone);
    if (phone.length < 10) {
      throw new BadRequestException('Please provide a valid mobile number.');
    }

    // Generate 6-digit OTP; hash before storing (never persist plaintext OTP)
    const otp = String(randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.userModel.findOneAndUpdate(
      { phone },
      {
        $set: {
          otpHash: hashToken(otp),
          otpExpiresAt: expiresAt,
        },
        $setOnInsert: {
          fullName: `User ${phone.slice(-4)}`,
          phone,
          authProvider: 'MOBILE_OTP',
          role: UserRole.PARENT,
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    const smsProvider = this.config.get<string>('SMS_PROVIDER');
    if (!smsProvider) {
      this.logger.warn(
        'SMS_PROVIDER not configured; OTP generated and hashed (never logged in plaintext).',
      );
    }

    const isNonProd =
      this.config.get<string>('NODE_ENV', 'development') !== 'production';
    return {
      sent: true,
      expiresInSeconds: 300,
      ...(isNonProd && !smsProvider
        ? { devNote: 'Configure SMS_PROVIDER to deliver real SMS OTPs.' }
        : {}),
    };
  }

  async verifyMobileOtp(dto: VerifyOtpDto) {
    const phone = this.normalizePhone(dto.phone);
    const user = await this.userModel
      .findOne({ phone, isActive: true })
      .select('+otpHash +otpExpiresAt +refreshTokenHash');

    if (
      !user ||
      !user.otpHash ||
      !user.otpExpiresAt ||
      user.otpExpiresAt.getTime() < Date.now() ||
      user.otpHash !== hashToken(dto.otp)
    ) {
      throw new UnauthorizedException('Invalid or expired OTP.');
    }

    user.phoneVerified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    if (dto.fullName?.trim()) {
      user.fullName = dto.fullName.trim();
    }
    if (dto.role) {
      user.role = dto.role;
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
  }

  private async getFirebaseCerts(): Promise<Record<string, string>> {
    if (this.firebaseCertsCache && this.firebaseCertsCache.expiresAt > Date.now()) {
      return this.firebaseCertsCache.certs;
    }
    const res = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    );
    if (!res.ok) {
      throw new UnauthorizedException('Unable to fetch Firebase verification certificates.');
    }
    const certs = (await res.json()) as Record<string, string>;
    const cc = res.headers.get('cache-control') ?? '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/);
    const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
    this.firebaseCertsCache = { certs, expiresAt: Date.now() + ttlMs };
    return certs;
  }

  private async verifyFirebaseToken(idToken: string): Promise<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    phone_number?: string;
  }> {
    const projectId = this.config.get<string>('FIREBASE_PROJECT_ID')?.trim();
    if (!projectId) {
      throw new BadRequestException(
        'Firebase Auth is not configured on this server yet (set FIREBASE_PROJECT_ID).',
      );
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Invalid Firebase ID token format.');
    }
    const [headerB64, payloadB64, sigB64] = parts;
    const decodeJson = <T>(seg: string): T => {
      const padded = seg.replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
    };

    let header: { alg?: string; kid?: string };
    let payload: {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
      phone_number?: string;
    };
    try {
      header = decodeJson(headerB64);
      payload = decodeJson(payloadB64);
    } catch {
      throw new UnauthorizedException('Malformed Firebase ID token.');
    }

    if (header.alg !== 'RS256' || !header.kid) {
      throw new UnauthorizedException('Unsupported Firebase token algorithm.');
    }
    const certs = await this.getFirebaseCerts();
    const cert = certs[header.kid];
    if (!cert) {
      throw new UnauthorizedException('Firebase signing key not found.');
    }

    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    const sigBuf = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    if (!verifier.verify(cert, sigBuf)) {
      throw new UnauthorizedException('Invalid Firebase token signature.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      !payload.exp ||
      payload.exp < nowSec ||
      !payload.iat ||
      payload.iat > nowSec + 300
    ) {
      throw new UnauthorizedException('Firebase token claims validation failed.');
    }

    return payload;
  }

  async firebaseGoogleAuth(dto: GoogleAuthDto) {
    const payload = await this.verifyFirebaseToken(dto.idToken);
    if (!payload.email || !payload.sub) {
      throw new UnauthorizedException('Google account email is required.');
    }

    const email = payload.email.toLowerCase();
    let user = await this.userModel
      .findOne({ $or: [{ googleId: payload.sub }, { email }] })
      .select('+googleId +refreshTokenHash');

    if (!user) {
      user = await this.userModel.create({
        fullName: payload.name?.trim() || email.split('@')[0],
        email,
        googleId: payload.sub,
        authProvider: 'GOOGLE',
        passwordHash: null,
        role: dto.role ?? UserRole.PARENT,
        emailVerified: Boolean(payload.email_verified),
        isActive: true,
      });
    } else if (!user.googleId) {
      user.googleId = payload.sub;
      user.emailVerified = true;
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
  }

  async firebasePhoneAuth(dto: FirebasePhoneAuthDto) {
    const payload = await this.verifyFirebaseToken(dto.idToken);
    if (!payload.phone_number) {
      throw new UnauthorizedException('Firebase Phone token missing phone number.');
    }

    const phone = this.normalizePhone(payload.phone_number);
    let user = await this.userModel
      .findOne({ phone, isActive: true })
      .select('+refreshTokenHash');

    if (!user) {
      user = await this.userModel.create({
        fullName: dto.fullName?.trim() || `User ${phone.slice(-4)}`,
        phone,
        authProvider: 'MOBILE_OTP',
        role: dto.role ?? UserRole.PARENT,
        phoneVerified: true,
        isActive: true,
      });
    } else {
      user.phoneVerified = true;
      if (dto.fullName?.trim() && user.fullName.startsWith('User ')) {
        user.fullName = dto.fullName.trim();
      }
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const phone = this.normalizePhone(dto.phone);
    const user = await this.userModel
      .findOne({ email, isActive: true })
      .select('+resetTokenHash +resetTokenExpiresAt');

    if (!user || !user.phone || this.normalizePhone(user.phone) !== phone) {
      throw new UnauthorizedException(
        'Email and registered mobile number do not match any active account.',
      );
    }

    const code = String(randomInt(100000, 999999));
    user.resetTokenHash = hashToken(code);
    user.resetTokenExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    return {
      verified: true,
      expiresInSeconds: 600,
      recoveryCode: code,
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userModel
      .findOne({ email, isActive: true })
      .select('+resetTokenHash +resetTokenExpiresAt +passwordHash +refreshTokenHash');

    if (
      !user ||
      !user.resetTokenHash ||
      !user.resetTokenExpiresAt ||
      user.resetTokenExpiresAt.getTime() < Date.now() ||
      user.resetTokenHash !== hashToken(dto.recoveryCode.trim())
    ) {
      throw new UnauthorizedException('Invalid or expired recovery code.');
    }

    user.passwordHash = hashPassword(dto.newPassword);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    user.refreshTokenHash = null;
    await user.save();

    return { reset: true };
  }

  async refresh(refreshToken: string) {
    const payload = verifyJwt(refreshToken, this.refreshSecret);
    if (!payload || payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const user = await this.userModel
      .findById(payload.sub)
      .select('+refreshTokenHash');
    if (
      !user ||
      !user.isActive ||
      !user.refreshTokenHash ||
      user.refreshTokenHash !== hashToken(refreshToken)
    ) {
      throw new UnauthorizedException('Refresh token has been revoked.');
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
  }

  async logout(userId: string) {
    await this.userModel.findByIdAndUpdate(userId, { refreshTokenHash: null });
    return { loggedOut: true };
  }

  async getMe(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Account not found.');
    }
    return this.sanitizeUser(user);
  }
}
