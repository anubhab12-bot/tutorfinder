import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CommunityCategory, UserRole } from '@tutorfinder/contracts';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Request } from 'express';
import { Model } from 'mongoose';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/auth.guards';
import { JwtPayload, verifyJwt } from '../auth/crypto.util';
import {
  CommunityDocument,
  CommunityEntity,
  CommunityMessageDocument,
  CommunityMessageEntity,
  CommunityPostDocument,
  CommunityPostEntity,
} from './community.schema';

class CreateCommunityDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  name!: string;

  @IsEnum(CommunityCategory)
  category!: CommunityCategory;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  schoolName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  locality?: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string;

  @IsOptional()
  @IsIn(['GUARDIAN', 'TUTOR'])
  audience?: 'GUARDIAN' | 'TUTOR';

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

class CreatePostDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1200)
  body!: string;

  @IsOptional()
  @IsEnum(['REFERRAL', 'DISCUSSION', 'QUESTION', 'FEEDBACK'])
  postType?: 'REFERRAL' | 'DISCUSSION' | 'QUESTION' | 'FEEDBACK';
}

class SendMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text!: string;
}

class VotePostDto {
  @IsEnum(['UP', 'DOWN'])
  direction!: 'UP' | 'DOWN';
}

class AddCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(800)
  body!: string;
}

@ApiTags('Community')
@Controller('community')
export class CommunityController {
  constructor(
    @InjectModel(CommunityEntity.name)
    private readonly communityModel: Model<CommunityDocument>,
    @InjectModel(CommunityPostEntity.name)
    private readonly postModel: Model<CommunityPostDocument>,
    @InjectModel(CommunityMessageEntity.name)
    private readonly messageModel: Model<CommunityMessageDocument>,
    private readonly config: ConfigService,
  ) {}

  private extractOptionalUser(req: Request): JwtPayload | null {
    const authHeader = req.headers?.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    if (!token) return null;
    const secret =
      this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-only-access-secret';
    const payload = verifyJwt(token, secret);
    return payload && payload.type === 'access' ? payload : null;
  }

  private assertAudienceAccess(
    communityAudience: 'GUARDIAN' | 'TUTOR' | undefined,
    role?: string,
  ): void {
    const effective = communityAudience ?? 'GUARDIAN';
    if (role === UserRole.TUTOR && effective !== 'TUTOR') {
      throw new ForbiddenException(
        'Tutors can only access Tutors communities.',
      );
    }
    if (role === UserRole.PARENT && effective !== 'GUARDIAN') {
      throw new ForbiddenException(
        'Parents and students can only access Students & Guardians communities.',
      );
    }
  }

  @Get('posts/all')
  @ApiOperation({ summary: 'List latest posts across all public communities' })
  listAllPosts() {
    return this.postModel.find().sort({ createdAt: -1 }).limit(100).lean();
  }

  @Get()
  @ApiOperation({ summary: 'List communities with optional category and audience filter' })
  async list(
    @Req() req: Request,
    @Query('category') category?: CommunityCategory,
    @Query('audience') audience?: 'GUARDIAN' | 'TUTOR',
  ) {
    const caller = this.extractOptionalUser(req);
    const effectiveAudience =
      caller?.role === UserRole.TUTOR
        ? 'TUTOR'
        : caller?.role === UserRole.PARENT
          ? 'GUARDIAN'
          : audience;
    const filter: Record<string, unknown> = { isPublic: true };
    if (category) filter.category = category;
    if (effectiveAudience === 'TUTOR') {
      filter.audience = 'TUTOR';
    } else if (effectiveAudience === 'GUARDIAN') {
      filter.$or = [{ audience: 'GUARDIAN' }, { audience: { $exists: false } }];
    }
    const docs = await this.communityModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return docs.map((d) => ({
      id: String(d._id),
      name: d.name,
      category: d.category,
      audience: d.audience ?? 'GUARDIAN',
      schoolName: d.schoolName,
      locality: d.locality,
      description: d.description,
      memberCount: d.memberUserIds?.length ?? 0,
      isPublic: d.isPublic,
    }));
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a guardian or tutor community group' })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateCommunityDto,
  ) {
    const audience =
      req.user?.role === UserRole.TUTOR
        ? 'TUTOR'
        : req.user?.role === UserRole.PARENT
          ? 'GUARDIAN'
          : (dto.audience ?? 'GUARDIAN');
    return this.communityModel.create({
      name: dto.name.trim(),
      category: dto.category,
      audience,
      schoolName: dto.schoolName?.trim() ?? '',
      locality: dto.locality?.trim() ?? '',
      description: dto.description?.trim() ?? '',
      createdByUserId: req.user!.sub,
      memberUserIds: [req.user!.sub],
      isPublic: dto.isPublic ?? true,
    });
  }

