import { Injectable, signal } from '@angular/core';
import { TeachingArrangement } from '@tutorfinder/contracts';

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
  areaLabel: string;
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
    areaLabel: 'Salt Lake Sector II (approx.)',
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
    arrangements: [TeachingArrangement.HOME_VISIT],
    areaLabel: 'Ballygunge Place (approx.)',
    distanceKm: 2.3,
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
    areaLabel: 'New Town Action Area I (approx.)',
    distanceKm: 3.1,
    serviceRadiusKm: 4,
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
    areaLabel: 'Park Circus Area (approx.)',
    distanceKm: 3.8,
    serviceRadiusKm: 10,
    startingFee: 800,
    billingUnit: 'PER_SESSION',
    ratingAverage: null,
    ratingCount: 2,
    verified: true,
    rankingScore: 82.9,
    pinTop: 34,
    pinLeft: 71,
    availableDays: ['Sat', 'Sun'],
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

  readonly subjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Computer Science'];
  readonly classes = ['Class 1-5', 'Class 6-8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];
  readonly boards = ['CBSE', 'ICSE', 'State Board', 'IB'];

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
}
