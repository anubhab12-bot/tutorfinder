import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TutorProfileDocument, TutorProfileEntity } from '../tutors/tutor.schema';
import {
  NotificationDocument,
  NotificationEntity,
  NotificationType,
  PushSubscriptionDocument,
  PushSubscriptionEntity,
} from './notification.schema';

type WebPushModule = typeof import('web-push');

export interface NotifyPayload {
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private publicKey = '';
  private privateKey = '';
  private vapidReady = false;

  constructor(
    @InjectModel(NotificationEntity.name)
    private readonly notificationModel: Model<NotificationDocument>,
    @InjectModel(PushSubscriptionEntity.name)
    private readonly pushModel: Model<PushSubscriptionDocument>,
    @InjectModel(TutorProfileEntity.name)
    private readonly tutorModel: Model<TutorProfileDocument>,
    private readonly config: ConfigService,
  ) {
    this.publicKey = this.config.get<string>('VAPID_PUBLIC_KEY')?.trim() ?? '';
    this.privateKey = this.config.get<string>('VAPID_PRIVATE_KEY')?.trim() ?? '';
  }

  private async getWebPush(): Promise<WebPushModule> {
    const mod = (await import('web-push')) as WebPushModule & { default?: WebPushModule };
    const wp = mod.default ?? mod;
    if (!this.vapidReady) {
      const subject =
        this.config.get<string>('VAPID_SUBJECT')?.trim() ||
        'mailto:support@tutorfinder.app';
      if (!this.publicKey || !this.privateKey) {
        const generated = wp.generateVAPIDKeys();
        this.publicKey = generated.publicKey;
        this.privateKey = generated.privateKey;
        this.logger.warn(
          'VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY not set; using ephemeral VAPID keys for Web Push.',
        );
      }
      wp.setVapidDetails(subject, this.publicKey, this.privateKey);
      this.vapidReady = true;
    }
    return wp;
  }

  async getPublicKey(): Promise<string> {
    await this.getWebPush();
    return this.publicKey;
  }

  async saveSubscription(
    userId: string,
    endpoint: string,
    keys: { p256dh: string; auth: string },
    userAgent = '',
  ) {
    return this.pushModel.findOneAndUpdate(
      { endpoint },
      { $set: { userId, endpoint, keys, userAgent } },
      { upsert: true, new: true },
    );
  }

  async removeSubscription(userId: string, endpoint: string) {
    await this.pushModel.deleteOne({ userId, endpoint });
  }

  async syncTutorBatchMilestones(userId: string): Promise<void> {
    const profile = await this.tutorModel.findOne({ userId });
    if (!profile || !profile.batches?.length) return;

    let changed = false;
    for (const batch of profile.batches) {
      const total = batch.carryoverCount + batch.newSeatsToAdd;
      const filled = batch.carryoverCount + (batch.bookedSeats?.length ?? 0);
      if (total <= 0) continue;

      if (filled >= total && !batch.milestoneFullNotified) {
        batch.milestoneFullNotified = true;
        batch.milestone50Notified = true;
        changed = true;
        await this.notifyUser(userId, {
          type: 'BATCH_FULL',
          title: `Batch Full: ${batch.batchName}`,
          body: `All ${total} seats in ${batch.batchName} are now filled! Open your profile to add seats or create a new batch.`,
          link: `/tutor/${String(profile._id)}`,
        });
      } else if (
        filled >= Math.ceil(total * 0.5) &&
        !batch.milestone50Notified
      ) {
        batch.milestone50Notified = true;
        changed = true;
        await this.notifyUser(userId, {
          type: 'BATCH_50_PERCENT',
          title: `50% seats filled in ${batch.batchName}`,
          body: `${filled}/${total} seats are now filled/blocked. Open your batch editor to set the tuition start date.`,
          link: `/tutor/${String(profile._id)}`,
        });
      }
    }

    if (changed) {
      await profile.save();
    }
  }

  async listForUser(userId: string) {
    await this.syncTutorBatchMilestones(userId);
    const items = await this.notificationModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();
    const unreadCount = items.filter((i) => !i.read).length;
    return { items, unreadCount };
  }

  async markRead(userId: string, id: string) {
    return this.notificationModel.findOneAndUpdate(
      { _id: id, userId },
      { $set: { read: true } },
      { new: true },
    );
  }

  async markAllRead(userId: string) {
    await this.notificationModel.updateMany(
      { userId, read: false },
      { $set: { read: true } },
    );
    return { ok: true };
  }

  async notifyUser(userId: string, payload: NotifyPayload): Promise<void> {
    if (!userId) return;
    const link = payload.link ?? '/messages';
    try {
      await this.notificationModel.create({
        userId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        link,
        read: false,
      });
    } catch (err) {
      this.logger.warn(`Failed to persist notification: ${String(err)}`);
    }

    try {
      const subs = await this.pushModel.find({ userId }).lean();
      if (!subs.length) return;
      const wp = await this.getWebPush();
      const pushBody = JSON.stringify({
        title: payload.title,
        body: payload.body,
        link,
        type: payload.type,
      });
      await Promise.all(
        subs.map(async (sub) => {
          try {
            await wp.sendNotification(
              { endpoint: sub.endpoint, keys: sub.keys },
              pushBody,
            );
          } catch (err: unknown) {
            const status = (err as { statusCode?: number })?.statusCode;
            if (status === 404 || status === 410) {
              await this.pushModel.deleteOne({ endpoint: sub.endpoint });
            }
          }
        }),
      );
    } catch (err) {
      this.logger.warn(`Web Push dispatch failed: ${String(err)}`);
    }
  }
}
