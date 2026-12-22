import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthDependencyStatus } from '@tutorfinder/contracts';
import * as amqp from 'amqplib';

const DURABLE_EXCHANGES = [
  'tutor.events',
  'parent.events',
  'enquiry.events',
  'booking.events',
  'notification.events',
  'platform.events',
  'platform.dlx',
];

@Injectable()
export class RabbitMqService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMqService.name);
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.ConfirmChannel | null = null;
  private url: string | undefined;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    this.url = this.config.get<string>('RABBITMQ_URL');
    if (!this.url) {
      this.logger.warn('RABBITMQ_URL not configured; RabbitMQ disabled.');
      return;
    }

    await this.tryConnect();
  }

  private async tryConnect(): Promise<boolean> {
    if (!this.url) {
      return false;
    }
    try {
      const conn = await amqp.connect(this.url, { timeout: 3000 });
      const ch = await conn.createConfirmChannel();

      for (const exchange of DURABLE_EXCHANGES) {
        await ch.assertExchange(exchange, 'topic', { durable: true });
      }

      conn.on('close', () => {
        this.connection = null;
        this.channel = null;
      });
      conn.on('error', (err) => {
        this.logger.warn(`RabbitMQ connection error: ${err.message}`);
      });

      this.connection = conn;
      this.channel = ch;
      this.logger.log('RabbitMQ connected and durable exchanges verified.');
      return true;
    } catch (err) {
      this.logger.warn(
        `RabbitMQ unavailable at startup: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  async checkHealth(): Promise<HealthDependencyStatus> {
    if (!this.url) {
      return { status: 'disabled' };
    }
    const start = Date.now();
    if (this.connection && this.channel) {
      return { status: 'up', latencyMs: Date.now() - start };
    }
    const connected = await this.tryConnect();
    return {
      status: connected ? 'up' : 'down',
      latencyMs: Date.now() - start,
    };
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }
}
