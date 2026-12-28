using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using FlowBoard.Api.Models;

namespace FlowBoard.Api.DTOs
{
    public class CreateBoardMessageDto
    {
        [Required]
        [MaxLength(1000)]
        public string Text { get; set; } = string.Empty;
    }

    public class BoardMessageDto
    {
        public Guid Id { get; set; }
        public Guid BoardId { get; set; }
        public Guid UserId { get; set; }
        public string UserFullName { get; set; } = string.Empty;
        public string? UserAvatarUrl { get; set; }
        public string UserAvatarColor { get; set; } = "#4f46e5";
        public string? UserAvatarImage { get; set; }
        public string Text { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }

    public class DashboardDto
    {
        public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;
        public int TotalBoards { get; set; }
        public int TotalTasks { get; set; }
        public int CompletedTasks { get; set; }
        public int OpenTasks { get; set; }
        public int OverdueTasks { get; set; }
        public int DueSoonTasks { get; set; }
        public int CompletionPercent { get; set; }
        // Submitted work waiting for owner/manager approval (not done yet).
        public int PendingApprovalTasks { get; set; }
        public List<BoardProgressDto> Boards { get; set; } = new();
        public List<StatusCountDto> ByStatus { get; set; } = new();
        public List<StatusCountDto> ByPriority { get; set; } = new();
        public List<WorkloadDto> Workload { get; set; } = new();
        public List<UpcomingTaskDto> Upcoming { get; set; } = new();
        public List<DashboardActivityDto> RecentActivity { get; set; } = new();
    }

    public class BoardProgressDto
    {
        public Guid Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string BackgroundColor { get; set; } = string.Empty;
        public BoardRole Role { get; set; }
        public int MemberCount { get; set; }
        public int TotalTasks { get; set; }
        public int CompletedTasks { get; set; }
        public int OverdueTasks { get; set; }
        public int PendingApprovalTasks { get; set; }
        public int CompletionPercent { get; set; }
    }

    public class StatusCountDto
    {
        public string Label { get; set; } = string.Empty;
        public int Count { get; set; }
    }

    public class WorkloadDto
    {
        public Guid UserId { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public string AvatarColor { get; set; } = "#4f46e5";
        public string? AvatarImage { get; set; }
        public string? JobTitle { get; set; }
        public int OpenTasks { get; set; }
        public int CompletedTasks { get; set; }
        public int PendingApprovalTasks { get; set; }
        public int OverdueTasks { get; set; }
    }

    public class UpcomingTaskDto
    {
        public Guid CardId { get; set; }
        public string Title { get; set; } = string.Empty;
        public Guid BoardId { get; set; }
        public string BoardTitle { get; set; } = string.Empty;
        public string ListTitle { get; set; } = string.Empty;
        public Priority Priority { get; set; }
        public DateTime DueDate { get; set; }
        public bool IsOverdue { get; set; }
        public List<string> Assignees { get; set; } = new();
    }

    public class DashboardActivityDto
    {
        public Guid Id { get; set; }
        public Guid BoardId { get; set; }
        public string BoardTitle { get; set; } = string.Empty;
        public Guid UserId { get; set; }
        public string UserFullName { get; set; } = string.Empty;
        public string? UserAvatarUrl { get; set; }
        public string UserAvatarColor { get; set; } = "#4f46e5";
        public string? UserAvatarImage { get; set; }
        public string Action { get; set; } = string.Empty;
        public string Details { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>
    /// Per-member progress across the boards the caller belongs to.
    /// Assigned/done/in-progress/overdue are the CURRENT state of cards
    /// assigned to the member; comments/chat/attachments count only the
    /// selected period (Days null = all time). Unassigned tasks are
    /// reported separately and never count toward any member.
    /// </summary>
    public class MemberProgressReportDto
    {
        public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;
        public Guid? BoardId { get; set; }
        public int? Days { get; set; }
        public int UnassignedTasks { get; set; }
        public int TotalTasks { get; set; }
        public List<MemberProgressDto> Members { get; set; } = new();
    }

    public class MemberProgressDto
    {
        public Guid UserId { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public string AvatarColor { get; set; } = "#4f46e5";
        public string? AvatarImage { get; set; }
        public string? JobTitle { get; set; }
        // Role on the filtered board; null when viewing all boards.
        public BoardRole? Role { get; set; }
        public int BoardsCount { get; set; }
        public int AssignedTasks { get; set; }
        public int NotStartedTasks { get; set; }
        public int InProgressTasks { get; set; }
        public int DoneTasks { get; set; }
        // Submitted, waiting for owner/manager approval (not done yet).
        public int PendingApprovalTasks { get; set; }
        public int RejectedTasks { get; set; }
        public int OverdueTasks { get; set; }
        public int DueSoonTasks { get; set; }
        // Done / assigned. 0 when nothing is assigned.
        public int CompletionPercent { get; set; }
        public int ChecklistDone { get; set; }
        public int ChecklistTotal { get; set; }
        // Period-scoped contribution counts.
        public int CommentsCount { get; set; }
        public int ChatMessagesCount { get; set; }
        // Files/screenshots uploaded as proof of progress.
        public int AttachmentsCount { get; set; }
        public DateTime? LastActivityAt { get; set; }
        public List<MemberTaskDto> Tasks { get; set; } = new();
    }

    public class MemberTaskDto
    {
        public Guid CardId { get; set; }
        public string Title { get; set; } = string.Empty;
        public Guid BoardId { get; set; }
        public string BoardTitle { get; set; } = string.Empty;
        public string ListTitle { get; set; } = string.Empty;
        // "done" (approved) | "pending-approval" | "rejected" | "in-progress" | "not-started"
        public string Status { get; set; } = "not-started";
        public Priority Priority { get; set; }
        public DateTime? DueDate { get; set; }
        public bool IsOverdue { get; set; }
        public int AttachmentsCount { get; set; }
    }
}
