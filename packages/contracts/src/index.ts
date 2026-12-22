export enum UserRole {
  PARENT = 'PARENT',
  TUTOR = 'TUTOR',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum TeachingArrangement {
  HOME_VISIT = 'HOME_VISIT',
  TUTOR_LOCATION = 'TUTOR_LOCATION',
}

export enum TutorProfileStatus {
  DRAFT = 'DRAFT',
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
  PAUSED = 'PAUSED',
}

export enum EnquiryStatus {
  PENDING = 'PENDING',
  VIEWED = 'VIEWED',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: string[];
  };
  correlationId: string;
  timestamp: string;
  path: string;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  correlationId?: string;
  timestamp: string;
}

export interface DomainEventEnvelope<T = Record<string, unknown>> {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string;
  producer: string;
  correlationId: string;
  aggregateId: string;
  data: T;
}

export interface HealthDependencyStatus {
  status: 'up' | 'down' | 'disabled';
  latencyMs?: number;
}

export interface HealthReadinessResponse {
  status: 'ok' | 'degraded' | 'error';
  service: string;
  version: string;
  timestamp: string;
  dependencies: {
    mongodb: HealthDependencyStatus;
    redis: HealthDependencyStatus;
    rabbitmq: HealthDependencyStatus;
  };
}
