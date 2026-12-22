import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

@Component({
  selector: 'tf-tutor-onboarding',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateBannerComponent],
  template: `
    <section class="wrap page">
      <div class="card wizard">
        <h1>Tutor onboarding</h1>
        <p class="muted">Complete your profile to submit for administrator verification.</p>

        <div class="steps" aria-label="Onboarding progress">
          @for (s of [1, 2, 3, 4]; track s) {
            <div class="step" [class.done]="step() >= s"></div>
          }
        </div>

        @if (submitted()) {
          <tf-state-banner
            kind="empty"
            title="Submitted for verification"
            message="Status is now PENDING_VERIFICATION. Your profile appears publicly only after admin approval."
          />
          <a routerLink="/tutor/dashboard" class="btn btn-primary">Go to Tutor Dashboard</a>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()">
            @if (step() === 1) {
              <h2>1. Profile &amp; qualifications</h2>
              <label><span>Display name</span><input formControlName="displayName" class="field" /></label>
              <label><span>Qualifications</span><input formControlName="qualifications" class="field" placeholder="e.g. M.Sc. Maths, B.Ed." /></label>
              <label><span>Years of experience</span><input type="number" formControlName="experience" class="field" /></label>
            } @else if (step() === 2) {
              <h2>2. Subjects, classes &amp; boards</h2>
              <label><span>Subjects</span><input formControlName="subjects" class="field" placeholder="Mathematics, Physics" /></label>
              <label><span>Classes</span><input formControlName="classes" class="field" placeholder="Class 9, Class 10" /></label>
              <label><span>Education boards</span><input formControlName="boards" class="field" placeholder="CBSE, ICSE" /></label>
            } @else if (step() === 3) {
              <h2>3. Fees, arrangement &amp; service radius</h2>
              <label><span>Monthly fee (₹)</span><input type="number" formControlName="monthlyFee" class="field" /></label>
              <label><span>General service area (approx.)</span><input formControlName="areaLabel" class="field" placeholder="e.g. Salt Lake Sector II" /></label>
              <label><span>Service radius (km)</span><input type="number" formControlName="radiusKm" class="field" /></label>
            } @else {
              <h2>4. Verification documents</h2>
              <div class="notice">
                Uploaded identity &amp; qualification documents are stored privately and visible only to you and authorized admins. Exact residential addresses are never shown publicly.
              </div>
              <label><span>Document reference</span><input type="file" class="field" accept=".pdf,.jpg,.jpeg,.png" /></label>
            }

            <div class="actions">
              @if (step() > 1) {
                <button type="button" class="btn btn-outline" (click)="step.set(step() - 1)">Back</button>
              }
              @if (step() < 4) {
                <button type="button" class="btn btn-primary" (click)="step.set(step() + 1)">Next step</button>
              } @else {
                <button type="submit" class="btn btn-primary" [disabled]="form.invalid">Submit for Review</button>
              }
            </div>
          </form>
        }
      </div>
    </section>
  `,
  styles: `
    .page { padding: 36px 0; }
    .wizard { max-width: 640px; margin: 0 auto; padding: 30px; box-shadow: var(--shadow); }
    h1 { font-size: 28px; }
    h2 { font-size: 18px; margin-bottom: 12px; }
    .steps { display: flex; gap: 8px; margin: 20px 0; }
    .step { height: 6px; flex: 1; border-radius: 6px; background: var(--line); }
    .step.done { background: var(--purple); }
    form { display: grid; gap: 14px; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 11px; background: var(--white); }
    .notice { background: var(--purple-soft); border: 1px solid #d9d5ff; color: #3c349e; padding: 12px; border-radius: 12px; font-size: 12px; }
    .actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
    .muted { color: var(--muted); }
  `,
})
export class TutorOnboardingComponent {
  readonly step = signal(1);
  readonly submitted = signal(false);

  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    displayName: ['Ananya Roy', Validators.required],
    qualifications: ['M.Sc. Mathematics, B.Ed.', Validators.required],
    experience: [8, Validators.required],
    subjects: ['Mathematics, Physics', Validators.required],
    classes: ['Class 9, Class 10', Validators.required],
    boards: ['CBSE, ICSE', Validators.required],
    monthlyFee: [4500, Validators.required],
    areaLabel: ['Salt Lake Sector II', Validators.required],
    radiusKm: [6, Validators.required],
  });

  submit(): void {
    this.submitted.set(true);
  }
}
