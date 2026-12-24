import { Injectable, inject, signal } from '@angular/core';
import { BatchSize, TeachingArrangement } from '@tutorfinder/contracts';
import { ApiService } from './api.service';

interface NearbyTutorApiItem {
  id: string;
  displayName: string;
  profilePhotoUrl?: string;
  bio: string;
  schooling?: string;
  qualifications: string[];
  yearsExperience: number;
  commitment?: string;
  partTimeOccupation?: string | null;
  customJobTitle?: string;
  subjects: string[];
  classes: string[];
  boards: string[];
  languages: string[];
  arrangements: TeachingArrangement[];
  batchSizes?: BatchSize[];
  batchGenderMode?: string;
  availableTimeSlots?: string[];
  availableDays?: string[];
  batches?: TutorBatchView[];
  areaLabel: string;
  approxCoordinates: { lat: number; lng: number };
  distanceKm: number;
  serviceRadiusKm: number;
  startingFee: number | null;
  billingUnit: 'MONTHLY' | 'PER_SESSION' | 'HOURLY';
  ratingAverage: number | null;
  ratingCount: number;
  verified: boolean;
  isAcceptingStudents?: boolean;
  contactPhone?: string;
  contactPhoneUnlocked?: boolean;
  rankingScore: number;
}

interface NearbyTutorsApiResponse {
  items: NearbyTutorApiItem[];
  total: number;
  radiusKm: number;
}

export interface TutorBatchView {
  batchId: string;
  batchName: string;
  classLevel?: string;
  nextClassLevel?: string;
  daysPerWeek: number;
  scheduleDays: string;
  bookingStartDate: string;
  bookingEndDate: string;
  tuitionStartDate?: string;
  carryoverCount: number;
  newSeatsToAdd: number;
  carryoverAskDate?: string;
  carryoverPromptActive?: boolean;
  carryoverYesCount?: number;
  carryoverNoCount?: number;
  myCarryoverDecision?: 'YES' | 'NO' | null;
  bookedSeatNumbers: number[];
  announcements?: { id: string; message: string; createdAt: string }[];
  waitlistCount?: number;
}

