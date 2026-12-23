import { Injectable, signal } from '@angular/core';
import { BatchSize, TeachingArrangement } from '@tutorfinder/contracts';

export interface TutorCard {
  id: string;
  initials: string;
  displayName: string;
  bio: string;
  qualifications: string[];
  yearsExperience: number;
  subjects: string[];
  classes: string[];
  boards: string[];
  languages: string[];
  arrangements: TeachingArrangement[];
  batchSizes: BatchSize[];
  areaLabel: string;
  lat: number;
  lng: number;
  distanceKm: number;
  serviceRadiusKm: number;
  startingFee: number;
  billingUnit: 'MONTHLY' | 'PER_SESSION' | 'HOURLY';
  ratingAverage: number | null;
  ratingCount: number;
  verified: boolean;
  rankingScore: number;
  pinTop: number;
  pinLeft: number;
  availableDays: string[];
}

export interface EnquiryRecord {
  id: string;
  tutorId: string;
  tutorName: string;
  subject: string;
  classLevel: string;
  arrangement: TeachingArrangement;
  message: string;
  quotedFee: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt: string;
}

const DEMO_TUTORS: TutorCard[] = [
  {
    id: 'tut-101',
    initials: 'AR',
    displayName: 'Ananya Roy',
    bio: 'M.Sc. Mathematics educator specializing in concept-first problem solving for CBSE & ICSE board exams.',
    qualifications: ['M.Sc. Mathematics', 'B.Ed.'],
    yearsExperience: 8,
    subjects: ['Mathematics', 'Physics'],
    classes: ['Class 9', 'Class 10', 'Class 11', 'Class 12'],
    boards: ['CBSE', 'ICSE'],
    languages: ['English', 'Bengali', 'Hindi'],
    arrangements: [TeachingArrangement.HOME_VISIT, TeachingArrangement.TUTOR_LOCATION],
    batchSizes: [BatchSize.SMALL_GROUP, BatchSize.MEDIUM_GROUP],
    areaLabel: 'Salt Lake Sector II (approx.)',
    lat: 22.5867,
    lng: 88.4171,
    distanceKm: 1.4,
    serviceRadiusKm: 6,
    startingFee: 4500,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.9,
    ratingCount: 18,
    verified: true,
    rankingScore: 94.2,
    pinTop: 24,
    pinLeft: 32,
    availableDays: ['Mon', 'Wed', 'Fri', 'Sat'],
  },
  {
    id: 'tut-102',
    initials: 'SM',
    displayName: 'Siddharth Mukherjee',
    bio: 'Former Olympiad mentor focused on analytical Physics and Chemistry fundamentals for senior secondary students.',
    qualifications: ['B.Tech IIT', 'M.Sc. Physics'],
    yearsExperience: 6,
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    classes: ['Class 11', 'Class 12'],
    boards: ['CBSE', 'ICSE', 'IB'],
    languages: ['English', 'Hindi'],
    arrangements: [TeachingArrangement.HOME_VISIT, TeachingArrangement.TUTOR_LOCATION],
    batchSizes: [BatchSize.SMALL_GROUP, BatchSize.LARGE_GROUP],
    areaLabel: 'Ballygunge Place (approx.)',
    lat: 22.528,
    lng: 88.3659,
    distanceKm: 2.9,
    serviceRadiusKm: 8,
    startingFee: 6000,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.8,
    ratingCount: 11,
    verified: true,
    rankingScore: 90.5,
    pinTop: 52,
    pinLeft: 58,
    availableDays: ['Tue', 'Thu', 'Sat', 'Sun'],
  },
  {
    id: 'tut-103',
    initials: 'PD',
    displayName: 'Priya Dasgupta',
    bio: 'Patient, structured tutor helping middle-school learners build confidence in English, Science, and Maths.',
    qualifications: ['M.A. English', 'CTET Qualified'],
    yearsExperience: 5,
    subjects: ['English', 'Mathematics', 'Biology'],
    classes: ['Class 1-5', 'Class 6-8', 'Class 9'],
    boards: ['CBSE', 'ICSE', 'State Board'],
    languages: ['English', 'Bengali'],
    arrangements: [TeachingArrangement.TUTOR_LOCATION],
    batchSizes: [BatchSize.MEDIUM_GROUP, BatchSize.LARGE_GROUP],
    areaLabel: 'New Town Action Area I (approx.)',
    lat: 22.5804,
    lng: 88.4589,
    distanceKm: 5.1,
    serviceRadiusKm: 6,
    startingFee: 3200,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.7,
    ratingCount: 9,
    verified: true,
    rankingScore: 86.4,
    pinTop: 66,
    pinLeft: 20,
    availableDays: ['Mon', 'Tue', 'Thu', 'Fri'],
  },
  {
    id: 'tut-104',
    initials: 'RK',
    displayName: 'Rohan Kapoor',
    bio: 'Software engineer teaching practical Computer Science, Python, and board coding projects in person.',
    qualifications: ['B.Tech Computer Science'],
    yearsExperience: 4,
    subjects: ['Computer Science', 'Mathematics'],
    classes: ['Class 9', 'Class 10', 'Class 11', 'Class 12'],
    boards: ['CBSE', 'ICSE'],
    languages: ['English', 'Hindi'],
    arrangements: [TeachingArrangement.HOME_VISIT, TeachingArrangement.TUTOR_LOCATION],
    batchSizes: [BatchSize.SMALL_GROUP],
    areaLabel: 'Park Circus Area (approx.)',
    lat: 22.5411,
    lng: 88.368,
    distanceKm: 3.6,
    serviceRadiusKm: 10,
    startingFee: 2800,
    billingUnit: 'MONTHLY',
    ratingAverage: null,
    ratingCount: 2,
    verified: true,
    rankingScore: 82.9,
    pinTop: 34,
    pinLeft: 71,
    availableDays: ['Sat', 'Sun'],
  },
  {
    id: 'tut-105',
    initials: 'NB',
    displayName: 'Neha Banerjee',
    bio: 'Senior Chemistry & Biology faculty running structured large-group exam batches and doubt clinics.',
    qualifications: ['M.Sc. Chemistry', 'B.Ed.'],
    yearsExperience: 10,
    subjects: ['Chemistry', 'Biology'],
    classes: ['Class 10', 'Class 11', 'Class 12'],
    boards: ['CBSE', 'ICSE', 'State Board'],
    languages: ['English', 'Bengali', 'Hindi'],
    arrangements: [TeachingArrangement.TUTOR_LOCATION],
    batchSizes: [BatchSize.MEDIUM_GROUP, BatchSize.LARGE_GROUP],
    areaLabel: 'Gariahat Crossing (approx.)',
    lat: 22.5179,
    lng: 88.3652,
    distanceKm: 7.4,
    serviceRadiusKm: 10,
    startingFee: 7500,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.9,
    ratingCount: 24,
    verified: true,
    rankingScore: 88.1,
    pinTop: 74,
    pinLeft: 66,
    availableDays: ['Mon', 'Wed', 'Fri', 'Sun'],
  },
];

