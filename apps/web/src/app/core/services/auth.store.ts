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

const STORAGE_USER_KEY = 'tf_user';
const STORAGE_TOKEN_KEY = 'tf_access_token';
const STORAGE_PROFILES_KEY = 'tf_saved_profiles';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly _user = signal<AuthUser | null>(this.loadStoredUser());
  private readonly _accessToken = signal<string | null>(
    typeof localStorage !== 'undefined'
      ? localStorage.getItem(STORAGE_TOKEN_KEY)
      : null,
  );

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);

  setSession(user: AuthUser, token: string): void {
    this._user.set(user);
    this._accessToken.set(token);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
      localStorage.setItem(STORAGE_TOKEN_KEY, token);
    }
    this.saveProfile(user);
  }

  saveProfile(user: AuthUser): void {
    if (typeof localStorage === 'undefined') return;
    const key = this.buildProfileKey(user.role, user);
    if (!key) return;
    const map = this.loadProfileMap();
    const existing = map[key];
    const merged: AuthUser = {
      ...existing,
      ...user,
      children:
        user.children && user.children.length > 0
          ? user.children
          : (existing?.children ?? []),
      tutorProfileId: user.tutorProfileId ?? existing?.tutorProfileId,
      locality: user.locality || existing?.locality,
      city: user.city || existing?.city,
      state: user.state || existing?.state,
      pincode: user.pincode || existing?.pincode,
      defaultLat: user.defaultLat ?? existing?.defaultLat,
      defaultLng: user.defaultLng ?? existing?.defaultLng,
      locationConsentGranted:
        user.locationConsentGranted ?? existing?.locationConsentGranted,
    };
    map[key] = merged;
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  }

  findSavedProfile(
    role: UserRole,
    lookup: {
      email?: string;
      phone?: string;
      authProvider?: 'LOCAL' | 'GOOGLE' | 'MOBILE_OTP';
    },
  ): AuthUser | null {
    if (typeof localStorage === 'undefined') return null;
    const key = this.buildProfileKey(role, lookup);
    if (!key) return null;
    return this.loadProfileMap()[key] ?? null;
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
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
    }
    this.saveProfile(updated);
  }

  clearSession(): void {
    this._user.set(null);
    this._accessToken.set(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_USER_KEY);
      localStorage.removeItem(STORAGE_TOKEN_KEY);
    }
  }

  private buildProfileKey(
    role: UserRole,
    lookup: {
      email?: string;
      phone?: string;
      authProvider?: 'LOCAL' | 'GOOGLE' | 'MOBILE_OTP';
    },
  ): string | null {
    const email = lookup.email?.trim().toLowerCase();
    if (email) return `${role}:email:${email}`;
    const phone = lookup.phone?.replace(/\s+/g, '');
    if (phone) return `${role}:phone:${phone}`;
    if (lookup.authProvider === 'GOOGLE') return `${role}:google`;
    return null;
  }

  private loadProfileMap(): Record<string, AuthUser> {
    if (typeof localStorage === 'undefined') return {};
    try {
      const raw = localStorage.getItem(STORAGE_PROFILES_KEY);
      return raw ? (JSON.parse(raw) as Record<string, AuthUser>) : {};
    } catch {
      return {};
    }
  }

  private loadStoredUser(): AuthUser | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    try {
      const raw = localStorage.getItem(STORAGE_USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }
}
