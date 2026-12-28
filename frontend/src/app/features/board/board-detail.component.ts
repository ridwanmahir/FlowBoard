import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DragDropModule, CdkDragDrop, transferArrayItem, moveItemInArray } from '@angular/cdk/drag-drop';
import { BoardService } from '../../core/services/board.service';
import { AuthService } from '../../core/services/auth.service';
import { SignalRService } from '../../core/services/signalr.service';
import { Board, BoardList, Card, Comment, Activity } from '../../core/models/models';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-board-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DragDropModule],
  template: `
    <div *ngIf="loading" class="text-center py-5 mt-5">
      <div class="spinner-border text-primary" role="status"></div>
      <p class="text-muted mt-2">Loading board...</p>
    </div>

    <div *ngIf="!loading && board" class="board-container d-flex flex-column vh-100" [style.background-color]="board.backgroundColor || '#0079bf'">
      <!-- Navbar / Header -->
      <nav class="navbar navbar-dark px-4 py-2 bg-dark bg-opacity-25 justify-content-between align-items-center">
        <div class="d-flex align-items-center gap-3">
          <a routerLink="/boards" class="btn btn-sm btn-light bg-opacity-25 text-white border-0">&larr; Boards</a>
          <h4 class="text-white fw-bold mb-0">{{ board.title }}</h4>
          <span class="badge bg-light bg-opacity-25 text-white">{{ board.lists.length }} Lists</span>
        </div>
        <div class="d-flex align-items-center gap-3">
          <!-- Members avatars -->
          <div class="d-flex align-items-center">
            <div *ngFor="let m of board!.members" class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center fw-bold me-1"
                 style="width: 32px; height: 32px; font-size: 12px; overflow: hidden;" title="{{m.fullName}} ({{m.role}})">
              <img *ngIf="m.avatarUrl" [src]="m.avatarUrl" class="w-100 h-100 object-fit-cover" alt="{{m.fullName}}">
              <span *ngIf="!m.avatarUrl">{{ m.fullName.charAt(0) }}</span>
            </div>
            <button class="btn btn-sm btn-light bg-opacity-25 text-white border-0 ms-2" data-bs-toggle="modal" data-bs-target="#inviteModal">+ Invite</button>
          </div>
          <button class="btn btn-sm btn-light bg-opacity-25 text-white border-0" data-bs-toggle="offcanvas" data-bs-target="#activityOffcanvas" (click)="loadActivities()">Activity</button>
          <button class="btn btn-sm btn-outline-light" (click)="logout()">Log Out</button>
        </div>
      </nav>

      <!-- Board Lists Area -->
      <div class="flex-grow-1 overflow-x-auto p-4 d-flex align-items-start gap-3 board-canvas">
        <div *ngFor="let list of board.lists" class="card list-column bg-light border-0 shadow-sm flex-shrink-0">
          <div class="card-header bg-transparent border-0 d-flex justify-content-between align-items-center py-2 px-3">
            <h6 class="fw-bold mb-0 text-dark">{{ list.title }}</h6>
            <div class="dropdown">
              <button class="btn btn-sm btn-link text-dark text-decoration-none" data-bs-toggle="dropdown">&hellip;</button>
              <ul class="dropdown-menu">
                <li><button class="dropdown-item text-danger small" (click)="deleteList(list.id)">Delete List</button></li>
              </ul>
            </div>
          </div>

          <!-- Cards Container with CDK Drag and Drop -->
          <div class="card-body p-2 overflow-y-auto card-list-body"
               cdkDropList
               [cdkDropListData]="list.cards"
               [cdkDropListConnectedTo]="connectedDropLists"
               (cdkDropListDropped)="dropCard($event, list.id)">
            <div *ngFor="let card of list.cards" class="card card-item mb-2 border-0 shadow-sm cursor-pointer p-2" cdkDrag (click)="openCardDetail(card)">
              <div class="d-flex justify-content-between align-items-start mb-1">
                <span class="fw-semibold text-dark small">{{ card.title }}</span>
                <span class="badge" [ngClass]="{
                  'bg-danger': card.priority === 3,
                  'bg-warning text-dark': card.priority === 2,
                  'bg-info text-dark': card.priority === 1,
                  'bg-secondary': card.priority === 0
                }">{{ getPriorityName(card.priority) }}</span>
              </div>
              <p *ngIf="card.description" class="text-muted small text-truncate mb-2" style="font-size: 11px;">{{ card.description }}</p>
              <div class="d-flex justify-content-between align-items-center mt-1">
                <div class="d-flex gap-1">
                  <span *ngFor="let lbl of card.labels" class="badge" [style.background-color]="lbl.color" style="font-size: 9px;">{{ lbl.name }}</span>
                </div>
                <div class="d-flex align-items-center gap-2 text-muted" style="font-size: 11px;">
                  <span *ngIf="card.commentsCount > 0">💬 {{ card.commentsCount }}</span>
                  <span *ngIf="card.dueDate">📅 {{ card.dueDate | date:'MMM d' }}</span>
                </div>
              </div>
            </div>
            <div *ngIf="list.cards.length === 0" class="text-center text-muted py-3 small fst-italic">No cards yet</div>
          </div>

          <!-- Add Card Footer -->
          <div class="card-footer bg-transparent border-0 p-2">
            <div *ngIf="addingCardListId !== list.id">
              <button class="btn btn-sm btn-light w-100 text-start text-muted fw-semibold" (click)="addingCardListId = list.id">+ Add a card</button>
            </div>
            <div *ngIf="addingCardListId === list.id">
              <textarea class="form-control form-control-sm mb-2" [(ngModel)]="newCardTitle" placeholder="Enter card title..." rows="2"></textarea>
              <div class="d-flex gap-2">
                <button class="btn btn-sm btn-primary" (click)="createCard(list.id)" [disabled]="!newCardTitle.trim()">Add Card</button>
                <button class="btn btn-sm btn-secondary" (click)="addingCardListId = null">Cancel</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Add List Column -->
        <div class="flex-shrink-0" style="width: 280px;">
          <div *ngIf="!addingList" class="card bg-white bg-opacity-25 border-0 shadow-sm cursor-pointer p-3 text-white fw-semibold" (click)="addingList = true">
            + Add another list
          </div>
          <div *ngIf="addingList" class="card bg-white p-3 shadow-sm border-0">
            <input type="text" class="form-control form-control-sm mb-2" [(ngModel)]="newListTitle" placeholder="Enter list title...">
            <div class="d-flex gap-2">
              <button class="btn btn-sm btn-primary" (click)="createList()" [disabled]="!newListTitle.trim()">Add List</button>
              <button class="btn btn-sm btn-secondary" (click)="addingList = false">Cancel</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Card Detail Modal -->
    <div class="modal fade" id="cardDetailModal" tabindex="-1" *ngIf="selectedCard">
      <div class="modal-dialog modal-lg">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title fw-bold text-dark">{{ selectedCard.title }}</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <div class="row">
              <div class="col-md-8">
                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted">Description</label>
                  <textarea class="form-control" [(ngModel)]="selectedCard.description" rows="3"></textarea>
                  <button class="btn btn-sm btn-primary mt-2" (click)="updateCardDetails()">Save Description</button>
                </div>

                <!-- Comments Section -->
                <div class="mt-4">
                  <h6 class="fw-bold">Activity & Comments</h6>
                  <div class="mb-3">
                    <textarea class="form-control form-control-sm mb-2" [(ngModel)]="newCommentText" placeholder="Write a comment..." rows="2"></textarea>
                    <button class="btn btn-sm btn-primary" (click)="addComment()" [disabled]="!newCommentText.trim()">Comment</button>
                  </div>
                  <div class="comment-list">
                    <div *ngFor="let comment of cardComments" class="d-flex gap-2 mb-3 bg-light p-2 rounded">
                      <div class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                           style="width: 28px; height: 28px; font-size: 11px; overflow: hidden;">
                        <img *ngIf="comment.userAvatarUrl" [src]="comment.userAvatarUrl" class="w-100 h-100 object-fit-cover" alt="">
                        <span *ngIf="!comment.userAvatarUrl">{{ comment.userFullName.charAt(0) }}</span>
                      </div>
                      <div>
                        <div class="d-flex align-items-center gap-2">
                          <span class="fw-semibold small text-dark">{{ comment.userFullName }}</span>
                          <small class="text-muted" style="font-size: 10px;">{{ comment.createdAt | date:'short' }}</small>
                        </div>
                        <p class="small text-dark mb-0 mt-1">{{ comment.text }}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="col-md-4 border-start">
                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted">Priority</label>
                  <select class="form-select form-select-sm" [(ngModel)]="selectedCard.priority" (change)="updateCardDetails()">
                    <option [value]="0">Low</option>
                    <option [value]="1">Medium</option>
                    <option [value]="2">High</option>
                    <option [value]="3">Urgent</option>
                  </select>
                </div>

                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted">Due Date</label>
                  <input type="date" class="form-control form-control-sm" [ngModel]="selectedCard.dueDate | date:'yyyy-MM-dd'" (ngModelChange)="selectedCard.dueDate = $event; updateCardDetails()">
                </div>

                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted">Assignees</label>
                  <div class="d-flex flex-column gap-1">
                    <div *ngFor="let m of board!.members" class="form-check">
                      <input class="form-check-input" type="checkbox" [checked]="isAssigned(m.userId)" (change)="toggleAssignee(m.userId)">
                      <label class="form-check-label small">{{ m.fullName }}</label>
                    </div>
                  </div>
                </div>

                <button class="btn btn-outline-danger btn-sm w-100 mt-3" (click)="deleteCard(selectedCard.id)">Delete Card</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Invite Modal -->
    <div class="modal fade" id="inviteModal" tabindex="-1">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title fw-bold">Invite Member to Board</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label fw-semibold">User Email</label>
              <input type="email" class="form-control" [(ngModel)]="inviteEmail" placeholder="sarah&#64;flowboard.com">
            </div>
            <div class="mb-3">
              <label class="form-label fw-semibold">Role</label>
              <select class="form-select" [(ngModel)]="inviteRole">
                <option [value]="1">Admin</option>
                <option [value]="2">Member</option>
                <option [value]="3">Viewer</option>
              </select>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal" id="closeInviteModal">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="inviteMember()" [disabled]="!inviteEmail.trim()">Send Invite</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Activity Offcanvas -->
    <div class="offcanvas offcanvas-end" tabindex="-1" id="activityOffcanvas">
      <div class="offcanvas-header">
        <h5 class="offcanvas-title fw-bold">Board Activity Log</h5>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
      </div>
      <div class="offcanvas-body">
        <div *ngFor="let act of activities" class="d-flex gap-2 mb-3 border-bottom pb-2">
          <div class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
               style="width: 28px; height: 28px; font-size: 11px;">
            {{ act.userFullName.charAt(0) }}
          </div>
          <div>
            <span class="fw-semibold small text-dark">{{ act.userFullName }}</span>
            <p class="small text-muted mb-0">{{ act.details }}</p>
            <small class="text-muted" style="font-size: 10px;">{{ act.createdAt | date:'short' }}</small>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .board-container {
      overflow: hidden;
    }
    .board-canvas {
      height: calc(100vh - 56px);
    }
    .list-column {
      width: 280px;
      max-height: 100%;
      background-color: #ebecf0 !important;
      border-radius: 12px;
    }
    .card-list-body {
      max-height: calc(100vh - 220px);
    }
    .card-item {
      border-radius: 8px;
    }
  `]
})
export class BoardDetailComponent implements OnInit, OnDestroy {
  boardId = '';
  board: Board | null = null;
  loading = true;

