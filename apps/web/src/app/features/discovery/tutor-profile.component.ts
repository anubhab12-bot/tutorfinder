import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  BatchGenderMode,
  BatchSize,
  TeachingArrangement,
  TutorCommitment,
  TutorOccupation,
} from '@tutorfinder/contracts';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import { TutorCard, TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { NearbyTutorsMapComponent } from '../../shared/components/nearby-tutors-map.component';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

interface PublicTutorApiResponse {
  id: string;
  userId?: string;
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
  fees: { amount: number; billingUnit: 'HOURLY' | 'MONTHLY' | 'PER_SESSION' }[];
  areaLabel: string;
  approxCoordinates: { lat: number; lng: number };
  serviceRadiusKm: number;
  availableDays: string[];
  ratingAverage: number | null;
  ratingCount: number;
}

@Component({
  selector: 'tf-tutor-profile',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, StateBannerComponent, NearbyTutorsMapComponent],
  template: `
    <section class="wrap page">
      @if (loading() && !tutor()) {
        <tf-state-banner
          kind="loading"
          title="Loading tutor profile..."
          message="Fetching saved details from the database."
        />
      } @else if (!tutor()) {
        <tf-state-banner
          kind="error"
          title="Tutor not found"
          message="This profile may be paused, unverified, or removed."
        />
        <p><a routerLink="/find-tutors" class="btn btn-outline">Back to Find Tutors</a></p>
      } @else {
        @let t = tutor()!;
        <div class="profile-grid">
          <div class="main-col">
            <article class="card hero-card">
              <div class="hero-row">
                @if (t.profilePhotoUrl) {
                  <img [src]="t.profilePhotoUrl" [alt]="t.displayName" class="bigavatar bigavatar-img" />
                } @else {
                  <div class="bigavatar">{{ t.initials }}</div>
                }
                <div class="hero-meta">
                  <div class="name-line">
                    <h1>{{ t.displayName }}</h1>
                    <span class="pill">Verified Tutor</span>
                  </div>
                  <p class="headline">{{ workSummary(t) }}</p>
                  <p class="muted loc-line">
                    {{ cleanAreaLabel(t.areaLabel) }}
                    @if (t.distanceKm > 0) {
                      <span>· {{ t.distanceKm }} km away</span>
                    }
                  </p>
                </div>
              </div>

              <div class="stat-grid">
                <div class="stat-box">
                  <span class="stat-label">Experience</span>
                  <strong>{{ t.yearsExperience }} {{ t.yearsExperience === 1 ? 'year' : 'years' }}</strong>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Service radius</span>
                  <strong>Within {{ t.serviceRadiusKm }} km</strong>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Starting fee</span>
                  <strong>₹{{ t.startingFee }} / {{ formatUnit(t.billingUnit) }}</strong>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Rating</span>
                  <strong>
                    {{ t.ratingAverage ? t.ratingAverage + ' ★ (' + t.ratingCount + ')' : 'New Tutor' }}
                  </strong>
                </div>
              </div>

              <div class="notice">
                <strong>Verification disclosure:</strong> Identity and qualification documents
                reviewed by TutorFinder. Does not constitute a criminal background check or
                guarantee of academic outcomes.
              </div>
            </article>

            <article class="card section-card">
              <h2>About</h2>
              <div
                class="body-copy"
                [class.clamped]="!bioExpanded() && hasLongBio(t.bio)"
                [innerHTML]="t.bio"
              ></div>
              @if (hasLongBio(t.bio)) {
                <button
                  type="button"
                  class="see-more-btn"
                  (click)="bioExpanded.set(!bioExpanded())"
                >
                  {{ bioExpanded() ? 'See less' : 'See more' }}
                </button>
              }
            </article>

            <div class="detail-cards">
              <article class="card section-card">
                <h2>Academic &amp; Background</h2>
                <dl class="kv-list">
                  <div>
                    <dt>Qualification</dt>
                    <dd>{{ t.qualifications.length ? t.qualifications.join(', ') : 'Not specified' }}</dd>
                  </div>
                  <div>
                    <dt>Schooling / Institution</dt>
                    <dd>{{ t.schooling || 'Not specified' }}</dd>
                  </div>
                  <div>
                    <dt>Teaching commitment</dt>
                    <dd>{{ workSummary(t) }}</dd>
                  </div>
                  <div>
                    <dt>Languages</dt>
                    <dd>{{ t.languages.length ? t.languages.join(', ') : 'English' }}</dd>
                  </div>
                </dl>
              </article>

              <article class="card section-card">
                <h2>Teaching &amp; Batch Preferences</h2>
                <dl class="kv-list">
                  <div>
                    <dt>Teaching mode</dt>
                    <dd>{{ formatArrangements(t.arrangements) }}</dd>
                  </div>
                  <div>
                    <dt>Batch sizes</dt>
                    <dd>{{ formatBatches(t.batchSizes) }}</dd>
                  </div>
                  <div>
                    <dt>Batch gender policy</dt>
                    <dd>{{ formatGenderMode(t.batchGenderMode) }}</dd>
                  </div>
                  <div>
                    <dt>Availability</dt>
                    <dd>{{ t.availableDays.length ? t.availableDays.join(' · ') : 'Flexible / By appointment' }}</dd>
                  </div>
                </dl>
              </article>
            </div>

            <article class="card section-card">
              <h2>Subjects, Classes &amp; Boards</h2>
              <div class="taxonomy-group">
                <div>
                  <span class="tax-label">Subjects taught</span>
                  <div class="tags">
                    @for (s of t.subjects; track s) { <span class="tag">{{ s }}</span> }
                  </div>
                </div>
                <div>
                  <span class="tax-label">Classes</span>
                  <div class="tags">
                    @for (c of t.classes; track c) { <span class="chip">{{ c }}</span> }
                  </div>
                </div>
                <div>
                  <span class="tax-label">Education boards</span>
                  <div class="tags">
                    @for (b of t.boards; track b) { <span class="chip">{{ b }}</span> }
                  </div>
                </div>
              </div>
            </article>

            <article class="card section-card">
              <h2>Fee Schedule</h2>
              <div class="fee-row">
                <div>
                  <strong>Standard Tuition Fee</strong>
                  <p class="muted small">Billed {{ formatUnit(t.billingUnit) }} · Agreed fees are locked per arrangement</p>
                </div>
                <strong class="fee-amt">₹{{ t.startingFee }}</strong>
              </div>
            </article>

            <article class="card section-card">
              <h2>Approximate Service Area</h2>
              <p class="muted small">
                Public pin is privacy-fuzzed (~300 m) — exact residential address is never shown.
              </p>
              <div class="map-box">
                <tf-nearby-tutors-map
                  [tutors]="[t]"
                  [centerLat]="t.lat"
                  [centerLng]="t.lng"
                  [selectedId]="t.id"
                  [height]="260"
                />
              </div>
            </article>
          </div>

          <aside class="side-col">
            @if (isOwnProfile()) {
              <div class="card sticky">
                <span class="owner-badge">Your Live Public Profile</span>
                <h3>How parents see you</h3>
                <p class="muted small">
                  Your profile is approved and discoverable to nearby parents. Parents use the
                  <strong>Send Enquiry</strong> panel here to message you without exposing your phone
                  or exact address.
                </p>
                <div class="owner-actions">
                  <a routerLink="/messages" class="btn btn-primary full">Enquiries &amp; Admission Chat</a>
                  <a routerLink="/tutor/onboarding" class="btn btn-outline full">Edit Profile Details</a>
                  <a routerLink="/find-tutors" class="btn btn-outline full">View in Tutor Directory</a>
                </div>
              </div>
            } @else {
              <div class="card sticky">
                <h3>Send an enquiry</h3>
                <p class="muted small">
                  Contact {{ t.displayName }} about schedule, trial classes, or fees. Your phone &amp;
                  address stay private until you choose to connect.
                </p>

                @if (enquiryError()) {
                  <tf-state-banner kind="error" title="Could not send enquiry" [message]="enquiryError()" />
                }

                @if (submitted()) {
                  <tf-state-banner
                    kind="empty"
                    title="Enquiry sent!"
                    [message]="
                      maskedNotice() ||
                      'Your admission chat is now open. Personal contact details stay masked until admission is confirmed.'
                    "
                  />
                  <a
                    routerLink="/messages"
                    [queryParams]="{ enquiryId: createdEnquiryId() }"
                    class="btn btn-primary full"
                  >
                    Open Admission Chat
                  </a>
                } @else {
                  <form [formGroup]="form" (ngSubmit)="submitEnquiry()" class="enquiry-form">
                    <label>
                      <span>Subject</span>
                      <select formControlName="subject" class="field">
                        @for (s of t.subjects; track s) {
                          <option [value]="s">{{ s }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Class</span>
                      <select formControlName="classLevel" class="field">
                        @for (c of t.classes; track c) {
                          <option [value]="c">{{ c }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Preferred arrangement</span>
                      <select formControlName="arrangement" class="field">
                        @for (m of t.arrangements; track m) {
                          <option [value]="m">{{ m === HOME_VISIT ? 'Home visit' : 'Tutor location' }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Short message</span>
                      <textarea
                        formControlName="message"
                        rows="3"
                        class="field"
                        placeholder="Share preferred schedule or learning goals..."
                      ></textarea>
                      @if (form.controls.message.touched && form.controls.message.invalid) {
                        <span class="field-err">Please write at least 2 characters.</span>
                      }
                    </label>
                    <button type="submit" class="btn btn-primary full" [disabled]="form.invalid || sendingEnquiry()">
                      {{ sendingEnquiry() ? 'Sending...' : 'Send Enquiry' }}
                    </button>
                  </form>
                }
              </div>
            }
          </aside>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding: 28px 0 48px; }
    .profile-grid { display: grid; grid-template-columns: 1fr 340px; gap: 22px; align-items: start; }
    .main-col { display: grid; gap: 16px; }
    .hero-card, .section-card { padding: 24px; }
    .hero-row { display: flex; gap: 20px; align-items: center; flex-wrap: wrap; }
    .hero-meta { flex: 1; min-width: 220px; }
    .bigavatar { width: 92px; height: 92px; border-radius: 22px; display: grid; place-items: center; background: linear-gradient(140deg, #e6e3ff, #f6ebff); color: var(--purple); font: 800 32px 'Plus Jakarta Sans', sans-serif; flex-shrink: 0; }
    .bigavatar-img { object-fit: cover; border: 1px solid var(--line); }
    .name-line { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .name-line h1 { font-size: 28px; margin: 0; }
    .headline { margin: 4px 0 2px; font-weight: 600; color: var(--ink); font-size: 14px; }
    .loc-line { margin: 0; font-size: 13px; }
    .stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 18px; }
    .stat-box { background: var(--bg); border: 1px solid var(--line); border-radius: 12px; padding: 12px; display: grid; gap: 3px; }
    .stat-label { font-size: 11px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em; }
    .stat-box strong { font-size: 14px; color: var(--ink); }
    .pill { background: var(--green-soft); color: var(--green); font-size: 11px; font-weight: 800; padding: 5px 10px; border-radius: 30px; }
    .notice { margin-top: 16px; background: var(--purple-soft); border: 1px solid #d9d5ff; color: #3c349e; padding: 12px 14px; border-radius: 12px; font-size: 12px; }
    h2 { font-size: 17px; margin: 0 0 12px; }
    .body-copy { margin: 0; line-height: 1.65; color: var(--ink); position: relative; }
    .body-copy.clamped { max-height: 112px; overflow: hidden; }
    .body-copy.clamped::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 40px; background: linear-gradient(transparent, var(--white)); pointer-events: none; }
    .see-more-btn { margin-top: 8px; padding: 0; border: 0; background: transparent; color: var(--purple); font-weight: 700; font-size: 13px; cursor: pointer; }
    .detail-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .kv-list { margin: 0; display: grid; gap: 12px; }
    .kv-list dt { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: var(--muted); margin-bottom: 2px; }
    .kv-list dd { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink); }
    .taxonomy-group { display: grid; gap: 14px; }
    .tax-label { display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: var(--muted); margin-bottom: 6px; }
    .tags { display: flex; flex-wrap: wrap; gap: 7px; }
    .tag { background: var(--purple-soft); color: var(--purple); padding: 6px 11px; border-radius: 8px; font-size: 12px; font-weight: 700; }
    .chip { background: var(--bg); border: 1px solid var(--line); padding: 6px 11px; border-radius: 8px; font-size: 12px; font-weight: 600; }
    .fee-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px; border-radius: 12px; background: var(--bg); border: 1px solid var(--line); }
    .fee-amt { font-size: 22px; color: var(--purple); }
    .map-box { margin-top: 10px; }
    .sticky { position: sticky; top: 88px; display: grid; gap: 10px; }
    .owner-badge { display: inline-block; width: fit-content; background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 20px; }
    .owner-actions { display: grid; gap: 8px; margin-top: 4px; }
    .enquiry-form { display: grid; gap: 12px; margin-top: 4px; }
    .enquiry-form label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .field-err { color: var(--danger); font-size: 11px; font-weight: 600; }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .full { width: 100%; text-align: center; }
    .small { font-size: 12px; margin: 0; }
    .muted { color: var(--muted); }
    @media (max-width: 960px) {
      .profile-grid, .detail-cards { grid-template-columns: 1fr; }
      .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .sticky { position: static; }
    }
  `,
})
export class TutorProfileComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly catalog = inject(TutorCatalogService);

  readonly HOME_VISIT = TeachingArrangement.HOME_VISIT;
  readonly tutor = signal<TutorCard | null>(null);
  readonly loading = signal(false);
  readonly bioExpanded = signal(false);
  readonly submitted = signal(false);
  readonly sendingEnquiry = signal(false);
  readonly enquiryError = signal('');
  readonly maskedNotice = signal('');
  readonly createdEnquiryId = signal<string | null>(null);
  readonly isOwnProfile = computed(() => {
    const user = this.auth.user();
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    return Boolean(user && user.tutorProfileId === id);
  });

  readonly form = this.fb.nonNullable.group({
    subject: ['Mathematics', Validators.required],
    classLevel: ['Class 10', Validators.required],
    arrangement: [TeachingArrangement.HOME_VISIT, Validators.required],
    message: ['', [Validators.required, Validators.minLength(2)]],
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    const local = this.catalog.getById(id);
    if (local) {
      this.applyTutor(local);
    }
    if (!id) return;
    this.loading.set(true);
    this.api.get<PublicTutorApiResponse>(`/tutors/${id}`).subscribe({
      next: (doc) => {
        this.loading.set(false);
        const initials = doc.displayName
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p.charAt(0).toUpperCase())
          .join('');
        const mapped: TutorCard = {
          id: doc.id,
          initials: initials || 'TF',
          profilePhotoUrl: doc.profilePhotoUrl || undefined,
          displayName: doc.displayName,
          bio: doc.bio,
          schooling: doc.schooling || undefined,
          qualifications: doc.qualifications,
          yearsExperience: doc.yearsExperience,
          commitment: doc.commitment,
          partTimeOccupation: doc.partTimeOccupation ?? null,
          customJobTitle: doc.customJobTitle || undefined,
          subjects: doc.subjects,
          classes: doc.classes,
          boards: doc.boards,
          languages: doc.languages,
          arrangements: doc.arrangements,
          batchSizes: doc.batchSizes?.length ? doc.batchSizes : [BatchSize.SMALL_GROUP],
          batchGenderMode: doc.batchGenderMode,
          supportsSingleGenderBatch: doc.batchGenderMode
            ? doc.batchGenderMode !== BatchGenderMode.CO_ED
            : false,
          areaLabel: doc.areaLabel,
          lat: doc.approxCoordinates.lat,
          lng: doc.approxCoordinates.lng,
          distanceKm: local?.distanceKm ?? 0,
          serviceRadiusKm: doc.serviceRadiusKm,
          startingFee: doc.fees?.[0]?.amount ?? local?.startingFee ?? 0,
          billingUnit: doc.fees?.[0]?.billingUnit ?? local?.billingUnit ?? 'MONTHLY',
          ratingAverage: doc.ratingAverage,
          ratingCount: doc.ratingCount,
          verified: true,
          rankingScore: 95,
          availableDays: doc.availableDays?.length
            ? doc.availableDays
            : (doc.availableTimeSlots ?? []),
        };
        this.catalog.addApprovedTutor(mapped);
        this.applyTutor(mapped);
      },
      error: () => this.loading.set(false),
    });
  }

  hasLongBio(html?: string): boolean {
    if (!html) return false;
    const plain = html.replace(/<[^>]*>/g, '').trim();
    return plain.length > 220;
  }

  cleanAreaLabel(raw: string): string {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return Array.from(new Set(parts)).join(', ') || 'Approximate service area';
  }

  workSummary(t: TutorCard): string {
    const occLabels: Record<string, string> = {
      [TutorOccupation.SCHOOL_TEACHER]: 'School Teacher',
      [TutorOccupation.COLLEGE_LECTURER]: 'College Lecturer',
      [TutorOccupation.SOFTWARE_ENGINEER]: 'Software Engineer',
      [TutorOccupation.CORPORATE_PROFESSIONAL]: 'Corporate Professional',
      [TutorOccupation.GOVERNMENT_EMPLOYEE]: 'Government Employee',
      [TutorOccupation.ASPIRANT_STUDENT]: 'Aspirant / College Student',
      [TutorOccupation.OTHER]: t.customJobTitle || 'Part-time Educator',
    };
    const qual = t.qualifications?.[0];
    if (t.commitment === TutorCommitment.PART_TIME) {
      const occ = t.partTimeOccupation ? (occLabels[t.partTimeOccupation] ?? 'Part-time') : 'Part-time Tutor';
      return qual ? `${qual} · Part-time Tutor (${occ})` : `Part-time Tutor (${occ})`;
    }
    return qual ? `${qual} · Full-time Home Tutor` : 'Full-time Home Tutor';
  }

  formatUnit(unit: string): string {
    if (unit === 'PER_SESSION') return 'session';
    if (unit === 'HOURLY') return 'hour';
    return 'month';
  }

  formatArrangements(items: TeachingArrangement[]): string {
    if (!items?.length) return 'Home visit';
    return items
      .map((a) => (a === TeachingArrangement.HOME_VISIT ? 'Home visit (visits student)' : 'Tutor location'))
      .join(' & ');
  }

  formatBatches(items: BatchSize[]): string {
    if (!items?.length) return 'Small group batches';
    const labels: Record<string, string> = {
      [BatchSize.SMALL_GROUP]: 'Small group',
      [BatchSize.MEDIUM_GROUP]: 'Medium group',
      [BatchSize.LARGE_GROUP]: 'Large group',
    };
    return items.map((b) => labels[b] ?? b).join(', ');
  }

  formatGenderMode(mode?: string): string {
    if (mode === BatchGenderMode.BOYS_ONLY) return "Boys' batches only";
    if (mode === BatchGenderMode.GIRLS_ONLY) return "Girls' batches only";
    if (mode === BatchGenderMode.SEPARATE_BATCHES) return "Separate boys' & girls' batches";
    return 'Co-ed batches';
  }

  private applyTutor(t: TutorCard): void {
    this.tutor.set(t);
    this.form.patchValue({
      subject: t.subjects[0] ?? 'Mathematics',
      classLevel: t.classes[0] ?? 'Class 10',
      arrangement: t.arrangements[0] ?? TeachingArrangement.HOME_VISIT,
    });
  }

  submitEnquiry(): void {
    const t = this.tutor();
    if (!t || this.form.invalid || this.sendingEnquiry()) return;
    const token = this.auth.accessToken();
    if (!token || token.startsWith('preview-')) {
      this.enquiryError.set('Please sign in as a Parent / Guardian to send an enquiry.');
      return;
    }

    const v = this.form.getRawValue();
    this.sendingEnquiry.set(true);
    this.enquiryError.set('');

    this.api
      .post<{ enquiry: { _id: string }; wasMasked: boolean }>('/enquiries', {
        tutorId: t.id,
        subject: v.subject,
        classLevel: v.classLevel,
        arrangement: v.arrangement,
        message: v.message,
      })
      .subscribe({
        next: (res) => {
          this.sendingEnquiry.set(false);
          this.createdEnquiryId.set(res.enquiry._id);
          if (res.wasMasked) {
            this.maskedNotice.set(
              'Enquiry sent! Personal phone/email/links were masked until admission is confirmed.',
            );
          }
          this.catalog.addEnquiry({
            tutorId: t.id,
            tutorName: t.displayName,
            subject: v.subject,
            classLevel: v.classLevel,
            arrangement: v.arrangement,
            message: v.message,
            quotedFee: t.startingFee,
          });
          this.submitted.set(true);
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.sendingEnquiry.set(false);
          const msg = err?.error?.message;
          this.enquiryError.set(
            Array.isArray(msg)
              ? msg.join(', ')
              : (msg ?? 'Could not send enquiry. Please try again.'),
          );
        },
      });
  }
}
