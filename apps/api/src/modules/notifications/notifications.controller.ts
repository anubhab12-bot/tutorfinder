import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, ValidateNested } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/auth.guards';
import { NotificationsService } from './notifications.service';

class PushKeysDto {
  @IsString()
  p256dh!: string;

  @IsString()
  auth!: string;
}

class SubscribePushDto {
  @IsString()
  endpoint!: string;

  @ValidateNested()
  @Type(() => PushKeysDto)
  keys!: PushKeysDto;

  @IsOptional()
  @IsString()
  userAgent?: string;
}

class UnsubscribePushDto {
  @IsString()
  endpoint!: string;
}

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'Return VAPID public key for free Web Push subscriptions' })
  async getVapidPublicKey() {
    return { publicKey: await this.notifications.getPublicKey() };
  }

  @Post('subscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save browser/mobile Web Push subscription' })
  async subscribe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SubscribePushDto,
  ) {
    await this.notifications.saveSubscription(
      req.user!.sub,
      dto.endpoint,
      dto.keys,
      dto.userAgent ?? '',
    );
    return { subscribed: true };
  }

  @Post('unsubscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove browser/mobile Web Push subscription' })
  async unsubscribe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UnsubscribePushDto,
  ) {
    await this.notifications.removeSubscription(req.user!.sub, dto.endpoint);
    return { subscribed: false };
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List notifications for authenticated user' })
  myNotifications(@Req() req: AuthenticatedRequest) {
    return this.notifications.listForUser(req.user!.sub);
  }

  @Patch('read-all')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@Req() req: AuthenticatedRequest) {
    return this.notifications.markAllRead(req.user!.sub);
  }

  @Patch(':id/read')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark single notification as read' })
  markRead(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.notifications.markRead(req.user!.sub, id);
  }
}
