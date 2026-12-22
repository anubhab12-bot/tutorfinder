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
        <p class="muted">Choose your role to get started.</p>

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="role-grid">
            <button
              type="button"
              class="role-card"
              [class.selected]="form.controls.role.value === UserRole.PARENT"
              (click)="form.controls.role.setValue(UserRole.PARENT)"
            >
              <strong>Parent / Guardian</strong>
              <span>Find verified local tutors</span>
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

          <label>
            <span>Full name</span>
            <input formControlName="fullName" class="field" placeholder="Your full name" />
          </label>
          <label>
            <span>Email</span>
            <input type="email" formControlName="email" class="field" placeholder="you@example.com" />
          </label>
          <label>
            <span>Password (min 8 chars)</span>
            <input type="password" formControlName="password" class="field" placeholder="••••••••" />
          </label>
          <button type="submit" class="btn btn-primary full" [disabled]="form.invalid">
            Create Account
          </button>
        </form>

        <p class="footer-note muted">
          Already have an account? <a routerLink="/login" class="link">Sign in</a>
        </p>
      </div>
    </section>
  `,
  styles: `
    .form-wrap { max-width: 500px; margin: 48px auto; padding: 0 16px; }
    .form-card { padding: 30px; box-shadow: var(--shadow); }
    h1 { font-size: 26px; margin-bottom: 6px; }
    form { display: grid; gap: 14px; margin-top: 18px; }
    .role-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .role-card { text-align: left; padding: 14px; border-radius: 12px; border: 1px solid var(--line); background: var(--white); cursor: pointer; display: flex; flex-direction: column; gap: 4px; }
    .role-card span { font-size: 12px; color: var(--muted); }
    .role-card.selected { border-color: var(--purple); background: var(--purple-soft); color: var(--purple); }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 11px; }
    .full { width: 100%; margin-top: 6px; }
    .footer-note { margin-top: 18px; text-align: center; }
    .link { color: var(--purple); font-weight: 700; }
    .muted { color: var(--muted); }
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly UserRole = UserRole;

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: [UserRole.PARENT, Validators.required],
  });

  submit(): void {
    if (this.form.invalid) return;
    const { fullName, email, role } = this.form.getRawValue();
    this.auth.setSession({ id: 'new-user', fullName, email, role }, 'preview-session-token');
    this.router.navigateByUrl(
      role === UserRole.TUTOR ? '/tutor/onboarding' : '/find-tutors',
    );
  }
}
