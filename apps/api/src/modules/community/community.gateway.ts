import { Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Model } from 'mongoose';
import { Server, Socket } from 'socket.io';
import {
  CommunityMessageDocument,
  CommunityMessageEntity,
} from './community.schema';

interface JoinRoomPayload {
  communityId: string;
}

interface SendMessagePayload {
  communityId: string;
  senderName: string;
  text: string;
}

@WebSocketGateway({
  namespace: '/community',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class CommunityGateway implements OnGatewayDisconnect {
  private readonly logger = new Logger(CommunityGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    @InjectModel(CommunityMessageEntity.name)
    private readonly messageModel: Model<CommunityMessageDocument>,
  ) {}

  handleDisconnect(client: Socket): void {
    for (const room of client.rooms) {
      if (room.startsWith('community:')) {
        this.emitOnlineCount(room);
      }
    }
  }

  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomPayload,
  ): Promise<{ joined: boolean; room: string }> {
    const communityId = String(payload?.communityId ?? '').trim();
    if (!communityId) {
      return { joined: false, room: '' };
    }
    const room = `community:${communityId}`;
    await client.join(room);
    this.emitOnlineCount(room);
    return { joined: true, room };
  }

  @SubscribeMessage('leaveRoom')
  async handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomPayload,
  ): Promise<void> {
    const communityId = String(payload?.communityId ?? '').trim();
    if (!communityId) return;
    const room = `community:${communityId}`;
    await client.leave(room);
    this.emitOnlineCount(room);
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SendMessagePayload,
  ): Promise<{ ok: boolean }> {
    const communityId = String(payload?.communityId ?? '').trim();
    const text = String(payload?.text ?? '').trim().slice(0, 1000);
    const senderName =
      String(payload?.senderName ?? 'Guardian').trim().slice(0, 80) || 'Guardian';

    if (!communityId || !text) {
      return { ok: false };
    }

    const room = `community:${communityId}`;
    const createdAt = new Date();
    let id = `ws-${Date.now()}`;

    try {
      const saved = await this.messageModel.create({
        communityId,
        senderUserId: client.id,
        senderName,
        text,
      });
      id = String(saved._id);
    } catch (err) {
      this.logger.warn(
        `Could not persist chat message (${err instanceof Error ? err.message : String(err)}); broadcasting live.`,
      );
    }

    this.server.to(room).emit('newMessage', {
      id,
      communityId,
      senderName,
      text,
      time: createdAt.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });

    return { ok: true };
  }

  private emitOnlineCount(room: string): void {
    const count = this.server.sockets.adapter.rooms.get(room)?.size ?? 0;
    this.server.to(room).emit('onlineCount', { room, count });
  }
}
