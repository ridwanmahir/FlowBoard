import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Board, BoardList, Card, Comment, Activity, BoardMessage, Dashboard, CardAttachment, MemberProgressReport } from '../models/models';
import { HttpEvent } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class BoardService {
  private apiUrl = `${environment.apiBaseUrl}/api`;

  constructor(private http: HttpClient) {}

  getBoards(): Observable<Board[]> {
    return this.http.get<Board[]>(`${this.apiUrl}/boards`);
  }

  getBoard(id: string): Observable<Board> {
    return this.http.get<Board>(`${this.apiUrl}/boards/${id}`);
  }

  createBoard(dto: { title: string; description?: string; backgroundColor?: string }): Observable<Board> {
    return this.http.post<Board>(`${this.apiUrl}/boards`, dto);
  }

  updateBoard(id: string, dto: { title: string; description?: string; backgroundColor?: string }): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/boards/${id}`, dto);
  }

  deleteBoard(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/boards/${id}`);
  }

  addMember(boardId: string, email: string, role: number): Observable<Board> {
    return this.http.post<Board>(`${this.apiUrl}/boards/${boardId}/members`, { email, role });
  }

  removeMember(boardId: string, userId: string): Observable<Board> {
    return this.http.delete<Board>(`${this.apiUrl}/boards/${boardId}/members/${userId}`);
  }

  getActivities(boardId: string): Observable<Activity[]> {
    return this.http.get<Activity[]>(`${this.apiUrl}/boards/${boardId}/activities`);
  }

  createList(boardId: string, title: string, position: number): Observable<BoardList> {
    return this.http.post<BoardList>(`${this.apiUrl}/boards/${boardId}/lists`, { title, position });
  }

  updateList(boardId: string, listId: string, title: string, position: number): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/boards/${boardId}/lists/${listId}`, { title, position });
  }

  deleteList(boardId: string, listId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/boards/${boardId}/lists/${listId}`);
  }

  getCard(cardId: string): Observable<Card> {
    return this.http.get<Card>(`${this.apiUrl}/cards/${cardId}`);
  }

  createCard(dto: { listId: string; title: string; description?: string; position?: number; priority?: number; dueDate?: string }): Observable<Card> {
    return this.http.post<Card>(`${this.apiUrl}/cards`, dto);
  }

  updateCard(cardId: string, dto: { title: string; description?: string; priority?: number; dueDate?: string }): Observable<Card> {
    return this.http.put<Card>(`${this.apiUrl}/cards/${cardId}`, dto);
  }

  deleteCard(cardId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/cards/${cardId}`);
  }

  moveCard(cardId: string, targetListId: string, newPosition: number): Observable<Card> {
    return this.http.put<Card>(`${this.apiUrl}/cards/${cardId}/move`, { targetListId, newPosition });
  }

  addAssignee(cardId: string, assigneeId: string): Observable<Card> {
    return this.http.post<Card>(`${this.apiUrl}/cards/${cardId}/assignees/${assigneeId}`, {});
  }

  removeAssignee(cardId: string, assigneeId: string): Observable<Card> {
    return this.http.delete<Card>(`${this.apiUrl}/cards/${cardId}/assignees/${assigneeId}`);
  }

  getComments(cardId: string): Observable<Comment[]> {
    return this.http.get<Comment[]>(`${this.apiUrl}/cards/${cardId}/comments`);
  }

  addComment(cardId: string, text: string): Observable<Comment> {
    return this.http.post<Comment>(`${this.apiUrl}/cards/${cardId}/comments`, { text });
  }

  getDashboard(): Observable<Dashboard> {
    return this.http.get<Dashboard>(`${this.apiUrl}/dashboard`);
  }

  getBoardMessages(boardId: string): Observable<BoardMessage[]> {
    return this.http.get<BoardMessage[]>(`${this.apiUrl}/boards/${boardId}/messages`);
  }

  postBoardMessage(boardId: string, text: string): Observable<BoardMessage> {
    return this.http.post<BoardMessage>(`${this.apiUrl}/boards/${boardId}/messages`, { text });
  }

  // ---- Task attachments (proof of progress) ----

  getAttachments(cardId: string): Observable<CardAttachment[]> {
    return this.http.get<CardAttachment[]>(`${this.apiUrl}/cards/${cardId}/attachments`);
  }

  uploadAttachment(cardId: string, file: File, caption?: string): Observable<HttpEvent<CardAttachment>> {
    const form = new FormData();
    form.append('file', file, file.name);
    if (caption) form.append('caption', caption);
    return this.http.post<CardAttachment>(
      `${this.apiUrl}/cards/${cardId}/attachments`, form,
      { reportProgress: true, observe: 'events' });
  }

  deleteAttachment(attachmentId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/attachments/${attachmentId}`);
  }

  /** Authenticated download/preview: fetch as blob (JWT header needed). */
  downloadAttachment(attachmentId: string, inline = false): Observable<Blob> {
    return this.http.get(
      `${this.apiUrl}/attachments/${attachmentId}/download${inline ? '?inline=true' : ''}`,
      { responseType: 'blob' });
  }

  // ---- Manager approval ----

  submitForApproval(cardId: string): Observable<Card> {
    return this.http.post<Card>(`${this.apiUrl}/cards/${cardId}/submit`, {});
  }

  reviewCard(cardId: string, approve: boolean, note?: string): Observable<Card> {
    return this.http.post<Card>(`${this.apiUrl}/cards/${cardId}/review`, { approve, note });
  }

  getMemberProgress(boardId?: string | null, days?: number | null): Observable<MemberProgressReport> {
    const params: string[] = [];
    if (boardId) params.push(`boardId=${boardId}`);
    if (days) params.push(`days=${days}`);
    const query = params.length ? `?${params.join('&')}` : '';
    return this.http.get<MemberProgressReport>(`${this.apiUrl}/dashboard/members${query}`);
  }
}

