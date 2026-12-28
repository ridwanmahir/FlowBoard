using System;
using System.Collections.Generic;

namespace FlowBoard.Api.Models
{
    public class User
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public ICollection<BoardMember> BoardMembers { get; set; } = new List<BoardMember>();
        public ICollection<CardAssignee> CardAssignees { get; set; } = new List<CardAssignee>();
        public ICollection<Comment> Comments { get; set; } = new List<Comment>();
        public ICollection<Attachment> Attachments { get; set; } = new List<Attachment>();
        public ICollection<Activity> Activities { get; set; } = new List<Activity>();
        public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
        public ICollection<BoardMessage> BoardMessages { get; set; } = new List<BoardMessage>();
    }
}
