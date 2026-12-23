import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UserRole } from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';

@Component({
  selector: 'tf-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="form-wrap">
      <div class="card form-card">
        <h1>Create your TutorFinder account</h1>
        <p class="muted">
          Quick sign-up — parents add location and children's details right after creating an account.
        </p>

        <div class="quick-auth">
          <button type="button" class="btn btn-outline" (click)="googleSignup()">
            Continue with Google
          </button>
          <a routerLink="/login" class="btn btn-outline">Sign up with Mobile OTP</a>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="role-grid">
            <button
              type="button"
              class="role-card"
              [class.selected]="form.controls.role.value === UserRole.PARENT"
              (click)="form.controls.role.setValue(UserRole.PARENT)"
            >
              <strong>Parent / Guardian</strong>
              <span>Find verified nearby tutors</span>
            </button>
            <button
              type="button"
              class="role-card"
              [class.selected]="form.controls.role.value === UserRole.TUTOR"
              (click)="form.controls.role.setValue(UserRole.TUTOR)"
            >
              <strong>Tutor</strong>
              <span>Create profile &amp; receive enquiries</span>
            </button>
          </div>

          <div class="two-col">
            <label>
              <span>Full name</span>
              <input formControlName="fullName" class="field" placeholder="Parent / Tutor name" />
            </label>
            <label>
              <span>Mobile number</span>
              <input formControlName="phone" class="field" placeholder="+91 98765 43210" />
            </label>
          </div>

          <div class="two-col">
            <label>
              <span>Email</span>
              <input type="email" formControlName="email" class="field" placeholder="you@example.com" />
            </label>
            <label>
              <span>Password (min 8 chars)</span>
              <input type="password" formControlName="password" class="field" placeholder="••••••••" />
            </label>
          </div>

          <label>
            <span>Pincode (6 digits)</span>
            <input
              type="text"
              formControlName="pincode"
              maxlength="6"
              inputmode="numeric"
              class="field"
              placeholder="e.g. 700091"
            />
          </label>

          <button type="submit" class="btn btn-primary full" [disabled]="form.invalid">
            Continue
          </button>
        </form>

        <p class="footer-note muted">
          Already have an account? <a routerLink="/login" class="link">Sign in</a>
        </p>
      </div>
    </section>
  `,
  styles: `
    .form-wrap { max-width: 560px; margin: 44px auto; padding: 0 16px; }
    .form-card { padding: 30px; box-shadow: var(--shadow); display: grid; gap: 16px; }
    h1 { font-size: 26px; }
    .quick-auth, .role-grid, .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    form { display: grid; gap: 14px; }
    .role-card { text-align: left; padding: 14px; border-radius: 12px; border: 1px solid var(--line); background: var(--white); cursor: pointer; display: flex; flex-direction: column; gap: 4px; }
    .role-card span { font-size: 12px; color: var(--muted); }
    .role-card.selected { border-color: var(--purple); background: var(--purple-soft); color: var(--purple); }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .full { width: 100%; margin-top: 4px; }
    .footer-note { text-align: center; margin: 0; }
    .link { color: var(--purple); font-weight: 700; }
    .muted { color: var(--muted); }
    @media (max-width: 640px) { .two-col, .role-grid, .quick-auth { grid-template-columns: 1fr; } }
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly UserRole = UserRole;

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    phone: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    pincode: ['', [Validators.pattern(/^\d{6}$/)]],
    role: [UserRole.PARENT, Validators.required],
  });

  googleSignup(): void {
    const role = this.form.controls.role.value;
    const saved = this.auth.findSavedProfile(role, {
      email: 'parent.google@example.com',
      authProvider: 'GOOGLE',
    });
    const user = saved ?? {
      id: 'google-new-user',
      fullName: 'Google User',
      email: 'parent.google@example.com',
      role,
      authProvider: 'GOOGLE' as const,
      children: [],
    };
    this.auth.setSession(user, 'preview-google-session');
    if (role === UserRole.TUTOR && user.tutorProfileId) {
      this.router.navigate(['/tutor', user.tutorProfileId]);
      return;
    }
    if (role === UserRole.PARENT && user.children && user.children.length > 0) {
      this.router.navigate(['/find-tutors'], { queryParams: { suggested: 1 } });
      return;
    }
    this.router.navigateByUrl(
      role === UserRole.TUTOR ? '/tutor/onboarding' : '/parent/onboarding',
    );
  }

  submit(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const saved = this.auth.findSavedProfile(raw.role, {
      email: raw.email,
      phone: raw.phone || undefined,
      authProvider: 'LOCAL',
    });
    const user = {
      ...saved,
      id: saved?.id ?? 'registered-user',
      fullName: raw.fullName,
      email: raw.email,
      phone: raw.phone || saved?.phone || undefined,
      pincode: raw.pincode || saved?.pincode || undefined,
      role: raw.role,
      authProvider: 'LOCAL' as const,
      children: saved?.children ?? [],
    };
    this.auth.setSession(user, 'preview-session-token');

    if (raw.role === UserRole.TUTOR && user.tutorProfileId) {
      this.router.navigate(['/tutor', user.tutorProfileId]);
      return;
    }
    if (raw.role === UserRole.PARENT && user.children.length > 0) {
      this.router.navigate(['/find-tutors'], { queryParams: { suggested: 1 } });
      return;
    }
    this.router.navigateByUrl(
      raw.role === UserRole.TUTOR ? '/tutor/onboarding' : '/parent/onboarding',
    );
  }
}
