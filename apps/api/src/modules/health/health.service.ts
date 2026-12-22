import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import {
  HealthDependencyStatus,
  HealthReadinessResponse,
} from '@tutorfinder/contracts';
import { Connection } from 'mongoose';
import { RedisService } from '../../infrastructure/cache/redis.service';
import { RabbitMqService } from '../../infrastructure/messaging/rabbitmq.service';

@Injectable()
export class HealthService {
  constructor(
    @InjectConnection() private readonly mongoConnection: Connection,
    private readonly redis: RedisService,
    private readonly rabbitmq: RabbitMqService,
  ) {}

  getLiveness(): { status: 'ok'; service: string; timestamp: string } {
    return {
      status: 'ok',
      service: 'tutorfinder-api',
      timestamp: new Date().toISOString(),
    };
  }

  async getReadiness(): Promise<HealthReadinessResponse> {
    const [mongodb, redis, rabbitmq] = await Promise.all([
      this.checkMongo(),
      this.redis.checkHealth(),
      this.rabbitmq.checkHealth(),
    ]);

    const dependencies = { mongodb, redis, rabbitmq };
    const values = Object.values(dependencies);
    const hasDown = values.some((dep) => dep.status === 'down');

    return {
      status: mongodb.status === 'down' ? 'error' : hasDown ? 'degraded' : 'ok',
      service: 'tutorfinder-api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      dependencies,
    };
  }

  private async checkMongo(): Promise<HealthDependencyStatus> {
    const start = Date.now();
    try {
      if (this.mongoConnection.readyState !== 1) {
        return { status: 'down', latencyMs: Date.now() - start };
      }
      await this.mongoConnection.db?.admin().ping();
      return { status: 'up', latencyMs: Date.now() - start };
    } catch {
      return { status: 'down', latencyMs: Date.now() - start };
    }
  }
}
