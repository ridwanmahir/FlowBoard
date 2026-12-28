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
}
