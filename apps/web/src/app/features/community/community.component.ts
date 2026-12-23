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

interface PostComment {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

interface CommunityPost {
  id: string;
  communityId: string;
  authorName: string;
  postType: 'REFERRAL' | 'DISCUSSION' | 'QUESTION' | 'FEEDBACK';
  body: string;
  createdAt: string;
  score: number;
  userVote: -1 | 0 | 1;
  comments: PostComment[];
  flagged: boolean;
}

interface ChatMessage {
  id: string;
  communityId: string;
  senderName: string;
  text: string;
  time: string;
  isMine: boolean;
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
            Reddit-style referrals, upvotes &amp; threaded replies — plus live group chat with parents.
          </p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showCreate.set(!showCreate())">
          {{ showCreate() ? 'Close' : '+ Create Community' }}
        </button>
      </div>

      <div class="privacy-note">
        <strong>Child safety rule:</strong> Never share a child's full name, phone number, photo, or exact home address in public group chats or posts.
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
            All Groups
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
            <div class="panel-head">
              <div>
                <h2>{{ activeCommunity()!.name }}</h2>
                <p class="muted small">
                  <span class="live-dot"></span> {{ activeCommunity()!.memberCount }} members · active now
                </p>
              </div>
              <div class="tab-switch" role="tablist">
                <button type="button" [class.active]="activeTab() === 'all'" (click)="activeTab.set('all')">
                  All Posts
                </button>
                <button type="button" [class.active]="activeTab() === 'posts'" (click)="activeTab.set('posts')">
                  Group Posts
                </button>
                <button type="button" [class.active]="activeTab() === 'chat'" (click)="activeTab.set('chat')">
                  Group Chat
                </button>
              </div>
            </div>

