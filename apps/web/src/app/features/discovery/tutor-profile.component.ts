import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TeachingArrangement } from '@tutorfinder/contracts';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

@Component({
  selector: 'tf-tutor-profile',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, StateBannerComponent],
  template: `
    <section class="wrap page">
      @if (!tutor) {
        <tf-state-banner
          kind="error"
          title="Tutor not found"
          message="This profile may be paused, unverified, or removed."
        />
        <p><a routerLink="/find-tutors" class="btn btn-outline">Back to Find Tutors</a></p>
      } @else {
        <div class="profile-grid">
          <div class="main-col">
            <article class="card">
              <div class="hero-row">
                <div class="bigavatar">{{ tutor.initials }}</div>
                <div>
                  <div class="name-line">
                    <h1>{{ tutor.displayName }}</h1>
                    <span class="pill">Verified</span>
                  </div>
                  <p class="muted">{{ tutor.areaLabel }} · {{ tutor.distanceKm }} km away</p>
                  <div class="stats">
                    <span><strong>{{ tutor.yearsExperience }} yrs</strong> experience</span>
                    <span><strong>{{ tutor.serviceRadiusKm }} km</strong> radius</span>
                    <span>
                      <strong>{{ tutor.ratingAverage ?? 'New' }}</strong>
                      {{ tutor.ratingAverage ? '(' + tutor.ratingCount + ' reviews)' : 'No reviews yet' }}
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
              <p>{{ tutor.bio }}</p>

              <h2>Subjects, classes &amp; boards</h2>
              <div class="tags">
                @for (s of tutor.subjects; track s) { <span class="tag">{{ s }}</span> }
                @for (c of tutor.classes; track c) { <span class="chip">{{ c }}</span> }
                @for (b of tutor.boards; track b) { <span class="chip">{{ b }}</span> }
              </div>

              <h2>Fee details</h2>
              <div class="fee-row">
                <span>Standard fee ({{ tutor.billingUnit.toLowerCase().replace('_', ' ') }})</span>
                <strong>₹{{ tutor.startingFee }}</strong>
              </div>

              <h2>Availability</h2>
              <p class="muted">{{ tutor.availableDays.join(' · ') }}</p>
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
                      @for (s of tutor.subjects; track s) {
                        <option [value]="s">{{ s }}</option>
                      }
                    </select>
                  </label>
                  <label>
                    <span>Class</span>
                    <select formControlName="classLevel" class="field">
                      @for (c of tutor.classes; track c) {
                        <option [value]="c">{{ c }}</option>
                      }
                    </select>
                  </label>
                  <label>
                    <span>Preferred arrangement</span>
                    <select formControlName="arrangement" class="field">
                      @for (m of tutor.arrangements; track m) {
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
  private readonly catalog = inject(TutorCatalogService);

  readonly HOME_VISIT = TeachingArrangement.HOME_VISIT;
  readonly tutor = this.catalog.getById(this.route.snapshot.paramMap.get('id') ?? '');
  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    subject: [this.tutor?.subjects[0] ?? 'Mathematics', Validators.required],
    classLevel: [this.tutor?.classes[0] ?? 'Class 10', Validators.required],
    arrangement: [
      this.tutor?.arrangements[0] ?? TeachingArrangement.HOME_VISIT,
      Validators.required,
    ],
    message: ['', [Validators.required, Validators.minLength(5)]],
  });

  submitEnquiry(): void {
    if (!this.tutor || this.form.invalid) return;
    const v = this.form.getRawValue();
    this.catalog.addEnquiry({
      tutorId: this.tutor.id,
      tutorName: this.tutor.displayName,
      subject: v.subject,
      classLevel: v.classLevel,
      arrangement: v.arrangement,
      message: v.message,
      quotedFee: this.tutor.startingFee,
    });
    this.submitted.set(true);
  }
}