@Injectable({ providedIn: 'root' })
export class TutorCatalogService {
  readonly tutors = signal<TutorCard[]>(DEMO_TUTORS);
  readonly favourites = signal<string[]>(['tut-101']);
  readonly enquiries = signal<EnquiryRecord[]>([
    {
      id: 'enq-501',
      tutorId: 'tut-101',
      tutorName: 'Ananya Roy',
      subject: 'Mathematics',
      classLevel: 'Class 10',
      arrangement: TeachingArrangement.HOME_VISIT,
      message: 'Looking for 3 classes/week for CBSE Class 10 board preparation.',
      quotedFee: 4500,
      status: 'ACCEPTED',
      createdAt: '2026-12-20',
    },
  ]);

  readonly subjects = [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'English',
    'Computer Science',
  ];
  readonly classes = [
    'Class 1-5',
    'Class 6-8',
    'Class 9',
    'Class 10',
    'Class 11',
    'Class 12',
  ];
  readonly boards = ['CBSE', 'ICSE', 'State Board', 'IB'];

  readonly batchOptions = [
    { value: BatchSize.SMALL_GROUP, label: 'Small group batches' },
    { value: BatchSize.MEDIUM_GROUP, label: 'Medium group batches' },
    { value: BatchSize.LARGE_GROUP, label: 'Large group batches' },
  ];

  getById(id: string): TutorCard | undefined {
    return this.tutors().find((t) => t.id === id);
  }

  toggleFavourite(id: string): void {
    this.favourites.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  isFavourite(id: string): boolean {
    return this.favourites().includes(id);
  }

  addEnquiry(record: Omit<EnquiryRecord, 'id' | 'status' | 'createdAt'>): EnquiryRecord {
    const created: EnquiryRecord = {
      ...record,
      id: `enq-${Math.floor(500 + Math.random() * 499)}`,
      status: 'PENDING',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    this.enquiries.update((list) => [created, ...list]);
    return created;
  }

  updateEnquiryStatus(id: string, status: 'ACCEPTED' | 'DECLINED'): void {
    this.enquiries.update((list) =>
      list.map((item) => (item.id === id ? { ...item, status } : item)),
    );
  }

  haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const r = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return Number((r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
  }
}
