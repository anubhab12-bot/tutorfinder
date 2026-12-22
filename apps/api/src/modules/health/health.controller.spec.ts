import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let healthService: jest.Mocked<HealthService>;

  beforeEach(async () => {
    healthService = {
      getLiveness: jest.fn().mockReturnValue({
        status: 'ok',
        service: 'tutorfinder-api',
        timestamp: '2026-12-22T00:00:00.000Z',
      }),
      getReadiness: jest.fn().mockResolvedValue({
        status: 'ok',
        service: 'tutorfinder-api',
        version: '1.0.0',
        timestamp: '2026-12-22T00:00:00.000Z',
        dependencies: {
          mongodb: { status: 'up', latencyMs: 2 },
          redis: { status: 'up', latencyMs: 1 },
          rabbitmq: { status: 'up', latencyMs: 3 },
        },
      }),
    } as unknown as jest.Mocked<HealthService>;

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: healthService }],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('returns ok for liveness probe', () => {
    const result = controller.live();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('tutorfinder-api');
  });

  it('returns dependency statuses for readiness probe', async () => {
    const result = await controller.ready();
    expect(result.status).toBe('ok');
    expect(result.dependencies.mongodb.status).toBe('up');
    expect(result.dependencies.redis.status).toBe('up');
    expect(result.dependencies.rabbitmq.status).toBe('up');
  });
});
