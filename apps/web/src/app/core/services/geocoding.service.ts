import { Injectable } from '@angular/core';

export interface GeocodedPoint {
  lat: number;
  lng: number;
  label?: string;
}

const CACHE_KEY = 'tf_geocode_cache_v1';

@Injectable({ providedIn: 'root' })
export class GeocodingService {
  private readonly memoryCache = new Map<string, GeocodedPoint>();
  private readonly inflight = new Map<string, Promise<GeocodedPoint | null>>();

  constructor() {
    this.hydrateCache();
  }

  async geocodePincode(
    pincode: string,
    city?: string,
    state?: string,
  ): Promise<GeocodedPoint | null> {
    const clean = (pincode ?? '').replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) return null;

    const cacheKey = `pin:${clean}`;
    const cached = this.memoryCache.get(cacheKey);
    if (cached) return cached;

    const pending = this.inflight.get(cacheKey);
    if (pending) return pending;

    const task = (async (): Promise<GeocodedPoint | null> => {
      try {
        const primaryUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&postalcode=${encodeURIComponent(clean)}&country=India`;
        const primary = await this.fetchFirst(primaryUrl);
        if (primary) {
          this.saveCache(cacheKey, primary);
          return primary;
        }

        const query = [clean, city, state, 'India'].filter(Boolean).join(', ');
        const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
        const fallback = await this.fetchFirst(fallbackUrl);
        if (fallback) {
          this.saveCache(cacheKey, fallback);
          return fallback;
        }
        return null;
      } finally {
        this.inflight.delete(cacheKey);
      }
    })();

    this.inflight.set(cacheKey, task);
    return task;
  }

  async geocodeArea(opts: {
    pincode?: string;
    city?: string;
    state?: string;
  }): Promise<GeocodedPoint | null> {
    if (opts.pincode && /^\d{6}$/.test(opts.pincode.trim())) {
      const byPin = await this.geocodePincode(opts.pincode, opts.city, opts.state);
      if (byPin) return byPin;
    }

    const query = [opts.city, opts.state, 'India'].filter(Boolean).join(', ');
    if (!query || query === 'India') return null;

    const cacheKey = `area:${query.toLowerCase()}`;
    const cached = this.memoryCache.get(cacheKey);
    if (cached) return cached;

    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const hit = await this.fetchFirst(url);
    if (hit) {
      this.saveCache(cacheKey, hit);
    }
    return hit;
  }

  private async fetchFirst(url: string): Promise<GeocodedPoint | null> {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      const rows = (await res.json()) as {
        lat?: string;
        lon?: string;
        display_name?: string;
      }[];
      const first = rows?.[0];
      if (!first?.lat || !first?.lon) return null;
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return { lat, lng, label: first.display_name };
    } catch {
      return null;
    }
  }

  private hydrateCache(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, GeocodedPoint>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v && Number.isFinite(v.lat) && Number.isFinite(v.lng)) {
          this.memoryCache.set(k, v);
        }
      }
    } catch {
      // Ignore malformed cache
    }
  }

  private saveCache(key: string, point: GeocodedPoint): void {
    this.memoryCache.set(key, point);
    if (typeof localStorage === 'undefined') return;
    try {
      const obj: Record<string, GeocodedPoint> = {};
      for (const [k, v] of this.memoryCache.entries()) {
        obj[k] = v;
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
    } catch {
      // Ignore storage quota errors
    }
  }
}
