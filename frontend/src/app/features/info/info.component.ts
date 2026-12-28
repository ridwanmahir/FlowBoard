import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UserMenuComponent } from '../../shared/user-menu.component';

interface Section { heading: string; body: string[]; }
interface Page {
  title: string;
  intro: string;
  sections: Section[];
}

/**
 * One consistent layout for About / Contact / Privacy / Terms / Cookies.
 * Content lives here so every footer link lands on a real, complete page.
 */
@Component({
  selector: 'app-info',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, UserMenuComponent],
  styleUrl: './info.component.scss',
  template: `
    <header class="app-header">
      <nav class="navbar px-3 px-md-4 py-2" aria-label="Main">
        <div class="container-fluid p-0">
          <a class="fb-logo" [routerLink]="authService.isLoggedIn() ? '/boards' : '/login'" aria-label="FlowBoard home">
            <span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard
          </a>
          <div class="d-flex align-items-center gap-2">
            <a *ngIf="authService.isLoggedIn()" routerLink="/dashboard" class="btn btn-ghost-light btn-sm">Dashboard</a>
            <a *ngIf="authService.isLoggedIn()" routerLink="/boards" class="btn btn-ghost-light btn-sm">My Boards</a>
            <app-user-menu *ngIf="authService.isLoggedIn()"></app-user-menu>
            <a *ngIf="!authService.isLoggedIn()" routerLink="/login" class="btn btn-glass btn-sm">Log in</a>
            <a *ngIf="!authService.isLoggedIn()" routerLink="/register" class="btn btn-ghost-light btn-sm">Create account</a>
          </div>
        </div>
      </nav>
    </header>

    <main class="container my-4 my-md-5 info-page">
      <a [routerLink]="authService.isLoggedIn() ? '/boards' : '/login'" class="info-back">
        &larr; Back to {{ authService.isLoggedIn() ? 'My Boards' : 'log in' }}
      </a>
      <h1 class="h2 fw-bold mt-3 mb-2">{{ page.title }}</h1>
      <p class="text-muted mb-1">{{ page.intro }}</p>
      <p class="small text-muted mb-4">Last updated 28 December 2026</p>

      <section *ngFor="let section of page.sections" class="info-section">
        <h2 class="h5 fw-bold">{{ section.heading }}</h2>
        <p *ngFor="let paragraph of section.body">{{ paragraph }}</p>
      </section>

      <section *ngIf="key === 'contact'" class="info-section">
        <h2 class="h5 fw-bold">Send us a message</h2>
        <p>
          This form opens your own email app addressed to
          <a href="mailto:demo@gmail.com">demo&#64;gmail.com</a> — nothing is
          sent until you press send there.
        </p>
        <form (ngSubmit)="sendEmail()" class="info-contact-form">
          <div class="mb-3">
            <label class="form-label fw-semibold" for="contact-name">Your name</label>
            <input id="contact-name" class="form-control" [(ngModel)]="contactName" name="contactName"
                   placeholder="e.g. Alex Rahman" autocomplete="name">
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="contact-subject">Subject</label>
            <input id="contact-subject" class="form-control" [(ngModel)]="contactSubject" name="contactSubject"
                   placeholder="What is this about?" required>
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="contact-message">Message</label>
            <textarea id="contact-message" class="form-control" rows="5" [(ngModel)]="contactMessage"
                      name="contactMessage" placeholder="How can we help?" required></textarea>
          </div>
          <button type="submit" class="btn btn-primary"
                  [disabled]="!contactSubject.trim() || !contactMessage.trim()">
            Open in my email app
          </button>
        </form>
      </section>

      <nav class="info-crosslinks" aria-label="More information">
        <a routerLink="/about" [class.active]="key === 'about'" [attr.aria-current]="key === 'about' ? 'page' : null">About</a>
        <a routerLink="/contact" [class.active]="key === 'contact'" [attr.aria-current]="key === 'contact' ? 'page' : null">Contact</a>
        <a routerLink="/privacy" [class.active]="key === 'privacy'" [attr.aria-current]="key === 'privacy' ? 'page' : null">Privacy Policy</a>
        <a routerLink="/terms" [class.active]="key === 'terms'" [attr.aria-current]="key === 'terms' ? 'page' : null">Terms of Service</a>
        <a routerLink="/cookies" [class.active]="key === 'cookies'" [attr.aria-current]="key === 'cookies' ? 'page' : null">Cookie Policy</a>
      </nav>
    </main>
  `
})
export class InfoComponent implements OnInit {
  key = 'about';
  page: Page = PAGES['about'];
  contactName = '';
  contactSubject = '';
  contactMessage = '';

