import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CommunityCategory } from '@tutorfinder/contracts';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Model } from 'mongoose';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/auth.guards';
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
  ) {}

  @Get('posts/all')
  @ApiOperation({ summary: 'List latest posts across all public communities' })
  listAllPosts() {
    return this.postModel.find().sort({ createdAt: -1 }).limit(100).lean();
  }

  @Get()
  @ApiOperation({ summary: 'List guardian communities with optional category filter' })
  async list(@Query('category') category?: CommunityCategory) {
    const filter: Record<string, unknown> = { isPublic: true };
    if (category) filter.category = category;
    const docs = await this.communityModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return docs.map((d) => ({
      id: String(d._id),
      name: d.name,
      category: d.category,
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
  @ApiOperation({ summary: 'Create a guardian community group' })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateCommunityDto,
  ) {
    return this.communityModel.create({
      name: dto.name.trim(),
      category: dto.category,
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
  @ApiOperation({ summary: 'Join a guardian community' })
  async join(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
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
  listPosts(@Param('id') id: string) {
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
  listMessages(@Param('id') id: string) {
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
}
