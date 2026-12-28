import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BoardService } from '../../core/services/board.service';
import { Board } from '../../core/models/models';
import { AvatarComponent } from '../../shared/avatar.component';
import { UserMenuComponent } from '../../shared/user-menu.component';

@Component({
  selector: 'app-board-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AvatarComponent, UserMenuComponent],
  styleUrl: './board-list.component.scss',
  template: `
    <header class="app-header">
      <nav class="navbar px-3 px-md-4 py-2" aria-label="Main">
        <div class="container-fluid p-0">
          <a class="fb-logo" routerLink="/boards" aria-label="FlowBoard home"><span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard</a>
          <div class="d-flex align-items-center gap-2">
            <a routerLink="/dashboard" class="btn btn-ghost-light btn-sm">Dashboard</a>
            <a routerLink="/boards" class="btn btn-glass btn-sm" aria-current="page">My Boards</a>
            <app-user-menu></app-user-menu>
          </div>
        </div>
      </nav>
    </header>

    <main class="container my-4 my-md-5">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">My Boards</h1>
          <p class="text-muted mb-0">Pick a board to open it, or create a new one for your team.</p>
        </div>
        <div class="d-flex flex-wrap gap-2">
          <a routerLink="/dashboard" class="btn btn-outline-primary fw-semibold">View live dashboard</a>
          <button class="btn btn-primary fw-semibold" data-bs-toggle="modal" data-bs-target="#createBoardModal" [disabled]="!bootstrapReady">
            + Create new board
          </button>
        </div>
      </div>

      <div *ngIf="errorMessage" class="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
        <span>{{ errorMessage }}</span>
        <button class="btn btn-sm btn-outline-danger" (click)="loadBoards()">Retry</button>
      </div>

      <div class="mb-4" *ngIf="!loading && boards.length > 0">
        <label class="form-label fw-semibold" for="board-search">Search boards</label>
        <input id="board-search" type="search" class="form-control" [(ngModel)]="searchText"
               placeholder="Search by board name or description…" style="max-width: 420px;">
      </div>

      <div *ngIf="loading" class="text-center py-5" role="status" aria-label="Loading your boards">
        <div class="spinner-border text-primary"></div>
        <p class="text-muted mt-2">Loading your boards…</p>
      </div>

      <div *ngIf="!loading && boards.length === 0 && !errorMessage" class="text-center py-5 fb-surface rounded-4 shadow-sm">
        <h2 class="h5 fw-bold">No boards yet</h2>
        <p class="text-muted">Create your first board to start organising tasks with your team.</p>
        <button class="btn btn-primary mt-1" data-bs-toggle="modal" data-bs-target="#createBoardModal" [disabled]="!bootstrapReady">Create your first board</button>
      </div>

      <div *ngIf="!loading && boards.length > 0 && filteredBoards.length === 0" class="empty-note py-4">
        No boards match “{{ searchText }}”. <button class="btn btn-link btn-sm p-0 align-baseline" (click)="searchText = ''">Clear search</button>
      </div>

      <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-4" *ngIf="!loading && filteredBoards.length > 0">
        <div class="col" *ngFor="let board of filteredBoards">
          <button type="button" class="board-tile p-4 d-flex flex-column justify-content-between h-100"
                  [style.background]="'linear-gradient(140deg, ' + (board.backgroundColor || '#4f46e5') + ' 0%, #0f172a 135%)'"
                  [routerLink]="['/boards', board.id]"
                  [attr.aria-label]="'Open board ' + board.title">
            <span>
              <span class="h5 fw-bold d-block mb-1">{{ board.title }}</span>
              <span class="small d-block" style="color: rgba(255,255,255,.82)">{{ board.description || 'No description yet' }}</span>
            </span>
            <span class="d-flex justify-content-between align-items-center mt-4">
              <span class="d-flex align-items-center gap-2">
                <span class="d-flex" aria-hidden="true">
                  <app-avatar *ngFor="let m of board.members.slice(0, 4)" [name]="m.fullName"
                              [avatarImage]="m.avatarImage" [avatarUrl]="m.avatarUrl"
                              [color]="m.avatarColor" [size]="26" class="board-tile-avatar"></app-avatar>
                  <span *ngIf="board.members.length > 4" class="avatar avatar-sm avatar-more">+{{ board.members.length - 4 }}</span>
                </span>
                <small style="color: rgba(255,255,255,.85)">{{ board.members.length }} {{ board.members.length === 1 ? 'member' : 'members' }}</small>
              </span>
              <span class="badge badge-glass">Open board →</span>
            </span>
          </button>
        </div>
      </div>
    </main>

    <div class="modal fade" id="createBoardModal" tabindex="-1" aria-labelledby="createBoardTitle" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5 fw-bold" id="createBoardTitle">Create a new board</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close create board dialog"></button>
          </div>
          <div class="modal-body">
            <div *ngIf="createError" class="alert alert-danger py-2" role="alert">{{ createError }}</div>
            <div class="mb-3">
              <label class="form-label fw-semibold" for="new-board-title">Board name <span class="text-danger" aria-hidden="true">*</span></label>
              <input id="new-board-title" type="text" class="form-control" [(ngModel)]="newBoardTitle"
                     placeholder="e.g. Q1 Product Launch" maxlength="100" (keydown.enter)="createBoard()">
            </div>
            <div class="mb-3">
              <label class="form-label fw-semibold" for="new-board-desc">Description <span class="text-muted fw-normal">(optional)</span></label>
              <textarea id="new-board-desc" class="form-control" [(ngModel)]="newBoardDesc" rows="2"
                        placeholder="What is this board for?"></textarea>
            </div>
            <div>
              <span class="form-label fw-semibold d-block" id="board-color-label">Board colour</span>
              <div class="d-flex flex-wrap gap-2" role="group" aria-labelledby="board-color-label">
                <button type="button" *ngFor="let color of colors" class="color-swatch"
                        [style.background-color]="color" [attr.aria-pressed]="newBoardColor === color"
                        [attr.aria-label]="'Use board colour ' + colorName(color)" [title]="colorName(color)"
                        (click)="newBoardColor = color"></button>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal" id="closeCreateModal">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="createBoard()" [disabled]="!newBoardTitle.trim() || creating">
              <span *ngIf="creating" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
              {{ creating ? 'Creating…' : 'Create board' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class BoardListComponent implements OnInit {
  bootstrapReady = false;
  boards: Board[] = [];
  loading = true;
  creating = false;
  searchText = '';
  errorMessage = '';
  createError = '';
  newBoardTitle = '';
  newBoardDesc = '';
  newBoardColor = '#4f46e5';
  colors = ['#4f46e5', '#0079bf', '#0f766e', '#b45309', '#be123c', '#7c3aed', '#334155'];
  private colorNames: Record<string, string> = {
    '#4f46e5': 'Indigo', '#0079bf': 'Blue', '#0f766e': 'Teal', '#b45309': 'Amber',
    '#be123c': 'Rose', '#7c3aed': 'Violet', '#334155': 'Slate'
  };
  colorName(color: string): string { return this.colorNames[color] ?? color; }

  constructor(private boardService: BoardService, private router: Router) {}

  get filteredBoards(): Board[] {
    const q = this.searchText.trim().toLowerCase();
    if (!q) return this.boards;
    return this.boards.filter(b =>
      b.title.toLowerCase().includes(q) || (b.description || '').toLowerCase().includes(q));
  }

  ngOnInit(): void { loadBootstrap().then(() => this.bootstrapReady = true).catch(() => this.errorMessage = 'Some page panels could not load. Refresh the page to try again.'); this.loadBoards(); }

  loadBoards() {
    this.loading = true; this.errorMessage = '';
    this.boardService.getBoards().subscribe({
      next: (data) => { this.boards = data; this.loading = false; },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.status === 0
          ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running, then retry.'
          : 'Your boards could not be loaded. Please try again.';
      }
    });
  }

  createBoard() {
    if (!this.newBoardTitle.trim()) return;
    this.creating = true; this.createError = '';
    this.boardService.createBoard({
      title: this.newBoardTitle.trim(),
      description: this.newBoardDesc.trim(),
      backgroundColor: this.newBoardColor
    }).subscribe({
      next: (board) => {
        this.creating = false; this.newBoardTitle = ''; this.newBoardDesc = '';
        document.getElementById('closeCreateModal')?.click();
        this.router.navigate(['/boards', board.id]);
      },
      error: (err) => {
        this.creating = false;
        this.createError = err.status === 0
          ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running, then retry.'
          : (err.error?.message || 'The board could not be created. Please try again.');
      }
    });
  }

}

// Bootstrap's data-bs-* behaviours (modals, offcanvas, dropdowns) are only
// needed on board screens, so load the library lazily with those routes and
// expose it as a global for the card-detail modal.
async function loadBootstrap(): Promise<void> {
  if ((window as any).bootstrap) return;
  // @ts-ignore - Bootstrap ships no bundled types for this entry point
  const bootstrap = await import('bootstrap/dist/js/bootstrap.bundle.min.js');
  (window as any).bootstrap = (bootstrap as any).default ?? bootstrap;
}
