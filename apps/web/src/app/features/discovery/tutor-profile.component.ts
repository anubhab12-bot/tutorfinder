import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BatchSize, TeachingArrangement } from '@tutorfinder/contracts';
import { ApiService } from '../../core/services/api.service';
import { TutorCard, TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

interface PublicTutorApiResponse {
  id: string;
  displayName: string;
  profilePhotoUrl?: string;
  bio: string;
  qualifications: string[];
  yearsExperience: number;
  subjects: string[];
  classes: string[];
  boards: string[];
  languages: string[];
  arrangements: TeachingArrangement[];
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
  imports: [RouterLink, ReactiveFormsModule, StateBannerComponent],
  template: `
    <section class="wrap page">
      @if (loading()) {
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
            <article class="card">
              <div class="hero-row">
                @if (t.profilePhotoUrl) {
                  <img [src]="t.profilePhotoUrl" [alt]="t.displayName" class="bigavatar bigavatar-img" />
                } @else {
                  <div class="bigavatar">{{ t.initials }}</div>
                }
                <div>
                  <div class="name-line">
                    <h1>{{ t.displayName }}</h1>
                    <span class="pill">Verified</span>
                  </div>
                  <p class="muted">{{ t.areaLabel }} · {{ t.distanceKm }} km away</p>
                  <div class="stats">
                    <span><strong>{{ t.yearsExperience }} yrs</strong> experience</span>
                    <span><strong>{{ t.serviceRadiusKm }} km</strong> radius</span>
                    <span>
                      <strong>{{ t.ratingAverage ?? 'New' }}</strong>
                      {{ t.ratingAverage ? '(' + t.ratingCount + ' reviews)' : 'No reviews yet' }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="notice">
                <strong>Verification disclosure:</strong> Identity and qualification documents
                reviewed by TutorFinder. Does not constitute a criminal background check or
                guarantee of academic outcomes.
              </div>

              <h2>About</h2>
              <p>{{ t.bio }}</p>

              <h2>Subjects, classes &amp; boards</h2>
              <div class="tags">
                @for (s of t.subjects; track s) { <span class="tag">{{ s }}</span> }
                @for (c of t.classes; track c) { <span class="chip">{{ c }}</span> }
                @for (b of t.boards; track b) { <span class="chip">{{ b }}</span> }
              </div>

              <h2>Fee details</h2>
              <div class="fee-row">
                <span>Standard fee ({{ t.billingUnit.toLowerCase().replace('_', ' ') }})</span>
                <strong>₹{{ t.startingFee }}</strong>
              </div>

              <h2>Availability</h2>
              <p class="muted">{{ t.availableDays.join(' · ') }}</p>
            </article>
          </div>

          <aside class="side-col">
            <div class="card sticky">
              <h3>Send an enquiry</h3>
              <p class="muted">Enquiry is saved safely even if notifications are delayed.</p>

              @if (submitted()) {
                <tf-state-banner
                  kind="empty"
                  title="Enquiry sent!"
                  message="Track its status anytime in your Parent Dashboard."
                />
                <a routerLink="/parent/dashboard" class="btn btn-primary full">Go to Dashboard</a>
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
                  </label>
                  <button type="submit" class="btn btn-primary full" [disabled]="form.invalid">
                    Send Enquiry
                  </button>
                </form>
              }
            </div>
          </aside>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding: 28px 0 48px; }
    .profile-grid { display: grid; grid-template-columns: 1fr 340px; gap: 22px; align-items: start; }
    .hero-row { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
    .bigavatar { width: 88px; height: 88px; border-radius: 22px; display: grid; place-items: center; background: linear-gradient(140deg, #e6e3ff, #f6ebff); color: var(--purple); font: 800 30px 'Plus Jakarta Sans', sans-serif; }
    .bigavatar-img { object-fit: cover; border: 1px solid var(--line); }
    .name-line { display: flex; align-items: center; gap: 10px; }
    .name-line h1 { font-size: 28px; }
    .stats { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 8px; font-size: 13px; }
    .pill { background: var(--green-soft); color: var(--green); font-size: 11px; font-weight: 800; padding: 5px 9px; border-radius: 30px; }
    .notice { margin: 18px 0; background: var(--purple-soft); border: 1px solid #d9d5ff; color: #3c349e; padding: 12px; border-radius: 12px; font-size: 12px; }
    h2 { font-size: 18px; margin: 18px 0 8px; }
    .tags { display: flex; flex-wrap: wrap; gap: 7px; }
    .tag { background: var(--purple-soft); color: var(--purple); padding: 5px 10px; border-radius: 8px; font-size: 12px; font-weight: 700; }
    .chip { background: var(--bg); border: 1px solid var(--line); padding: 5px 10px; border-radius: 8px; font-size: 12px; }
    .fee-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--line); }
    .sticky { position: sticky; top: 88px; }
    .enquiry-form { display: grid; gap: 12px; margin-top: 12px; }
    .enquiry-form label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .full { width: 100%; margin-top: 8px; }
    .muted { color: var(--muted); }
    @media (max-width: 900px) {
      .profile-grid { grid-template-columns: 1fr; }
      .sticky { position: static; }
    }
  `,
})
export class TutorProfileComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly catalog = inject(TutorCatalogService);

  readonly HOME_VISIT = TeachingArrangement.HOME_VISIT;
  readonly tutor = signal<TutorCard | null>(null);
  readonly loading = signal(false);
  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    subject: ['Mathematics', Validators.required],
    classLevel: ['Class 10', Validators.required],
    arrangement: [TeachingArrangement.HOME_VISIT, Validators.required],
    message: ['', [Validators.required, Validators.minLength(5)]],
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    const local = this.catalog.getById(id);
    if (local) {
      this.applyTutor(local);
      return;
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
          qualifications: doc.qualifications,
          yearsExperience: doc.yearsExperience,
          subjects: doc.subjects,
          classes: doc.classes,
          boards: doc.boards,
          languages: doc.languages,
          arrangements: doc.arrangements,
          batchSizes: [BatchSize.SMALL_GROUP],
          supportsSingleGenderBatch: false,
          areaLabel: doc.areaLabel,
          lat: doc.approxCoordinates.lat,
          lng: doc.approxCoordinates.lng,
          distanceKm: 0,
          serviceRadiusKm: doc.serviceRadiusKm,
          startingFee: doc.fees?.[0]?.amount ?? 0,
          billingUnit: doc.fees?.[0]?.billingUnit ?? 'MONTHLY',
          ratingAverage: doc.ratingAverage,
          ratingCount: doc.ratingCount,
          verified: true,
          rankingScore: 95,
          availableDays: doc.availableDays ?? [],
        };
        this.catalog.addApprovedTutor(mapped);
        this.applyTutor(mapped);
      },
      error: () => this.loading.set(false),
    });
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
    if (!t || this.form.invalid) return;
    const v = this.form.getRawValue();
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
  }
}
