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

export enum BatchSize {
  SMALL_GROUP = 'SMALL_GROUP',
  MEDIUM_GROUP = 'MEDIUM_GROUP',
  LARGE_GROUP = 'LARGE_GROUP',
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

export enum ChildGender {
  FEMALE = 'FEMALE',
  MALE = 'MALE',
  OTHER = 'OTHER',
  PREFER_NOT_TO_SAY = 'PREFER_NOT_TO_SAY',
}

export enum BatchGenderMode {
  CO_ED = 'CO_ED',
  BOYS_ONLY = 'BOYS_ONLY',
  GIRLS_ONLY = 'GIRLS_ONLY',
  SEPARATE_BATCHES = 'SEPARATE_BATCHES',
}

export enum TutorCommitment {
  FULL_TIME = 'FULL_TIME',
  PART_TIME = 'PART_TIME',
}

export enum TutorOccupation {
  SCHOOL_TEACHER = 'SCHOOL_TEACHER',
  COLLEGE_LECTURER = 'COLLEGE_LECTURER',
  SOFTWARE_ENGINEER = 'SOFTWARE_ENGINEER',
  CORPORATE_PROFESSIONAL = 'CORPORATE_PROFESSIONAL',
  GOVERNMENT_EMPLOYEE = 'GOVERNMENT_EMPLOYEE',
  ASPIRANT_STUDENT = 'ASPIRANT_STUDENT',
  OTHER = 'OTHER',
}

export enum CommunityCategory {
  SCHOOL_GROUP = 'SCHOOL_GROUP',
  LOCALITY_CIRCLE = 'LOCALITY_CIRCLE',
  TUTOR_REFERRAL = 'TUTOR_REFERRAL',
  SUBJECT_DISCUSSION = 'SUBJECT_DISCUSSION',
}

export interface ChildRequirement {
  name: string;
  age?: number;
  schoolName: string;
  gender: ChildGender;
  okWithCoEdBatch: boolean;
  classLevel: string;
  board: string;
  subjects: string[];
  preferredBatchSize: BatchSize;
  preferredArrangement: TeachingArrangement;
}

export interface DistanceBand {
  label: string;
  minKm: number;
  maxKm: number | null;
}

export const DISTANCE_BANDS: DistanceBand[] = [
  { label: '< 2 km', minKm: 0, maxKm: 2 },
  { label: '2–4 km', minKm: 2, maxKm: 4 },
  { label: '4–6 km', minKm: 4, maxKm: 6 },
  { label: '6–10 km', minKm: 6, maxKm: 10 },
  { label: '10+ km', minKm: 10, maxKm: null },
];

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