export interface TutorReviewView {
  id: string;
  parentUserId: string;
  parentName: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface TuitionSlotView {
  slotId: string;
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  bookedByParentId?: string | null;
  bookedByName?: string | null;
  bookedAt?: string | null;
}

export interface TutorCard {
  id: string;
  initials: string;
  profilePhotoUrl?: string;
  displayName: string;
  bio: string;
  schooling?: string;
  qualifications: string[];
  yearsExperience: number;
  commitment?: string;
  partTimeOccupation?: string | null;
  customJobTitle?: string;
  subjects: string[];
  classes: string[];
  boards: string[];
  languages: string[];
  arrangements: TeachingArrangement[];
  batchSizes: BatchSize[];
  batchGenderMode?: string;
  supportsSingleGenderBatch: boolean;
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
  isAcceptingStudents?: boolean;
  contactPhone?: string;
  contactPhoneUnlocked?: boolean;
  rankingScore: number;
  availableDays: string[];
  batches?: TutorBatchView[];
  reviews?: TutorReviewView[];
  tuitionSlots?: TuitionSlotView[];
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

interface TutorSeed extends Omit<TutorCard, 'lat' | 'lng' | 'distanceKm'> {
  dLat: number;
  dLng: number;
}

// Deterministic approximate offsets around any selected center (mock data until teacher portal is live)
const TUTOR_SEEDS: TutorSeed[] = [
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
    supportsSingleGenderBatch: true,
    areaLabel: 'Nearby locality (approx.)',
    dLat: 0.009,
    dLng: 0.008,
    serviceRadiusKm: 6,
    startingFee: 4500,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.9,
    ratingCount: 18,
    verified: true,
    rankingScore: 94.2,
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
    supportsSingleGenderBatch: false,
    areaLabel: 'Nearby locality (approx.)',
    dLat: -0.015,
    dLng: 0.014,
    serviceRadiusKm: 8,
    startingFee: 6000,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.8,
    ratingCount: 11,
    verified: true,
    rankingScore: 90.5,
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
    supportsSingleGenderBatch: true,
    areaLabel: 'Nearby locality (approx.)',
    dLat: 0.022,
    dLng: -0.026,
    serviceRadiusKm: 6,
    startingFee: 3200,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.7,
    ratingCount: 9,
    verified: true,
    rankingScore: 86.4,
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
    supportsSingleGenderBatch: false,
    areaLabel: 'Nearby locality (approx.)',
    dLat: -0.008,
    dLng: -0.017,
    serviceRadiusKm: 10,
    startingFee: 2800,
    billingUnit: 'MONTHLY',
    ratingAverage: null,
    ratingCount: 2,
    verified: true,
    rankingScore: 82.9,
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
    supportsSingleGenderBatch: true,
    areaLabel: 'Nearby locality (approx.)',
    dLat: -0.038,
    dLng: -0.032,
    serviceRadiusKm: 10,
    startingFee: 7500,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.9,
    ratingCount: 24,
    verified: true,
    rankingScore: 88.1,
    availableDays: ['Mon', 'Wed', 'Fri', 'Sun'],
  },
  {
    id: 'tut-106',
    initials: 'AS',
    displayName: 'Arjun Sen',
    bio: 'Experienced Maths & Physics coach specializing in personalized small-group foundation batches.',
    qualifications: ['B.Sc. Physics (Hons)', 'M.Sc.'],
    yearsExperience: 7,
    subjects: ['Mathematics', 'Physics'],
    classes: ['Class 6-8', 'Class 9', 'Class 10'],
    boards: ['CBSE', 'ICSE', 'State Board'],
    languages: ['English', 'Hindi'],
    arrangements: [TeachingArrangement.HOME_VISIT, TeachingArrangement.TUTOR_LOCATION],
    batchSizes: [BatchSize.SMALL_GROUP, BatchSize.MEDIUM_GROUP],
    supportsSingleGenderBatch: true,
    areaLabel: 'Nearby locality (approx.)',
    dLat: 0.005,
    dLng: -0.007,
    serviceRadiusKm: 5,
    startingFee: 3800,
    billingUnit: 'MONTHLY',
    ratingAverage: 4.8,
    ratingCount: 14,
    verified: true,
    rankingScore: 91.8,
    availableDays: ['Mon', 'Tue', 'Thu', 'Sat'],
  },
];

@Injectable({ providedIn: 'root' })
export class TutorCatalogService {
  private readonly api = inject(ApiService);

  readonly centerCoords = signal<{ lat: number; lng: number }>({
    lat: 22.5726,
    lng: 88.3639,
  });

  readonly tutors = signal<TutorCard[]>(this.loadCustomTutors());
  readonly recentlyViewed = signal<TutorCard[]>(this.loadRecentTutors());
  readonly loading = signal<boolean>(false);
  readonly favourites = signal<string[]>([]);
  readonly enquiries = signal<EnquiryRecord[]>([]);