  constructor(private route: ActivatedRoute, public authService: AuthService) {}

  ngOnInit(): void {
    this.route.data.subscribe(data => {
      this.key = (data['page'] as string) || 'about';
      this.page = PAGES[this.key] || PAGES['about'];
      window.scrollTo({ top: 0 });
    });
  }

  sendEmail(): void {
    const subject = encodeURIComponent(this.contactSubject.trim());
    const body = encodeURIComponent(
      (this.contactName.trim() ? 'From: ' + this.contactName.trim() + '\n\n' : '')
      + this.contactMessage.trim());
    window.location.href = 'mailto:demo@gmail.com?subject=' + subject + '&body=' + body;
  }
}

const PAGES: Record<string, Page> = {
  about: {
    title: 'About FlowBoard',
    intro: 'FlowBoard is a Trello-style team task manager with real-time collaboration, built as a portfolio project.',
    sections: [
      {
        heading: 'What FlowBoard does',
        body: [
          'Teams organise work on boards made of lists and cards. Cards carry descriptions, priorities, due dates, labels, assignees, checklists and comments, and can be dragged between lists as work progresses.',
          'Every change is pushed to teammates instantly over SignalR WebSockets, so boards, the progress dashboard and board chat stay live without refreshing the page.',
          'The realtime dashboard summarises progress across all of your boards: completion, overdue and upcoming work, tasks by status and priority, and who is carrying what.'
        ]
      },
      {
        heading: 'Roles and permissions',
        body: [
          'Each board has Owners, Admins, Members and Viewers. Owners and Admins manage membership, Members create and edit work, and Viewers can follow along read-only — including reading board chat, but not posting.',
          'Permissions are enforced on the server for every request and every realtime connection, not just hidden in the interface.'
        ]
      },
      {
        heading: 'How it is built',
        body: [
          'The backend is an ASP.NET Core Web API with Entity Framework Core on PostgreSQL, JWT authentication and a SignalR hub for realtime events. The frontend is Angular with Bootstrap 5 and the Angular CDK for drag-and-drop.',
          'The full source is public on GitHub under ridwanmahir/FlowBoard.'
        ]
      },
      {
        heading: 'Try it',
        body: [
          'Use the demo account demo@gmail.com with password Password123!, or create your own account. The demo board is seeded with sample lists, cards and chat messages so you can explore straight away.'
        ]
      }
    ]
  },
  contact: {
    title: 'Contact us',
    intro: 'Questions, feedback or a bug to report? We would love to hear from you.',
    sections: [
      {
        heading: 'Email',
        body: [
          'The fastest way to reach the FlowBoard team is email: demo@gmail.com. Please include your account email and, for bugs, the board name and what you expected to happen.'
        ]
      },
      {
        heading: 'Demo account help',
        body: [
          'If the demo login (demo@gmail.com / Password123!) does not work, first check that the backend is running on port 5000 and PostgreSQL is up, then try a hard refresh (Ctrl+Shift+R). If it still fails, email us with the exact error message you saw.'
        ]
      },
      {
        heading: 'Response times',
        body: [
          'FlowBoard is a demo and portfolio project, so replies are best-effort. We aim to answer within a few working days.'
        ]
      }
    ]
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'This policy explains what FlowBoard stores, why, and the choices you have. FlowBoard is a demo project, so please do not store sensitive personal data in it.',
    sections: [
      {
        heading: 'Data we collect',
        body: [
          'Account data: your name, email address and a securely hashed password (we never store your password in plain text). If you customise your profile, we also store your bio, job title, location, avatar colour or uploaded photo, theme, accent colour and notification preferences.',
          'Workspace data: the boards, lists, cards, comments, chat messages, labels, due dates and activity history you create, plus board memberships and roles.',
          'Technical data: standard server logs (timestamps, request paths, error details) used to keep the service running and debug problems.'
        ]
      },
      {
        heading: 'How we use it',
        body: [
          'Your data is used only to provide FlowBoard: signing you in, showing your boards to the members you invite, pushing realtime updates, and computing your dashboard progress.',
          'We do not sell your data, and we do not use it for advertising.'
        ]
      },
      {
        heading: 'Authentication tokens',
        body: [
          'When you log in, the server issues a signed JSON Web Token (JWT). The app stores it in your browser local storage and sends it with API requests and the realtime connection so the server knows who you are. Logging out removes it from your browser.'
        ]
      },
      {
        heading: 'Who can see your data',
        body: [
          'Only members of a board can see that board, its cards, comments and chat. Viewers see the same content read-only. People who are not members cannot access the board through the API or the realtime hub.'
        ]
      },
      {
        heading: 'Retention and deletion',
        body: [
          'Boards and their content remain until the board owner deletes the board. Chat messages and comments remain until the board or card containing them is deleted. Because this is a demo deployment, data may also be reset when the demo database is reseeded.'
        ]
      },
      {
        heading: 'Your choices',
        body: [
          'You can update your board content at any time, leave boards you were invited to, and log out to clear your session token. For account or data questions, contact demo@gmail.com.'
        ]
      }
    ]
  },
  terms: {
    title: 'Terms of Service',
    intro: 'By using FlowBoard you agree to these terms. FlowBoard is provided as a demo and portfolio project.',
    sections: [
      {
        heading: 'The service',
        body: [
          'FlowBoard provides boards, lists, cards, comments, board chat, a realtime dashboard and activity history for organising team tasks. Features may change or be removed as the project evolves.'
        ]
      },
      {
        heading: 'Your account',
        body: [
          'You are responsible for keeping your password safe and for activity under your account. The shared demo account (demo@gmail.com) is public: anything stored there may be seen or changed by other demo users, so never put private information in it.'
        ]
      },
      {
        heading: 'Acceptable use',
        body: [
          'Do not use FlowBoard to store or share unlawful content, harass other users, attempt to access boards you are not a member of, or disrupt the service (including automated abuse of the API or realtime hub).',
          'Board owners and admins are responsible for who they invite and for the content their members post.'
        ]
      },
      {
        heading: 'Content ownership',
        body: [
          'You keep ownership of the content you create. You grant FlowBoard permission to store and display it to your board members as needed to run the service.'
        ]
      },
      {
        heading: 'Availability and liability',
        body: [
          'FlowBoard is provided "as is" without warranties. It runs on demo infrastructure, may be unavailable or reset at any time, and we are not liable for lost data or work. Keep your own copies of anything important.'
        ]
      },
      {
        heading: 'Changes to these terms',
        body: [
          'These terms may be updated as FlowBoard grows. The "last updated" date at the top of this page shows the current version. Questions: demo@gmail.com.'
        ]
      }
    ]
  },
  cookies: {
    title: 'Cookie Policy',
    intro: 'FlowBoard keeps browser storage to the minimum needed to sign you in and remember your session.',
    sections: [
      {
        heading: 'What we store in your browser',
        body: [
          'FlowBoard does not use advertising or tracking cookies. It uses browser local storage for your JWT session token (flowboard_token), a small profile snapshot (flowboard_user: name, email, avatar, theme) so the interface can greet you without an extra request, and your theme and accent colour choices (fb-theme, fb-accent) so the page renders in your colours straight away.',
          'These are strictly necessary for the app to work: without the token, the API and realtime hub cannot tell who you are.'
        ]
      },
      {
        heading: 'Third-party content',
        body: [
          'Avatars are coloured initials or a photo you upload, stored with your profile. No third-party trackers are embedded.'
        ]
      },
      {
        heading: 'Managing storage',
        body: [
          'Logging out removes the token and profile from local storage. You can also clear site data for this origin in your browser settings at any time; you will simply need to log in again.'
        ]
      },
      {
        heading: 'Questions',
        body: [
          'If anything here is unclear, contact demo@gmail.com.'
        ]
      }
    ]
  }
};
