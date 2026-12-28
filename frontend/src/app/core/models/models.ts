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

export interface BoardMessage {
  id: string;
  boardId: string;
  userId: string;
  userFullName: string;
  userAvatarUrl?: string;
  text: string;
  createdAt: string;
}

export interface BoardProgress {
  id: string; title: string; backgroundColor: string; role: number;
  memberCount: number; totalTasks: number; completedTasks: number;
  overdueTasks: number; completionPercent: number;
}

export interface StatusCount { label: string; count: number; }

export interface Workload {
  userId: string; fullName: string; avatarUrl?: string;
  openTasks: number; completedTasks: number; overdueTasks: number;
}

export interface UpcomingTask {
  cardId: string; title: string; boardId: string; boardTitle: string;
  listTitle: string; priority: number; dueDate: string; isOverdue: boolean;
  assignees: string[];
}

export interface DashboardActivity {
  id: string; boardId: string; boardTitle: string; userFullName: string;
  userAvatarUrl?: string; action: string; details: string; createdAt: string;
}

export interface Dashboard {
  generatedAt: string;
  totalBoards: number; totalTasks: number; completedTasks: number;
  openTasks: number; overdueTasks: number; dueSoonTasks: number;
  completionPercent: number;
  boards: BoardProgress[]; byStatus: StatusCount[]; byPriority: StatusCount[];
  workload: Workload[]; upcoming: UpcomingTask[]; recentActivity: DashboardActivity[];
}
