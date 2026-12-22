import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthReadinessResponse } from '@tutorfinder/contracts';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Liveness probe — confirms the API process is running' })
  @ApiResponse({ status: 200, description: 'API process is alive' })
  live() {
    return this.healthService.getLiveness();
  }

  @Get('ready')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Readiness probe — checks MongoDB, Redis, and RabbitMQ' })
  @ApiResponse({ status: 200, description: 'Dependency health status' })
  async ready(): Promise<HealthReadinessResponse> {
    return this.healthService.getReadiness();
  }
}
