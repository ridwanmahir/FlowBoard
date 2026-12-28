using System;
using System.Collections.Generic;

namespace FlowBoard.Api.Models
{
    public class Board
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public Guid OwnerId { get; set; }
        public string BackgroundColor { get; set; } = "#0079bf";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public User Owner { get; set; } = null!;
        public ICollection<BoardMember> Members { get; set; } = new List<BoardMember>();
        public ICollection<BoardList> Lists { get; set; } = new List<BoardList>();
        public ICollection<Label> Labels { get; set; } = new List<Label>();
        public ICollection<Activity> Activities { get; set; } = new List<Activity>();
        public ICollection<BoardMessage> Messages { get; set; } = new List<BoardMessage>();
    }

    public enum BoardRole
    {
        Owner,
        Admin,
        Member,
        Viewer
    }

    public class BoardMember
    {
        public Guid BoardId { get; set; }
        public Guid UserId { get; set; }
        public BoardRole Role { get; set; } = BoardRole.Member;
        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;

        public Board Board { get; set; } = null!;
        public User User { get; set; } = null!;
    }
}
