export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface BoardMember {
  userId: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  role: number;
  joinedAt: string;
}

export interface Label {
  id: string;
  boardId: string;
  name: string;
  color: string;
}

export interface Card {
  id: string;
  listId: string;
  title: string;
  description?: string;
  position: number;
  priority: number;
  dueDate?: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  assignees: User[];
  labels: Label[];
  commentsCount: number;
  checklistCompletedCount: number;
  checklistTotalCount: number;
}

export interface BoardList {
  id: string;
  boardId: string;
  title: string;
  position: number;
  cards: Card[];
}

export interface Board {
  id: string;
  title: string;
  description?: string;
  ownerId: string;
  backgroundColor: string;
  createdAt: string;
  members: BoardMember[];
  lists: BoardList[];
  labels: Label[];
}

export interface Comment {
  id: string;
  cardId: string;
  userId: string;
  userFullName: string;
  userAvatarUrl?: string;
  text: string;
  createdAt: string;
}

export interface Activity {
  id: string;
  boardId: string;
  userId: string;
  userFullName: string;
  userAvatarUrl?: string;
  action: string;
  details: string;
  createdAt: string;
}