  @Post(':id/join')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Join a community' })
  async join(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const existing = await this.communityModel.findById(id).lean();
    if (!existing) throw new NotFoundException('Community not found.');
    this.assertAudienceAccess(existing.audience, req.user?.role);
    const doc = await this.communityModel.findByIdAndUpdate(
      id,
      { $addToSet: { memberUserIds: req.user!.sub } },
      { new: true },
    );
    if (!doc) throw new NotFoundException('Community not found.');
    return { id: String(doc._id), memberCount: doc.memberUserIds.length };
  }

  @Get(':id/posts')
  @ApiOperation({ summary: 'List discussion posts in a community' })
  async listPosts(@Req() req: Request, @Param('id') id: string) {
    const community = await this.communityModel.findById(id).lean();
    if (!community) throw new NotFoundException('Community not found.');
    const caller = this.extractOptionalUser(req);
    this.assertAudienceAccess(community.audience, caller?.role);
    return this.postModel
      .find({ communityId: id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
  }

  @Post(':id/posts')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a referral or discussion post inside a community' })
  async createPost(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: CreatePostDto,
  ) {
    const community = await this.communityModel.findById(id).lean();
    if (!community) throw new NotFoundException('Community not found.');
    this.assertAudienceAccess(community.audience, req.user?.role);
    return this.postModel.create({
      communityId: id,
      authorUserId: req.user!.sub,
      authorName: req.user!.email ? req.user!.email.split('@')[0] : 'Guardian',
      body: dto.body.trim(),
      postType: dto.postType ?? 'DISCUSSION',
    });
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'List group chat messages in a community' })
  async listMessages(@Req() req: Request, @Param('id') id: string) {
    const community = await this.communityModel.findById(id).lean();
    if (!community) throw new NotFoundException('Community not found.');
    const caller = this.extractOptionalUser(req);
    this.assertAudienceAccess(community.audience, caller?.role);
    return this.messageModel
      .find({ communityId: id })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();
  }

  @Post(':id/messages')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send a group chat message in a community' })
  async sendMessage(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ) {
    const community = await this.communityModel.findById(id).lean();
    if (!community) throw new NotFoundException('Community not found.');
    return this.messageModel.create({
      communityId: id,
      senderUserId: req.user!.sub,
      senderName: req.user!.email ? req.user!.email.split('@')[0] : 'Guardian',
      text: dto.text.trim(),
    });
  }

  @Post('posts/:postId/vote')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upvote or downvote a community post (Reddit-style toggle)' })
  async votePost(
    @Req() req: AuthenticatedRequest,
    @Param('postId') postId: string,
    @Body() dto: VotePostDto,
  ) {
    const post = await this.postModel.findById(postId);
    if (!post) throw new NotFoundException('Post not found.');

    const uid = req.user!.sub;
    const up = new Set(post.upvotedBy ?? []);
    const down = new Set(post.downvotedBy ?? []);

    if (dto.direction === 'UP') {
      down.delete(uid);
      up.has(uid) ? up.delete(uid) : up.add(uid);
    } else {
      up.delete(uid);
      down.has(uid) ? down.delete(uid) : down.add(uid);
    }

    post.upvotedBy = Array.from(up);
    post.downvotedBy = Array.from(down);
    post.score = post.upvotedBy.length - post.downvotedBy.length;
    await post.save();
    return { id: String(post._id), score: post.score };
  }

  @Post('posts/:postId/comments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a threaded comment/reply to a community post' })
  async addComment(
    @Req() req: AuthenticatedRequest,
    @Param('postId') postId: string,
    @Body() dto: AddCommentDto,
  ) {
    const post = await this.postModel.findById(postId);
    if (!post) throw new NotFoundException('Post not found.');

    const comment = {
      id: `${Date.now()}`,
      authorUserId: req.user!.sub,
      authorName: req.user!.email ? req.user!.email.split('@')[0] : 'Guardian',
      body: dto.body.trim(),
      createdAt: new Date(),
    };
    post.comments.push(comment);
    await post.save();
    return comment;
  }
}
