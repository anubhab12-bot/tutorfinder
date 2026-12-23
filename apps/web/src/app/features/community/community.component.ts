import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommunityCategory } from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';

interface CommunityItem {
  id: string;
  name: string;
  category: CommunityCategory;
  schoolName: string;
  locality: string;
  description: string;
  memberCount: number;
  joined: boolean;
}

interface CommunityPost {
  id: string;
  communityId: string;
  authorName: string;
  postType: 'REFERRAL' | 'DISCUSSION' | 'QUESTION' | 'FEEDBACK';
  body: string;
  createdAt: string;
  flagged: boolean;
}

@Component({
  selector: 'tf-community',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  template: `
    <section class="wrap page">
      <div class="page-head">
        <div>
          <h1>Guardian Community</h1>
          <p class="muted">
            Create school tutor groups, share verified referrals, and discuss learning needs safely.
          </p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showCreate.set(!showCreate())">
          {{ showCreate() ? 'Close' : '+ Create Community' }}
        </button>
      </div>

      <div class="privacy-note">
        <strong>Child safety rule:</strong> Never post a child's full name, phone number, photo, or exact home address in public community threads.
      </div>

      @if (showCreate()) {
        <form [formGroup]="createForm" (ngSubmit)="createCommunity()" class="card create-card">
          <h2>Create a new community</h2>
          <div class="two-col">
            <label>
              <span>Community name</span>
              <input formControlName="name" class="field" placeholder="e.g. DPS Class 10 Maths Parents" />
            </label>
            <label>
              <span>Category</span>
              <select formControlName="category" class="field">
                @for (c of categories; track c.value) {
                  <option [value]="c.value">{{ c.label }}</option>
                }
              </select>
            </label>
          </div>
          <div class="two-col">
            <label>
              <span>School name (optional)</span>
              <input formControlName="schoolName" class="field" placeholder="e.g. Delhi Public School" />
            </label>
            <label>
              <span>Locality / Area</span>
              <input formControlName="locality" class="field" placeholder="e.g. Salt Lake / Indiranagar" />
            </label>
          </div>
          <label>
            <span>Purpose / Guidelines</span>
            <textarea formControlName="description" rows="2" class="field" placeholder="Describe what parents will discuss or refer here..."></textarea>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="createForm.invalid">
            Publish Community
          </button>
        </form>
      }

      <div class="toolbar">
        <input
          class="field search"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
          placeholder="Search by school, locality, or group name..."
        />
        <div class="chip-row">
          <button type="button" class="chip" [class.active]="categoryFilter() === ''" (click)="categoryFilter.set('')">
            All
          </button>
          @for (c of categories; track c.value) {
            <button
              type="button"
              class="chip"
              [class.active]="categoryFilter() === c.value"
              (click)="categoryFilter.set(c.value)"
            >
              {{ c.label }}
            </button>
          }
        </div>
      </div>

      <div class="community-layout">
        <div class="group-list">
          @for (g of filteredCommunities(); track g.id) {
            <article
              class="card group-card"
              [class.active]="selectedCommunityId() === g.id"
              (click)="selectedCommunityId.set(g.id)"
            >
              <div class="group-top">
                <span class="pill">{{ categoryLabel(g.category) }}</span>
                <span class="muted small">{{ g.memberCount }} members</span>
              </div>
              <h3>{{ g.name }}</h3>
              <p class="muted small">
                @if (g.schoolName) { {{ g.schoolName }} · } {{ g.locality || 'All areas' }}
              </p>
              <p class="desc">{{ g.description }}</p>
              <button
                type="button"
                class="btn"
                [class.btn-outline]="g.joined"
                [class.btn-primary]="!g.joined"
                (click)="$event.stopPropagation(); toggleJoin(g.id)"
              >
                {{ g.joined ? 'Joined' : 'Join Group' }}
              </button>
            </article>
          }
        </div>

        <aside class="card feed-col">
          @if (activeCommunity()) {
            <h2>{{ activeCommunity()!.name }}</h2>
            <p class="muted small">Share a tutor referral, ask a question, or leave helpful feedback.</p>

            <form [formGroup]="postForm" (ngSubmit)="submitPost()" class="post-form">
              <div class="two-col">
                <select formControlName="postType" class="field">
                  <option value="REFERRAL">Tutor Referral</option>
                  <option value="DISCUSSION">Discussion</option>
                  <option value="QUESTION">Question</option>
                  <option value="FEEDBACK">Feedback</option>
                </select>
                <button type="submit" class="btn btn-primary" [disabled]="postForm.invalid">
                  Post Update
                </button>
              </div>
              <textarea
                formControlName="body"
                rows="2"
                class="field"
                placeholder="Write a helpful referral or question (no child PII)..."
              ></textarea>
            </form>

            <div class="posts">
              @for (p of activePosts(); track p.id) {
                <article class="post-item">
                  <div class="post-meta">
                    <strong>{{ p.authorName }}</strong>
                    <span class="tag">{{ p.postType }}</span>
                    <span class="muted small">{{ p.createdAt }}</span>
                    <button type="button" class="flag-btn" (click)="flagPost(p.id)">
                      {{ p.flagged ? 'Reported' : 'Report' }}
                    </button>
                  </div>
                  <p>{{ p.body }}</p>
                </article>
              }
            </div>
          }
        </aside>
      </div>
    </section>
  `,
  styles: `
    .page { padding: 28px 0 48px; display: grid; gap: 16px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
    .page-head h1 { font-size: 30px; }
    .page-head p { margin: 4px 0 0; }
    .privacy-note { background: var(--purple-soft); border: 1px solid #d7d2ff; color: #362e94; padding: 11px 14px; border-radius: 12px; font-size: 12px; }
    .create-card { display: grid; gap: 12px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .toolbar { display: grid; gap: 10px; }
    .search { max-width: 420px; }
    .chip-row { display: flex; gap: 8px; flex-wrap: wrap; }
    .chip { border: 1px solid var(--line); background: var(--white); padding: 7px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .chip.active { background: var(--purple); color: var(--white); border-color: var(--purple); }
    .community-layout { display: grid; grid-template-columns: 0.95fr 1.05fr; gap: 18px; align-items: start; }
    .group-list { display: grid; gap: 12px; }
    .group-card { cursor: pointer; display: grid; gap: 8px; }
    .group-card.active { border-color: var(--purple); box-shadow: 0 8px 24px rgba(88, 72, 232, 0.1); }
    .group-top { display: flex; justify-content: space-between; align-items: center; }
    .group-card h3 { font-size: 17px; }
    .desc { margin: 0; font-size: 13px; color: var(--muted); }
    .pill { background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 20px; }
    .feed-col { display: grid; gap: 12px; position: sticky; top: 88px; }
    .post-form { display: grid; gap: 8px; border-bottom: 1px solid var(--line); padding-bottom: 14px; }
    .posts { display: grid; gap: 10px; }
    .post-item { border: 1px solid var(--line); border-radius: 12px; padding: 12px; background: var(--bg); }
    .post-item p { margin: 8px 0 0; font-size: 13px; }
    .post-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .tag { background: var(--green-soft); color: var(--green); font-size: 10px; font-weight: 800; padding: 3px 7px; border-radius: 20px; }
    .flag-btn { margin-left: auto; border: 0; background: transparent; color: var(--muted); font-size: 11px; font-weight: 700; cursor: pointer; }
    .small { font-size: 12px; margin: 0; }
    .muted { color: var(--muted); }
    @media (max-width: 900px) { .community-layout, .two-col { grid-template-columns: 1fr; } .feed-col { position: static; } }
  `,
})
export class CommunityComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);

  readonly showCreate = signal(false);
  readonly searchQuery = signal('');
  readonly categoryFilter = signal('');
  readonly selectedCommunityId = signal('comm-1');

  readonly categories = [
    { value: CommunityCategory.SCHOOL_GROUP, label: 'School Group' },
    { value: CommunityCategory.LOCALITY_CIRCLE, label: 'Locality Circle' },
    { value: CommunityCategory.TUTOR_REFERRAL, label: 'Tutor Referrals' },
    { value: CommunityCategory.SUBJECT_DISCUSSION, label: 'Subject Discussion' },
  ];

  readonly communities = signal<CommunityItem[]>([
    {
      id: 'comm-1',
      name: 'Class 10 Board Prep Parents',
      category: CommunityCategory.SCHOOL_GROUP,
      schoolName: 'CBSE & ICSE Schools',
      locality: 'Your area',
      description: 'Permanent guardian group for referring vetted Maths, Physics, and Chemistry tutors.',
      memberCount: 28,
      joined: true,
    },
    {
      id: 'comm-2',
      name: 'Same-Gender Batch Referral Circle',
      category: CommunityCategory.TUTOR_REFERRAL,
      schoolName: '',
      locality: 'Local neighborhoods',
      description: 'Parents sharing verified tutors who offer dedicated girls-only and boys-only batches.',
      memberCount: 19,
      joined: false,
    },
    {
      id: 'comm-3',
      name: 'Primary Foundation (Class 1–5)',
      category: CommunityCategory.LOCALITY_CIRCLE,
      schoolName: '',
      locality: 'All nearby blocks',
      description: 'Discuss gentle, patient tutors for early reading, English grammar, and basic maths.',
      memberCount: 15,
      joined: false,
    },
  ]);

  readonly posts = signal<CommunityPost[]>([
    {
      id: 'p-1',
      communityId: 'comm-1',
      authorName: 'Rituparna M.',
      postType: 'REFERRAL',
      body: 'Recommending a Maths tutor offering small-group batches (max 5 students) — very clear conceptual explanations.',
      createdAt: '2026-12-22',
      flagged: false,
    },
    {
      id: 'p-2',
      communityId: 'comm-2',
      authorName: 'Sneha K.',
      postType: 'QUESTION',
      body: 'Looking for a female Physics tutor who runs a separate girls-only batch for Class 11 CBSE. Any leads?',
      createdAt: '2026-12-23',
      flagged: false,
    },
  ]);

  readonly createForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    category: [CommunityCategory.SCHOOL_GROUP, Validators.required],
    schoolName: [''],
    locality: [''],
    description: ['', [Validators.required, Validators.minLength(8)]],
  });

  readonly postForm = this.fb.nonNullable.group({
    postType: ['REFERRAL' as const, Validators.required],
    body: ['', [Validators.required, Validators.minLength(5)]],
  });

  readonly filteredCommunities = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.communities().filter((g) => {
      if (this.categoryFilter() && g.category !== this.categoryFilter()) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.schoolName.toLowerCase().includes(q) ||
        g.locality.toLowerCase().includes(q)
      );
    });
  });

  readonly activeCommunity = computed(() =>
    this.communities().find((c) => c.id === this.selectedCommunityId()) ?? null,
  );

  readonly activePosts = computed(() =>
    this.posts().filter((p) => p.communityId === this.selectedCommunityId()),
  );

  categoryLabel(cat: CommunityCategory): string {
    return this.categories.find((c) => c.value === cat)?.label ?? cat;
  }

  toggleJoin(id: string): void {
    this.communities.update((list) =>
      list.map((g) =>
        g.id === id
          ? { ...g, joined: !g.joined, memberCount: g.memberCount + (g.joined ? -1 : 1) }
          : g,
      ),
    );
  }

  createCommunity(): void {
    if (this.createForm.invalid) return;
    const v = this.createForm.getRawValue();
    const id = `comm-${Date.now()}`;
    this.communities.update((list) => [
      { id, ...v, memberCount: 1, joined: true },
      ...list,
    ]);
    this.selectedCommunityId.set(id);
    this.createForm.reset({
      name: '',
      category: CommunityCategory.SCHOOL_GROUP,
      schoolName: '',
      locality: '',
      description: '',
    });
    this.showCreate.set(false);
  }

  submitPost(): void {
    if (this.postForm.invalid || !this.activeCommunity()) return;
    const v = this.postForm.getRawValue();
    this.posts.update((list) => [
      {
        id: `p-${Date.now()}`,
        communityId: this.selectedCommunityId(),
        authorName: this.auth.user()?.fullName || 'Guardian',
        postType: v.postType,
        body: v.body,
        createdAt: new Date().toISOString().slice(0, 10),
        flagged: false,
      },
      ...list,
    ]);
    this.postForm.reset({ postType: 'REFERRAL', body: '' });
  }

  flagPost(id: string): void {
    this.posts.update((list) =>
      list.map((p) => (p.id === id ? { ...p, flagged: true } : p)),
    );
  }
}
