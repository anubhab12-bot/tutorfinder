import { Injectable, computed, signal } from '@angular/core';
import { ChildRequirement, UserRole } from '@tutorfinder/contracts';

export interface AuthUser {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: UserRole;
  authProvider?: 'LOCAL' | 'GOOGLE' | 'MOBILE_OTP';
  locality?: string;
  city?: string;
  state?: string;
  pincode?: string;
  tutorProfileId?: string;
  defaultLat?: number | null;
  defaultLng?: number | null;
  locationConsentGranted?: boolean;
  children?: ChildRequirement[];
}

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly _user = signal<AuthUser | null>(this.loadStoredUser());
  private readonly _accessToken = signal<string | null>(
    typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem('tf_access_token')
      : null,
  );

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);

  setSession(user: AuthUser, token: string): void {
    this._user.set(user);
    this._accessToken.set(token);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('tf_user', JSON.stringify(user));
      sessionStorage.setItem('tf_access_token', token);
    }
  }

  updateUserLocation(lat: number, lng: number): void {
    const current = this._user();
    if (!current) return;
    const updated: AuthUser = {
      ...current,
      defaultLat: lat,
      defaultLng: lng,
      locationConsentGranted: true,
    };
    this._user.set(updated);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('tf_user', JSON.stringify(updated));
    }
  }

  clearSession(): void {
    this._user.set(null);
    this._accessToken.set(null);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('tf_user');
      sessionStorage.removeItem('tf_access_token');
    }
  }

  private loadStoredUser(): AuthUser | null {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    try {
      const raw = sessionStorage.getItem('tf_user');
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }
}
