import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'tf-page-shell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="wrap shell">
      <div class="card">
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
        <a routerLink="/" class="btn btn-outline">Back to Home</a>
      </div>
    </section>
  `,
  styles: `
    .shell {
      padding: 48px 0;
    }
    h1 {
      font-size: 28px;
      margin-bottom: 10px;
    }
    p {
      color: var(--muted);
      margin-bottom: 20px;
    }
  `,
})
export class PageShellComponent {
  private readonly route = inject(ActivatedRoute);
  readonly title = String(this.route.snapshot.data['title'] ?? 'TutorFinder');
  readonly description = String(
    this.route.snapshot.data['description'] ?? 'Planned feature module.',
  );
}
