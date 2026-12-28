export type ThemePreference = 'light' | 'dark' | 'system';

export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  avatarColor?: string;
  avatarImage?: string | null;
  bio?: string | null;
  jobTitle?: string | null;
  location?: string | null;
  theme?: ThemePreference;
  accentColor?: string;
}

export interface ProfileStats {
  boardsCount: number;
  assignedTasks: number;
  completedTasks: number;
  commentsCount: number;
  chatMessagesCount: number;
  attachmentsCount: number;
}

export interface CardAttachment {
  id: string; cardId: string; boardId: string;
  fileName: string; contentType: string; sizeBytes: number;
  caption?: string | null; isImage: boolean;
  uploadedById: string; uploadedByName: string;
  uploadedByAvatarColor?: string; uploadedByAvatarImage?: string | null;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  /** Null when viewing another user's profile. */
  email?: string | null;
  bio?: string | null;
  jobTitle?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
  avatarColor: string;
  avatarImage?: string | null;
  theme: ThemePreference;
  accentColor: string;
  emailNotifications: boolean;
  chatNotifications: boolean;
  memberSince: string;
  stats: ProfileStats;
}

export interface UpdateProfile {
  fullName: string;
  bio?: string | null;
  jobTitle?: string | null;
  location?: string | null;
  avatarColor: string;
  avatarImage?: string | null;
  theme: ThemePreference;
  accentColor: string;
  emailNotifications: boolean;
  chatNotifications: boolean;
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
  avatarColor?: string;
  avatarImage?: string | null;
  bio?: string | null;
  jobTitle?: string | null;
  location?: string | null;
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
  attachmentsCount: number;
  coverAttachmentId?: string | null;
  /** 0 Not submitted, 1 Pending approval, 2 Approved, 3 Rejected */
  approvalStatus: number;
  submittedById?: string | null;
  submittedByName?: string | null;
  submittedAt?: string | null;
  reviewedById?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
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
  userAvatarColor?: string;
  userAvatarImage?: string | null;
  text: string;
  createdAt: string;
}

export interface Activity {
  id: string;
  boardId: string;
  userId: string;
  userFullName: string;
  userAvatarUrl?: string;
  userAvatarColor?: string;
  userAvatarImage?: string | null;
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
  userAvatarColor?: string;
  userAvatarImage?: string | null;
  text: string;
  createdAt: string;
}

export interface BoardProgress {
  id: string; title: string; backgroundColor: string; role: number;
  memberCount: number; totalTasks: number; completedTasks: number;
  overdueTasks: number; pendingApprovalTasks: number; completionPercent: number;
}

export interface StatusCount { label: string; count: number; }

export interface Workload {
  userId: string; fullName: string; avatarUrl?: string;
  avatarColor?: string; avatarImage?: string | null; jobTitle?: string | null;
  openTasks: number; completedTasks: number; pendingApprovalTasks: number; overdueTasks: number;
}

export interface MemberTask {
  cardId: string; title: string; boardId: string; boardTitle: string;
  listTitle: string; status: string; priority: number;
  dueDate?: string | null; isOverdue: boolean; attachmentsCount: number;
}

export interface MemberProgress {
  userId: string; fullName: string; avatarUrl?: string;
  avatarColor?: string; avatarImage?: string | null; jobTitle?: string | null;
  role?: number | null; boardsCount: number;
  assignedTasks: number; notStartedTasks: number; inProgressTasks: number;
  doneTasks: number; pendingApprovalTasks: number; rejectedTasks: number;
  overdueTasks: number; dueSoonTasks: number; completionPercent: number;
  checklistDone: number; checklistTotal: number;
  commentsCount: number; chatMessagesCount: number; attachmentsCount: number;
  lastActivityAt?: string | null; tasks: MemberTask[];
}

export interface MemberProgressReport {
  generatedAt: string; boardId?: string | null; days?: number | null;
  unassignedTasks: number; totalTasks: number; members: MemberProgress[];
}

export interface UpcomingTask {
  cardId: string; title: string; boardId: string; boardTitle: string;
  listTitle: string; priority: number; dueDate: string; isOverdue: boolean;
  assignees: string[];
}

export interface DashboardActivity {
  id: string; boardId: string; boardTitle: string; userId: string;
  userFullName: string; userAvatarUrl?: string;
  userAvatarColor?: string; userAvatarImage?: string | null;
  action: string; details: string; createdAt: string;
}

export interface Dashboard {
  generatedAt: string;
  totalBoards: number; totalTasks: number; completedTasks: number;
  openTasks: number; overdueTasks: number; dueSoonTasks: number;
  completionPercent: number; pendingApprovalTasks: number;
  boards: BoardProgress[]; byStatus: StatusCount[]; byPriority: StatusCount[];
  workload: Workload[]; upcoming: UpcomingTask[]; recentActivity: DashboardActivity[];
}