  addingList = false;
  newListTitle = '';
  addingCardListId: string | null = null;
  newCardTitle = '';

  selectedCard: Card | null = null;
  cardComments: Comment[] = [];
  newCommentText = '';

  inviteEmail = '';
  inviteRole = 2; // Member

  activities: Activity[] = [];
  connectedDropLists: string[] = [];
  private subs = new Subscription();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private boardService: BoardService,
    public authService: AuthService,
    private signalRService: SignalRService
  ) {}

  ngOnInit(): void {
    this.boardId = this.route.snapshot.paramMap.get('id') || '';
    if (this.boardId) {
      this.loadBoard();
      this.signalRService.startConnection(this.boardId);
      this.subs.add(this.signalRService.boardUpdated$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.listCreated$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.listUpdated$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.listDeleted$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.memberJoined$.subscribe(() => this.loadBoard()));
    }
  }

  ngOnDestroy(): void {
    if (this.boardId) {
      this.signalRService.stopConnection(this.boardId);
    }
    this.subs.unsubscribe();
  }

  loadBoard() {
    this.boardService.getBoard(this.boardId).subscribe({
      next: (data) => {
        this.board = data;
        this.loading = false;
        this.connectedDropLists = data.lists.map(l => l.id);
      },
      error: () => {
        this.loading = false;
        this.router.navigate(['/boards']);
      }
    });
  }

  createList() {
    if (!this.newListTitle.trim()) return;
    this.boardService.createList(this.boardId, this.newListTitle, 1000).subscribe({
      next: () => {
        this.newListTitle = '';
        this.addingList = false;
        this.loadBoard();
      }
    });
  }

  deleteList(listId: string) {
    if (confirm('Delete this list?')) {
      this.boardService.deleteList(this.boardId, listId).subscribe({
        next: () => this.loadBoard()
      });
    }
  }

  createCard(listId: string) {
    if (!this.newCardTitle.trim()) return;
    this.boardService.createCard({
      listId,
      title: this.newCardTitle,
      position: 1000
    }).subscribe({
      next: () => {
        this.newCardTitle = '';
        this.addingCardListId = null;
        this.loadBoard();
      }
    });
  }

  dropCard(event: CdkDragDrop<Card[]>, targetListId: string) {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    const card = event.container.data[event.currentIndex];
    const newPos = (event.currentIndex + 1) * 1000;
    this.boardService.moveCard(card.id, targetListId, newPos).subscribe({
      next: () => this.loadBoard()
    });
  }

  openCardDetail(card: Card) {
    this.selectedCard = { ...card };
    this.boardService.getComments(card.id).subscribe({
      next: (comments) => this.cardComments = comments
    });
    const modalEl = document.getElementById('cardDetailModal');
    if (modalEl) {
      // @ts-ignore
      const modal = new bootstrap.Modal(modalEl);
      modal.show();
    }
  }

  updateCardDetails() {
    if (!this.selectedCard) return;
    this.boardService.updateCard(this.selectedCard.id, {
      title: this.selectedCard.title,
      description: this.selectedCard.description,
      priority: Number(this.selectedCard.priority),
      dueDate: this.selectedCard.dueDate
    }).subscribe({
      next: () => this.loadBoard()
    });
  }

  deleteCard(cardId: string) {
    this.boardService.deleteCard(cardId).subscribe({
      next: () => {
        document.querySelector('.btn-close')?.dispatchEvent(new MouseEvent('click'));
        this.loadBoard();
      }
    });
  }

  isAssigned(userId: string): boolean {
    return !!this.selectedCard?.assignees?.some(a => a.id === userId);
  }

  toggleAssignee(userId: string) {
    if (!this.selectedCard) return;
    if (this.isAssigned(userId)) {
      this.boardService.removeAssignee(this.selectedCard.id, userId).subscribe({
        next: (card) => this.selectedCard = card
      });
    } else {
      this.boardService.addAssignee(this.selectedCard.id, userId).subscribe({
        next: (card) => this.selectedCard = card
      });
    }
  }

  addComment() {
    if (!this.selectedCard || !this.newCommentText.trim()) return;
    this.boardService.addComment(this.selectedCard.id, this.newCommentText).subscribe({
      next: (comment) => {
        this.cardComments.push(comment);
        this.newCommentText = '';
      }
    });
  }

  inviteMember() {
    if (!this.inviteEmail.trim()) return;
    this.boardService.addMember(this.boardId, this.inviteEmail, Number(this.inviteRole)).subscribe({
      next: () => {
        this.inviteEmail = '';
        document.getElementById('closeInviteModal')?.click();
        this.loadBoard();
      }
    });
  }

  loadActivities() {
    this.boardService.getActivities(this.boardId).subscribe({
      next: (acts) => this.activities = acts
    });
  }

  getPriorityName(p: number): string {
    switch (p) {
      case 3: return 'Urgent';
      case 2: return 'High';
      case 1: return 'Medium';
      default: return 'Low';
    }
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