  readonly subjects = [
    // Sciences & Mathematics
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'General Science',
    'Environmental Science (EVS)',
    'Statistics',
    'Biotechnology',
    // Computer & Technology
    'Computer Science',
    'Informatics Practices',
    'Coding & Python',
    'Web Development',
    'Data Science & AI',
    // Languages & Literature
    'English',
    'Hindi',
    'Bengali',
    'Sanskrit',
    'French',
    'German',
    'Spanish',
    // Commerce & Management
    'Accountancy',
    'Business Studies',
    'Economics',
    'Commerce',
    'Finance & Taxation',
    'Entrepreneurship',
    // Humanities & Social Sciences
    'History',
    'Geography',
    'Political Science',
    'Civics',
    'Sociology',
    'Psychology',
    'Philosophy',
    'Legal Studies',
    'Home Science',
    // Arts, Music, Dance & Co-Curricular
    'Dance (Classical & Contemporary)',
    'Singing & Vocal Music',
    'Instrumental Music (Guitar / Piano / Tabla)',
    'Drawing & Painting',
    'Art & Craft',
    'Drama & Theatre',
    'Spoken English & Public Speaking',
    'Chess',
    'Yoga & Fitness',
    'Competitive Exam Prep (JEE / NEET / Olympiad)',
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

  constructor() {
    this.loadNearbyFromApi(this.centerCoords().lat, this.centerCoords().lng, 30);
  }

  setSearchCenter(lat: number, lng: number): void {
    this.centerCoords.set({ lat, lng });
    this.loadNearbyFromApi(lat, lng, 30);
  }

  loadNearbyFromApi(lat: number, lng: number, radiusKm = 30): void {
    this.loading.set(true);
    this.api
      .get<NearbyTutorsApiResponse>(
        `/tutors/nearby?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`,
      )
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          const live: TutorCard[] = (res.items ?? []).map((item) => {
            const initials = item.displayName
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p.charAt(0).toUpperCase())
              .join('');
            return {
              id: item.id,
              initials: initials || 'TF',
              profilePhotoUrl: item.profilePhotoUrl || undefined,
              displayName: item.displayName,
              bio: item.bio,
              schooling: item.schooling || undefined,
              qualifications: item.qualifications ?? [],
              yearsExperience: item.yearsExperience ?? 0,
              commitment: item.commitment,
              partTimeOccupation: item.partTimeOccupation ?? null,
              customJobTitle: item.customJobTitle || undefined,
              subjects: item.subjects ?? [],
              classes: item.classes ?? [],
              boards: item.boards ?? [],
              languages: item.languages ?? ['English'],
              arrangements: item.arrangements ?? [TeachingArrangement.HOME_VISIT],
              batchSizes: item.batchSizes ?? [BatchSize.SMALL_GROUP],
              batchGenderMode: item.batchGenderMode,
              supportsSingleGenderBatch: item.batchGenderMode ? item.batchGenderMode !== 'CO_ED' : false,
              areaLabel: item.areaLabel,
              lat: item.approxCoordinates.lat,
              lng: item.approxCoordinates.lng,
              distanceKm: item.distanceKm,
              serviceRadiusKm: item.serviceRadiusKm,
              startingFee: item.startingFee ?? 0,
              billingUnit: item.billingUnit ?? 'MONTHLY',
              ratingAverage: item.ratingAverage,
              ratingCount: item.ratingCount ?? 0,
              verified: item.verified,
              rankingScore: item.rankingScore ?? 0,
              availableDays:
                item.availableDays && item.availableDays.length > 0
                  ? item.availableDays
                  : (item.availableTimeSlots ?? []),
              batches: item.batches ?? [],
            };
          });
          // Live MongoDB results only — merge any just-submitted profile not yet returned by radius
          const ids = new Set(live.map((t) => t.id));
          const pendingLocal = this.loadCustomTutors().filter(
            (t) => !ids.has(t.id) && !t.id.startsWith('tut-1'),
          );
          this.tutors.set([...pendingLocal, ...live]);
        },
        error: () => {
          this.loading.set(false);
          this.tutors.set(this.loadCustomTutors().filter((t) => !t.id.startsWith('tut-1')));
        },
      });
  }

  private loadRecentTutors(): TutorCard[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem('tf_recent_tutors');
      return raw ? (JSON.parse(raw) as TutorCard[]) : [];
    } catch {
      return [];
    }
  }

  recordRecentView(tutor: TutorCard): void {
    const next = [
      tutor,
      ...this.recentlyViewed().filter((t) => t.id !== tutor.id),
    ].slice(0, 10);
    this.recentlyViewed.set(next);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('tf_recent_tutors', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  private loadCustomTutors(): TutorCard[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem('tf_custom_tutors');
      return raw ? (JSON.parse(raw) as TutorCard[]) : [];
    } catch {
      return [];
    }
  }

  getById(id: string): TutorCard | undefined {
    return this.tutors().find((t) => t.id === id);
  }

  addApprovedTutor(tutor: TutorCard): void {
    const custom = [
      tutor,
      ...this.loadCustomTutors().filter((t) => t.id !== tutor.id),
    ];
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('tf_custom_tutors', JSON.stringify(custom));
      } catch {
        // Ignore storage quota errors
      }
    }
    this.tutors.update((list) => [
      tutor,
      ...list.filter((t) => t.id !== tutor.id),
    ]);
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
