import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';

@Component({
  selector: 'tf-home',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <span class="eyebrow">Hyperlocal Home-Tutor Marketplace</span>
          <h1>Find trusted <em>home tutors</em> near you</h1>
          <p class="lead">
            Discover verified independent tutors offering home visits or teaching
            at their own location. Compare fees transparently and send enquiries safely.
          </p>

          <form class="searchbox" (ngSubmit)="goSearch()">
            <label class="searchfield">
              <small>Subject</small>
              <select [(ngModel)]="subject" name="subject">
                <option value="">All subjects</option>
                @for (s of catalog.subjects; track s) {
                  <option [value]="s">{{ s }}</option>
                }
              </select>
            </label>
            <label class="searchfield">
              <small>Class</small>
              <select [(ngModel)]="classLevel" name="classLevel">
                <option value="">All classes</option>
                @for (c of catalog.classes; track c) {
                  <option [value]="c">{{ c }}</option>
                }
              </select>
            </label>
            <button type="submit" class="btn btn-primary">Search</button>
          </form>
        </div>

        <div class="hero-art card">
          <div class="mini-map" aria-label="Approximate tutor discovery map preview">
            <div class="road"></div>
            <div class="road r2"></div>
            @for (t of catalog.tutors(); track t.id; let i = $index) {
              <a
                [routerLink]="['/tutor', t.id]"
                class="pin"
                [class.primary-pin]="i === 0"
                [style.top.%]="t.pinTop"
                [style.left.%]="t.pinLeft"
              >
                ₹{{ t.startingFee }}
              </a>
            }
            <span class="map-note">Approximate areas only · Privacy protected</span>
          </div>
          <div class="floating">
            <div class="avatar">AR</div>
            <div>
              <strong>Ananya Roy · Verified</strong>
              <p class="muted">Mathematics · 1.4 km away · Home visit</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="wrap section">
      <div class="section-head">
        <div>
          <h2>Featured verified tutors</h2>
          <p class="muted">Approved profiles ready for home visit or tutor-location sessions</p>
        </div>
        <a routerLink="/find-tutors" class="btn btn-outline">View map &amp; all tutors</a>
      </div>

      <div class="cards">
        @for (t of catalog.tutors().slice(0, 3); track t.id) {
          <article class="card tutor-card">
            <div class="person">
              <div class="avatar">{{ t.initials }}</div>
              <div>
                <h3>{{ t.displayName }}</h3>
                <span class="muted">{{ t.areaLabel }}</span>
              </div>
              <span class="pill">Verified</span>
            </div>
            <div class="tags">
              @for (s of t.subjects; track s) {
                <span class="tag">{{ s }}</span>
              }
            </div>
            <p class="bio">{{ t.bio }}</p>
            <div class="cardfoot">
              <div>
                <strong class="price">₹{{ t.startingFee }}</strong>
                <span class="muted"> / {{ t.billingUnit.toLowerCase().replace('_', ' ') }}</span>
              </div>
              <a [routerLink]="['/tutor', t.id]" class="btn btn-outline">View profile</a>
            </div>
          </article>
        }
      </div>
    </section>
  `,
  styles: `
    .hero {
      padding: 64px 0 52px;
      background:
        radial-gradient(circle at 82% 20%, #e7e4ff 0, transparent 34%),
        linear-gradient(120deg, #fbfbff, #f2f1ff);
      border-bottom: 1px solid var(--line);
    }
    .hero-grid {
      display: grid;
      grid-template-columns: 1.08fr 0.92fr;
      align-items: center;
      gap: 44px;
    }
    .eyebrow {
      display: inline-block;
      background: #ebe9ff;
      color: var(--purple);
      padding: 7px 12px;
      border-radius: 30px;
      font-size: 12px;
      font-weight: 700;
    }
    h1 {
      font-size: clamp(34px, 4.8vw, 52px);
      line-height: 1.1;
      margin: 18px 0 14px;
    }
    h1 em {
      color: var(--purple);
      font-style: normal;
    }
    .lead {
      color: var(--muted);
      font-size: 16px;
      max-width: 540px;
    }
    .searchbox {
      margin-top: 26px;
      background: var(--white);
      padding: 10px;
      border: 1px solid var(--line);
      border-radius: 16px;
      box-shadow: var(--shadow);
      display: flex;
      gap: 10px;
      max-width: 600px;
    }
    .searchfield {
      flex: 1;
      padding: 6px 10px;
      border-right: 1px solid var(--line);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .searchfield small {
      color: var(--muted);
      font-size: 11px;
      font-weight: 600;
    }
    .searchfield select {
      border: 0;
      background: transparent;
      color: var(--ink);
      font-weight: 600;
      outline: none;
    }
    .hero-art {
      transform: rotate(1deg);
      box-shadow: var(--shadow);
    }
    .mini-map {
      height: 260px;
      border-radius: 16px;
      background: linear-gradient(135deg, #e7edf2, #dde6ee);
      position: relative;
      overflow: hidden;
      border: 1px solid #d7e0e7;
    }
    .road {
      position: absolute;
      height: 10px;
      background: #ffffffd9;
      width: 130%;
      top: 46%;
      left: -15%;
      transform: rotate(-18deg);
    }
    .road.r2 {
      top: 62%;
      transform: rotate(28deg);
      height: 7px;
    }
    .pin {
      position: absolute;
      background: var(--white);
      color: var(--purple);
      padding: 6px 10px;
      border-radius: 20px;
      font-weight: 800;
      font-size: 12px;
      box-shadow: 0 4px 12px rgba(23, 25, 45, 0.16);
      transform: translate(-50%, -50%);
    }
    .pin.primary-pin {
      background: var(--purple);
      color: var(--white);
    }
    .map-note {
      position: absolute;
      bottom: 10px;
      left: 10px;
      background: #ffffffe6;
      padding: 5px 9px;
      border-radius: 8px;
      font-size: 11px;
      color: var(--muted);
      font-weight: 600;
    }
    .floating {
      display: flex;
      gap: 12px;
      align-items: center;
      margin-top: 14px;
    }
    .floating p {
      margin: 2px 0 0;
      font-size: 12px;
    }
    .avatar {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--purple-soft);
      color: var(--purple);
      font-weight: 800;
      flex-shrink: 0;
    }
    .section {
      padding: 52px 0;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      margin-bottom: 22px;
      flex-wrap: wrap;
    }
    .section-head p {
      margin: 4px 0 0;
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 18px;
    }
    .person {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .person h3 {
      font-size: 16px;
    }
    .pill {
      margin-left: auto;
      background: var(--green-soft);
      color: var(--green);
      font-size: 11px;
      font-weight: 800;
      padding: 5px 9px;
      border-radius: 30px;
    }
    .tags {
      margin-top: 12px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .tag {
      background: var(--purple-soft);
      color: var(--purple);
      padding: 4px 8px;
      border-radius: 7px;
      font-size: 11px;
      font-weight: 700;
    }
    .bio {
      color: var(--muted);
      font-size: 13px;
      margin: 12px 0;
    }
    .cardfoot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid var(--line);
      padding-top: 12px;
    }
    .price {
      font: 800 18px 'Plus Jakarta Sans', sans-serif;
    }
    .muted {
      color: var(--muted);
    }
    @media (max-width: 900px) {
      .hero-grid,
      .cards {
        grid-template-columns: 1fr;
      }
      .hero-art {
        transform: none;
      }
      .searchbox {
        flex-direction: column;
      }
      .searchfield {
        border-right: 0;
        border-bottom: 1px solid var(--line);
      }
    }
  `,
})
export class HomeComponent {
  private readonly router = inject(Router);
  readonly catalog = inject(TutorCatalogService);

  subject = '';
  classLevel = '';

  goSearch(): void {
    this.router.navigate(['/find-tutors'], {
      queryParams: {
        subject: this.subject || null,
        classLevel: this.classLevel || null,
      },
    });
  }
}
