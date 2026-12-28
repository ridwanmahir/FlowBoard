using System;
using System.Collections.Generic;

namespace FlowBoard.Api.Models
{
    public class BoardList
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid BoardId { get; set; }
        public string Title { get; set; } = string.Empty;
        public double Position { get; set; }

        public Board Board { get; set; } = null!;
        public ICollection<Card> Cards { get; set; } = new List<Card>();
    }

    public enum Priority
    {
        Low,
        Medium,
        High,
        Urgent
    }

    /// <summary>
    /// Manager approval workflow. Work only counts as done once the board
    /// Owner/Admin approves it: NotSubmitted -> PendingApproval ->
    /// Approved | Rejected (member fixes and resubmits).
    /// </summary>
    public enum ApprovalStatus
    {
        NotSubmitted,
        PendingApproval,
        Approved,
        Rejected
    }

    public class Card
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ListId { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public double Position { get; set; }
        public Priority Priority { get; set; } = Priority.Medium;
        public DateTime? DueDate { get; set; }
        public ApprovalStatus ApprovalStatus { get; set; } = ApprovalStatus.NotSubmitted;
        public Guid? SubmittedById { get; set; }
        public DateTime? SubmittedAt { get; set; }
        public Guid? ReviewedById { get; set; }
        public DateTime? ReviewedAt { get; set; }
        public string? ReviewNote { get; set; }
        public Guid CreatedById { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        public BoardList List { get; set; } = null!;
        public User CreatedBy { get; set; } = null!;
        public ICollection<CardAssignee> Assignees { get; set; } = new List<CardAssignee>();
        public ICollection<CardLabel> CardLabels { get; set; } = new List<CardLabel>();
        public ICollection<ChecklistItem> ChecklistItems { get; set; } = new List<ChecklistItem>();
        public ICollection<Comment> Comments { get; set; } = new List<Comment>();
        public ICollection<Attachment> Attachments { get; set; } = new List<Attachment>();
    }

    public class CardAssignee
    {
        public Guid CardId { get; set; }
        public Guid UserId { get; set; }

        public Card Card { get; set; } = null!;
        public User User { get; set; } = null!;
    }
}