            @if (activeTab() === 'chat') {
              <div class="chat-box" role="log" aria-label="Community group chat">
                @for (m of activeMessages(); track m.id) {
                  <div class="bubble" [class.mine]="m.isMine">
                    <div class="bubble-meta">
                      <strong>{{ m.isMine ? 'You' : m.senderName }}</strong>
                      <span>{{ m.time }}</span>
                    </div>
                    <p>{{ m.text }}</p>
                  </div>
                }
                @if (activeMessages().length === 0) {
                  <p class="muted small empty-msg">No messages yet. Say hello to start the group chat!</p>
                }
              </div>

              <form class="chat-input" (ngSubmit)="sendChat()">
                <input
                  class="field"
                  [(ngModel)]="chatDraft"
                  name="chatDraft"
                  placeholder="Message the group..."
                  autocomplete="off"
                />
                <button type="submit" class="btn btn-primary" [disabled]="!chatDraft.trim()">
                  Send
                </button>
              </form>
            } @else {
              <div class="sort-bar">
                <span class="muted small">Sort feed:</span>
                <button type="button" class="sort-btn" [class.active]="postSort() === 'hot'" (click)="postSort.set('hot')">Hot</button>
                <button type="button" class="sort-btn" [class.active]="postSort() === 'new'" (click)="postSort.set('new')">New</button>
                <button type="button" class="sort-btn" [class.active]="postSort() === 'top'" (click)="postSort.set('top')">Top</button>
              </div>

              <form [formGroup]="postForm" (ngSubmit)="submitPost()" class="post-form">
                <div class="two-col">
                  <select formControlName="postType" class="field">
                    <option value="REFERRAL">Tutor Referral</option>
                    <option value="DISCUSSION">Discussion</option>
                    <option value="QUESTION">Question</option>
                    <option value="FEEDBACK">Feedback</option>
                  </select>
                  <button type="submit" class="btn btn-primary" [disabled]="postForm.invalid">
                    Publish Post
                  </button>
                </div>
                <textarea
                  formControlName="body"
                  rows="2"
                  class="field"
                  placeholder="Share a tutor referral, ask a question, or start a discussion..."
                ></textarea>
              </form>

              <div class="posts">
                @for (p of displayedPosts(); track p.id) {
                  <article class="reddit-post">
                    <div class="vote-col">
                      <button
                        type="button"
                        class="vote-btn"
                        [class.up]="p.userVote === 1"
                        aria-label="Upvote"
                        (click)="vote(p.id, 1)"
                      >
                        ▲
                      </button>
                      <strong>{{ p.score }}</strong>
                      <button
                        type="button"
                        class="vote-btn"
                        [class.down]="p.userVote === -1"
                        aria-label="Downvote"
                        (click)="vote(p.id, -1)"
                      >
                        ▼
                      </button>
                    </div>

                    <div class="post-content">
                      <div class="post-meta">
                        <strong>{{ p.authorName }}</strong>
                        <span class="tag">{{ p.postType }}</span>
                        @if (activeTab() === 'all') {
                          <span class="group-badge">{{ communityName(p.communityId) }}</span>
                        }
                        <span class="muted small">{{ p.createdAt }}</span>
                      </div>
                      <p class="post-body">{{ p.body }}</p>

                      <div class="action-bar">
                        <button type="button" class="act-btn" (click)="toggleComments(p.id)">
                          {{ p.comments.length }} Replies
                        </button>
                        <button type="button" class="act-btn" (click)="flagPost(p.id)">
                          {{ p.flagged ? 'Reported' : 'Report' }}
                        </button>
                      </div>

                      @if (expandedPostId() === p.id) {
                        <div class="comments-box">
                          @for (c of p.comments; track c.id) {
                            <div class="comment">
                              <span class="c-meta"><strong>{{ c.authorName }}</strong> · {{ c.createdAt }}</span>
                              <p>{{ c.body }}</p>
                            </div>
                          }
                          <form class="reply-row" (ngSubmit)="addComment(p.id)">
                            <input
                              class="field"
                              [(ngModel)]="commentDraft"
                              [name]="'reply-' + p.id"
                              placeholder="Write a reply..."
                              autocomplete="off"
                            />
                            <button type="submit" class="btn btn-outline" [disabled]="!commentDraft.trim()">
                              Reply
                            </button>
                          </form>
                        </div>
                      }
                    </div>
                  </article>
                }
              </div>
            }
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
    .community-layout { display: grid; grid-template-columns: 0.85fr 1.15fr; gap: 18px; align-items: start; }
    .group-list { display: grid; gap: 12px; }
    .group-card { cursor: pointer; display: grid; gap: 8px; }
    .group-card.active { border-color: var(--purple); box-shadow: 0 8px 24px rgba(88, 72, 232, 0.1); }
    .group-top { display: flex; justify-content: space-between; align-items: center; }
    .group-card h3 { font-size: 17px; }
    .desc { margin: 0; font-size: 13px; color: var(--muted); }
    .pill { background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 20px; }
    .feed-col { display: grid; gap: 12px; position: sticky; top: 88px; }
    .panel-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; border-bottom: 1px solid var(--line); padding-bottom: 10px; }
    .live-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--green); margin-right: 4px; }
    .tab-switch { display: flex; gap: 4px; background: var(--bg); padding: 4px; border-radius: 10px; }
    .tab-switch button { border: 0; background: transparent; padding: 6px 10px; border-radius: 7px; font-size: 12px; font-weight: 700; color: var(--muted); cursor: pointer; }
    .tab-switch button.active { background: var(--white); color: var(--purple); box-shadow: 0 2px 6px rgba(23, 25, 45, 0.06); }
    .sort-bar { display: flex; align-items: center; gap: 8px; }
    .sort-btn { border: 1px solid var(--line); background: var(--white); padding: 4px 10px; border-radius: 16px; font-size: 11px; font-weight: 700; cursor: pointer; color: var(--muted); }
    .sort-btn.active { background: var(--purple-soft); color: var(--purple); border-color: #c9c3ff; }
    .chat-box { display: grid; gap: 10px; max-height: 360px; overflow-y: auto; padding: 10px; background: var(--bg); border-radius: 12px; border: 1px solid var(--line); }
    .bubble { max-width: 82%; background: var(--white); border: 1px solid var(--line); border-radius: 12px; padding: 9px 12px; justify-self: start; }
    .bubble.mine { background: var(--purple); color: var(--white); border-color: var(--purple); justify-self: end; }
    .bubble p { margin: 4px 0 0; font-size: 13px; }
    .bubble-meta { display: flex; gap: 8px; align-items: center; font-size: 11px; opacity: 0.82; }
    .empty-msg { text-align: center; padding: 24px 0; }
    .chat-input { display: flex; gap: 8px; }
    .post-form { display: grid; gap: 8px; border-bottom: 1px solid var(--line); padding-bottom: 12px; }
    .posts { display: grid; gap: 12px; max-height: 480px; overflow-y: auto; }
    .reddit-post { display: grid; grid-template-columns: 44px 1fr; gap: 10px; border: 1px solid var(--line); border-radius: 12px; padding: 12px; background: var(--bg); }
    .vote-col { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 13px; }
    .vote-btn { border: 0; background: transparent; color: var(--muted); cursor: pointer; font-size: 14px; padding: 2px 6px; border-radius: 6px; }
    .vote-btn.up { color: var(--purple); background: var(--purple-soft); }
    .vote-btn.down { color: var(--danger); background: var(--danger-soft); }
    .post-content { display: grid; gap: 6px; }
    .post-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .post-body { margin: 0; font-size: 13px; line-height: 1.5; }
    .action-bar { display: flex; gap: 12px; }
    .act-btn { border: 0; background: transparent; color: var(--muted); font-size: 12px; font-weight: 700; cursor: pointer; padding: 2px 0; }
    .act-btn:hover { color: var(--purple); }
    .comments-box { margin-top: 6px; border-left: 2px solid #d5d0ff; padding-left: 12px; display: grid; gap: 8px; }
    .comment p { margin: 2px 0 0; font-size: 12px; }
    .c-meta { font-size: 11px; color: var(--muted); }
    .reply-row { display: flex; gap: 8px; }
    .tag { background: var(--green-soft); color: var(--green); font-size: 10px; font-weight: 800; padding: 3px 7px; border-radius: 20px; }
    .group-badge { background: var(--purple-soft); color: var(--purple); font-size: 10px; font-weight: 700; padding: 3px 7px; border-radius: 20px; }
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
  readonly activeTab = signal<'chat' | 'posts' | 'all'>('all');
  readonly postSort = signal<'hot' | 'new' | 'top'>('hot');
  readonly expandedPostId = signal<string | null>('p-1');
  chatDraft = '';
  commentDraft = '';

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
      score: 14,
      userVote: 0,
      comments: [
        {
          id: 'c-1',
          authorName: 'Debashish S.',
          body: 'Thanks! Does the tutor also cover ICSE Class 10 trigonometry?',
          createdAt: '2026-12-23',
        },
      ],
      flagged: false,
    },
    {
      id: 'p-2',
      communityId: 'comm-2',
      authorName: 'Sneha K.',
      postType: 'QUESTION',
      body: 'Looking for a female Physics tutor who runs a separate girls-only batch for Class 11 CBSE. Any leads?',
      createdAt: '2026-12-23',
      score: 9,
      userVote: 0,
      comments: [],
      flagged: false,
    },
  ]);

  readonly messages = signal<ChatMessage[]>([
    {
      id: 'm-1',
      communityId: 'comm-1',
      senderName: 'Rituparna M.',
      text: 'Hi everyone! Has anyone started board revision batches yet?',
      time: '10:15 AM',
      isMine: false,
    },
    {
      id: 'm-2',
      communityId: 'comm-1',
      senderName: 'Debashish S.',
      text: 'Yes, we found a small-group Maths tutor nearby for evening slots (5–8 PM). Happy to share the profile link!',
      time: '10:22 AM',
      isMine: false,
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

  readonly displayedPosts = computed(() => {
    const base =
      this.activeTab() === 'all'
        ? this.posts()
        : this.posts().filter((p) => p.communityId === this.selectedCommunityId());
    const sort = this.postSort();
    return [...base].sort((a, b) => {
      if (sort === 'new') return b.createdAt.localeCompare(a.createdAt);
      if (sort === 'top') return b.score - a.score;
      return b.score + b.comments.length * 2 - (a.score + a.comments.length * 2);
    });
  });

  readonly activeMessages = computed(() =>
    this.messages().filter((m) => m.communityId === this.selectedCommunityId()),
  );

  communityName(id: string): string {
    return this.communities().find((c) => c.id === id)?.name ?? 'Community';
  }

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

  vote(postId: string, dir: 1 | -1): void {
    this.posts.update((list) =>
      list.map((p) => {
        if (p.id !== postId) return p;
        const nextVote: -1 | 0 | 1 = p.userVote === dir ? 0 : dir;
        return { ...p, userVote: nextVote, score: p.score + (nextVote - p.userVote) };
      }),
    );
  }

  toggleComments(postId: string): void {
    this.expandedPostId.set(this.expandedPostId() === postId ? null : postId);
    this.commentDraft = '';
  }

  addComment(postId: string): void {
    const body = this.commentDraft.trim();
    if (!body) return;
    this.posts.update((list) =>
      list.map((p) =>
        p.id !== postId
          ? p
          : {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c-${Date.now()}`,
                  authorName: this.auth.user()?.fullName || 'You',
                  body,
                  createdAt: new Date().toISOString().slice(0, 10),
                },
              ],
            },
      ),
    );
    this.commentDraft = '';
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

  sendChat(): void {
    const text = this.chatDraft.trim();
    if (!text) return;
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.messages.update((list) => [
      ...list,
      {
        id: `m-${Date.now()}`,
        communityId: this.selectedCommunityId(),
        senderName: this.auth.user()?.fullName || 'You',
        text,
        time,
        isMine: true,
      },
    ]);
    this.chatDraft = '';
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
        score: 1,
        userVote: 1,
        comments: [],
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
