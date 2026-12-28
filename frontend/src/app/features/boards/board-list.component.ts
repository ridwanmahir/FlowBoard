import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BoardService } from '../../core/services/board.service';
import { AuthService } from '../../core/services/auth.service';
import { Board } from '../../core/models/models';

@Component({
  selector: 'app-board-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <nav class="navbar navbar-expand-lg navbar-dark bg-dark px-4 shadow-sm">
      <div class="container-fluid">
        <a class="navbar-brand fw-bold" routerLink="/boards">FlowBoard</a>
        <div class="d-flex align-items-center">
          <span class="text-light me-3 small">Hello, {{ authService.currentUser()?.fullName }}</span>
          <button class="btn btn-outline-light btn-sm" (click)="logout()">Log Out</button>
        </div>
      </div>
    </nav>

    <div class="container my-5">
      <div class="d-flex justify-content-between align-items-center mb-4">
        <h3 class="fw-bold mb-0">My Boards</h3>
        <button class="btn btn-primary fw-semibold" data-bs-toggle="modal" data-bs-target="#createBoardModal">
          + Create New Board
        </button>
      </div>

      <div *ngIf="loading" class="text-center py-5">
        <div class="spinner-border text-primary" role="status"></div>
        <p class="text-muted mt-2">Loading your boards...</p>
      </div>

      <div *ngIf="!loading && boards.length === 0" class="text-center py-5 bg-white rounded shadow-sm border">
        <h5 class="text-muted">No boards found</h5>
        <p class="text-muted small">Create your first board to start organizing tasks.</p>
        <button class="btn btn-primary btn-sm mt-2" data-bs-toggle="modal" data-bs-target="#createBoardModal">Create Board</button>
      </div>

      <div class="row row-cols-1 row-cols-md-3 g-4" *ngIf="!loading && boards.length > 0">
        <div class="col" *ngFor="let board of boards">
          <div class="card h-100 shadow-sm border-0 text-white cursor-pointer board-card"
               [style.background-color]="board.backgroundColor || '#0079bf'"
               [routerLink]="['/boards', board.id]">
            <div class="card-body d-flex flex-column justify-content-between">
              <div>
                <h5 class="card-title fw-bold">{{ board.title }}</h5>
                <p class="card-text small text-white-50 text-truncate">{{ board.description || 'No description' }}</p>
              </div>
              <div class="d-flex justify-content-between align-items-center mt-3">
                <small class="text-white-50">{{ board.members.length }} member(s)</small>
                <span class="badge bg-light text-dark">Open &rarr;</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Create Board Modal -->
    <div class="modal fade" id="createBoardModal" tabindex="-1">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title fw-bold">Create New Board</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label fw-semibold">Board Title</label>
              <input type="text" class="form-control" [(ngModel)]="newBoardTitle" placeholder="e.g. Q1 Product Launch">
            </div>
            <div class="mb-3">
              <label class="form-label fw-semibold">Description</label>
              <textarea class="form-control" [(ngModel)]="newBoardDesc" rows="2" placeholder="Brief summary of board goals"></textarea>
            </div>
            <div class="mb-3">
              <label class="form-label fw-semibold">Background Color</label>
              <div class="d-flex gap-2">
                <div *ngFor="let color of colors"
                     class="rounded-circle cursor-pointer border"
                     [style.background-color]="color"
                     style="width: 32px; height: 32px;"
                     [class.border-3]="newBoardColor === color"
                     [class.border-dark]="newBoardColor === color"
                     (click)="newBoardColor = color">
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal" id="closeCreateModal">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="createBoard()" [disabled]="!newBoardTitle.trim() || creating">
              <span *ngIf="creating" class="spinner-border spinner-border-sm me-1"></span>
              Create Board
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .board-card {
      transition: transform 0.2s ease, box-shadow 0.2s ease;
      min-height: 140px;
    }
    .board-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 .5rem 1rem rgba(0,0,0,.15)!important;
    }
  `]
})
export class BoardListComponent implements OnInit {
  boards: Board[] = [];
  loading = true;
  creating = false;

  newBoardTitle = '';
  newBoardDesc = '';
  newBoardColor = '#0079bf';
  colors = ['#0079bf', '#d29034', '#519839', '#b04632', '#89609e', '#cd5a91'];

  constructor(public authService: AuthService, private boardService: BoardService, private router: Router) {}

  ngOnInit(): void {
    this.loadBoards();
  }

  loadBoards() {
    this.loading = true;
    this.boardService.getBoards().subscribe({
      next: (data) => {
        this.boards = data;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  createBoard() {
    if (!this.newBoardTitle.trim()) return;
    this.creating = true;
    this.boardService.createBoard({
      title: this.newBoardTitle,
      description: this.newBoardDesc,
      backgroundColor: this.newBoardColor
    }).subscribe({
      next: (board) => {
        this.creating = false;
        this.newBoardTitle = '';
        this.newBoardDesc = '';
        // close modal via DOM
        document.getElementById('closeCreateModal')?.click();
        this.router.navigate(['/boards', board.id]);
      },
      error: () => {
        this.creating = false;
      }
    });
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
