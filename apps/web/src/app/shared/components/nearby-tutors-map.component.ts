import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { TutorCard } from '../../core/services/tutor-catalog.service';

@Component({
  selector: 'tf-nearby-tutors-map',
  standalone: true,
  template: `
    <div class="tf-map-wrap">
      <div
        #mapEl
        class="tf-leaflet-map"
        [style.height.px]="height()"
        role="region"
        aria-label="Interactive nearby tutors map"
      ></div>
      <button
        type="button"
        class="tf-reset-loc-btn"
        title="Reset to my current location"
        aria-label="Reset to my current location"
        [disabled]="locating()"
        (click)="resetToMyLocation()"
      >
        {{ locating() ? '…' : '◎' }}
      </button>
    </div>
  `,
  styles: `
    .tf-map-wrap {
      position: relative;
      width: 100%;
    }
    .tf-leaflet-map {
      width: 100%;
      border-radius: 14px;
      border: 1px solid var(--line);
      overflow: hidden;
      z-index: 1;
    }
    .tf-reset-loc-btn {
      position: absolute;
      right: 12px;
      bottom: 26px;
      z-index: 500;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid var(--line);
      background: #ffffff;
      color: #1e3a8a;
      font-size: 20px;
      font-weight: 700;
      display: grid;
      place-items: center;
      cursor: pointer;
      box-shadow: 0 3px 12px rgba(17, 24, 39, 0.18);
      transition: transform 0.12s ease, background 0.12s ease;
    }
    .tf-reset-loc-btn:hover:not(:disabled) {
      background: #f8fafc;
      transform: scale(1.05);
    }
    .tf-reset-loc-btn:disabled {
      opacity: 0.65;
      cursor: wait;
    }
    :host ::ng-deep .tf-user-dot {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #2563eb;
      border: 3px solid #ffffff;
      box-shadow: 0 0 0 8px rgba(37, 99, 235, 0.24), 0 2px 8px rgba(0, 0, 0, 0.3);
      animation: tfPulse 2s ease-out infinite;
    }
    @keyframes tfPulse {
      0% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.45), 0 2px 8px rgba(0, 0, 0, 0.25); }
      100% { box-shadow: 0 0 0 20px rgba(37, 99, 235, 0), 0 2px 8px rgba(0, 0, 0, 0.25); }
    }
    :host ::ng-deep .tf-price-pin {
      background: #ffffff;
      color: #1e3a8a;
      border: 2px solid #1e3a8a;
      border-radius: 20px;
      padding: 4px 9px;
      font: 800 12px/1 'Plus Jakarta Sans', system-ui, sans-serif;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(23, 25, 45, 0.18);
      transform: translate(-50%, -50%);
      transition: transform 0.15s ease, background 0.15s ease, color 0.15s ease;
      cursor: pointer;
    }
    :host ::ng-deep .tf-price-pin.active {
      background: #1e3a8a;
      color: #ffffff;
      transform: translate(-50%, -50%) scale(1.16);
      z-index: 999 !important;
    }
    :host ::ng-deep .tf-popup {
      font-family: 'DM Sans', system-ui, sans-serif;
      min-width: 190px;
    }
    :host ::ng-deep .tf-popup strong {
      display: block;
      font-size: 14px;
      color: #17192d;
      margin-bottom: 2px;
    }
    :host ::ng-deep .tf-popup span {
      display: block;
      font-size: 12px;
      color: #5c6075;
      margin-bottom: 6px;
    }
    :host ::ng-deep .tf-popup button {
      background: #1e3a8a;
      color: #fff;
      border: 0;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
  `,
})
export class NearbyTutorsMapComponent implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');

  readonly centerLat = input.required<number>();
  readonly centerLng = input.required<number>();
  readonly radiusKm = input<number>(6);
  readonly height = input<number>(460);
  readonly tutors = input.required<TutorCard[]>();
  readonly selectedId = input<string | null>(null);
  readonly allowClickToMove = input<boolean>(true);

  readonly tutorSelected = output<string>();
  readonly centerChanged = output<{ lat: number; lng: number }>();
  readonly locating = signal(false);

  private map: L.Map | null = null;
  private userLayer = L.layerGroup();
  private tutorsLayer = L.layerGroup();
  private lastCenterKey = '';
  private resizeObserver: ResizeObserver | null = null;
  private lastSize = { w: 0, h: 0 };

  constructor() {
    effect(() => {
      const lat = this.centerLat();
      const lng = this.centerLng();
      const radius = this.radiusKm();
      const tutors = this.tutors();
      const selected = this.selectedId();
      if (!this.map) return;

      this.renderUserAndCircle(lat, lng, radius);
      this.renderTutorPins(tutors, selected);

      const centerKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (centerKey !== this.lastCenterKey) {
        this.lastCenterKey = centerKey;
        this.map.setView([lat, lng], radius <= 3 ? 14 : radius <= 6 ? 13 : 12, {
          animate: true,
        });
      }
    });
  }

  ngAfterViewInit(): void {
    const lat = this.centerLat();
    const lng = this.centerLng();
    this.lastCenterKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;

    this.map = L.map(this.mapEl().nativeElement, {
      center: [lat, lng],
      zoom: 13,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.map);

    this.userLayer.addTo(this.map);
    this.tutorsLayer.addTo(this.map);

    if (this.allowClickToMove()) {
      this.map.on('click', (evt: L.LeafletMouseEvent) => {
        this.centerChanged.emit({ lat: evt.latlng.lat, lng: evt.latlng.lng });
      });
    }

    this.renderUserAndCircle(lat, lng, this.radiusKm());
    this.renderTutorPins(this.tutors(), this.selectedId());

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (!rect || rect.width <= 0 || rect.height <= 0 || !this.map) return;
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        if (w !== this.lastSize.w || h !== this.lastSize.h) {
          const wasHidden = this.lastSize.w === 0 || this.lastSize.h === 0;
          this.lastSize = { w, h };
          this.map.invalidateSize({ animate: false });
          if (wasHidden) {
            this.map.setView(
              [this.centerLat(), this.centerLng()],
              this.radiusKm() <= 3 ? 14 : this.radiusKm() <= 6 ? 13 : 12,
              { animate: false },
            );
          }
        }
      });
      this.resizeObserver.observe(this.mapEl().nativeElement);
    }
  }

  resetToMyLocation(): void {
    const fallback = () => {
      const lat = this.centerLat();
      const lng = this.centerLng();
      this.map?.setView([lat, lng], this.radiusKm() <= 3 ? 14 : 13, { animate: true });
    };
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      fallback();
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating.set(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.centerChanged.emit({ lat, lng });
        this.map?.setView([lat, lng], 14, { animate: true });
      },
      () => {
        this.locating.set(false);
        fallback();
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  }

  private renderUserAndCircle(lat: number, lng: number, radiusKm: number): void {
    this.userLayer.clearLayers();
    L.circle([lat, lng], {
      radius: radiusKm * 1000,
      color: '#5848e8',
      weight: 1.5,
      fillColor: '#5848e8',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(this.userLayer);

    const userIcon = L.divIcon({
      className: '',
      html: '<div class="tf-user-dot" title="Your selected location"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([lat, lng], { icon: userIcon, zIndexOffset: 1000 })
      .bindTooltip('You are here', { direction: 'top', offset: [0, -10] })
      .addTo(this.userLayer);
  }

  private renderTutorPins(tutors: TutorCard[], selectedId: string | null): void {
    this.tutorsLayer.clearLayers();
    for (const t of tutors) {
      const active = t.id === selectedId;
      const pinIcon = L.divIcon({
        className: '',
        html: `<div class="tf-price-pin ${active ? 'active' : ''}">₹${t.startingFee}</div>`,
        iconSize: [64, 28],
        iconAnchor: [32, 14],
      });

      const marker = L.marker([t.lat, t.lng], {
        icon: pinIcon,
        zIndexOffset: active ? 900 : 100,
      });

      const popupDiv = document.createElement('div');
      popupDiv.className = 'tf-popup';
      const title = document.createElement('strong');
      title.textContent = `${t.displayName} · ₹${t.startingFee}/mo`;
      const meta = document.createElement('span');
      meta.textContent = `${t.subjects.join(', ')} · ${t.distanceKm} km away`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'View Profile';
      btn.onclick = () => this.router.navigate(['/tutor', t.id]);
      popupDiv.append(title, meta, btn);

      marker.bindPopup(popupDiv);
      marker.on('click', () => this.tutorSelected.emit(t.id));
      marker.addTo(this.tutorsLayer);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.map?.remove();
    this.map = null;
  }
}
