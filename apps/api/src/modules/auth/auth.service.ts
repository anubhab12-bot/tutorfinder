import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { UserDocument, UserEntity } from '../users/user.schema';
import { LoginDto, RegisterDto } from './auth.dto';
import {
  hashPassword,
  hashToken,
  signJwt,
  verifyJwt,
  verifyPassword,
} from './crypto.util';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(UserEntity.name) private readonly userModel: Model<UserDocument>,
    private readonly config: ConfigService,
  ) {}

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

  private issueTokens(user: UserDocument) {
    const payload = {
      sub: String(user._id),
      email: user.email,
      role: user.role,
    };
    const accessToken = signJwt(
      { ...payload, type: 'access' },
      this.accessSecret,
      15 * 60,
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
      email: user.email,
      phone: user.phone ?? null,
      role: user.role,
      emailVerified: user.emailVerified,
    };
  }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.userModel.findOne({ email }).lean();
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const user = await this.userModel.create({
      fullName: dto.fullName.trim(),
      email,
      phone: dto.phone?.trim() || undefined,
      passwordHash: hashPassword(dto.password),
      role: dto.role,
      isActive: true,
      emailVerified: false,
    });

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

    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const tokens = this.issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return { user: this.sanitizeUser(user), ...tokens };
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
