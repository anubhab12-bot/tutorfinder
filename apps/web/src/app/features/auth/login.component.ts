import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UserRole } from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

@Component({
  selector: 'tf-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateBannerComponent],
  template: `
    <section class="form-wrap">
      <div class="card form-card">
        <h1>Sign in to TutorFinder</h1>
        <p class="muted">Access your parent, tutor, or admin workspace.</p>

        @if (error()) {
          <tf-state-banner kind="error" title="Sign in failed" [message]="error()" />
        }

        <form [formGroup]="form" (ngSubmit)="submit()">
          <label>
            <span>Email</span>
            <input type="email" formControlName="email" class="field" placeholder="you@example.com" />
          </label>
          <label>
            <span>Password</span>
            <input type="password" formControlName="password" class="field" placeholder="••••••••" />
          </label>
          <label>
            <span>Workspace role (preview switcher)</span>
            <select formControlName="role" class="field">
              <option [value]="UserRole.PARENT">Parent / Guardian</option>
              <option [value]="UserRole.TUTOR">Tutor</option>
              <option [value]="UserRole.ADMIN">Admin</option>
            </select>
          </label>
          <button type="submit" class="btn btn-primary full" [disabled]="form.invalid">
            Sign in
          </button>
        </form>

        <p class="footer-note muted">
          New to TutorFinder? <a routerLink="/register" class="link">Create an account</a>
        </p>
      </div>
    </section>
  `,
  styles: `
    .form-wrap { max-width: 460px; margin: 52px auto; padding: 0 16px; }
    .form-card { padding: 30px; box-shadow: var(--shadow); }
    h1 { font-size: 26px; margin-bottom: 6px; }
    form { display: grid; gap: 14px; margin-top: 18px; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 11px; }
    .full { width: 100%; margin-top: 6px; }
    .footer-note { margin-top: 18px; text-align: center; }
    .link { color: var(--purple); font-weight: 700; }
    .muted { color: var(--muted); }
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly UserRole = UserRole;
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: [UserRole.PARENT, Validators.required],
  });

  submit(): void {
    if (this.form.invalid) return;
    const { email, role } = this.form.getRawValue();
    this.auth.setSession(
      {
        id: 'preview-user',
        fullName: email.split('@')[0],
        email,
        role,
      },
      'preview-session-token',
    );

    const target =
      role === UserRole.ADMIN
        ? '/admin'
        : role === UserRole.TUTOR
          ? '/tutor/dashboard'
          : '/parent/dashboard';
    this.router.navigateByUrl(target);
  }
}
