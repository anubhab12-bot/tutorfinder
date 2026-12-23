import { Injectable, OnDestroy, signal } from '@angular/core';
import { Socket, io } from 'socket.io-client';
import { environment } from '../../../environments/environment';

export interface LiveChatMessage {
  id: string;
  communityId: string;
  senderName: string;
  text: string;
  time: string;
}

@Injectable({ providedIn: 'root' })
export class CommunityChatService implements OnDestroy {
  private socket: Socket | null = null;
  private activeCommunityId: string | null = null;

  readonly connected = signal(false);
  readonly onlineCount = signal(0);
  readonly incomingMessage = signal<LiveChatMessage | null>(null);

  private get wsBaseUrl(): string {
    return environment.apiBaseUrl.replace(/\/api\/v1\/?$/, '');
  }

  joinCommunity(communityId: string): void {
    if (this.activeCommunityId === communityId && this.socket?.connected) {
      return;
    }

    if (!this.socket) {
      this.socket = io(`${this.wsBaseUrl}/community`, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        timeout: 8000,
      });

      this.socket.on('connect', () => {
        this.connected.set(true);
        if (this.activeCommunityId) {
          this.socket?.emit('joinRoom', {
            communityId: this.activeCommunityId,
          });
        }
      });

      this.socket.on('disconnect', () => {
        this.connected.set(false);
      });

      this.socket.on('newMessage', (msg: LiveChatMessage) => {
        this.incomingMessage.set(msg);
      });

      this.socket.on('onlineCount', (payload: { count?: number }) => {
        this.onlineCount.set(payload?.count ?? 0);
      });
    } else if (this.activeCommunityId && this.activeCommunityId !== communityId) {
      this.socket.emit('leaveRoom', { communityId: this.activeCommunityId });
    }

    this.activeCommunityId = communityId;
    if (this.socket.connected) {
      this.socket.emit('joinRoom', { communityId });
    }
  }

  sendMessage(communityId: string, senderName: string, text: string): boolean {
    if (!this.socket?.connected) {
      return false;
    }
    this.socket.emit('sendMessage', { communityId, senderName, text });
    return true;
  }

  leaveCommunity(): void {
    if (this.socket && this.activeCommunityId) {
      this.socket.emit('leaveRoom', { communityId: this.activeCommunityId });
    }
    this.activeCommunityId = null;
  }

  ngOnDestroy(): void {
    this.leaveCommunity();
    this.socket?.disconnect();
    this.socket = null;
  }
}
