using System;

namespace FlowBoard.Api.Models
{
    public class Label
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid BoardId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Color { get; set; } = "#61bd4f";

        public Board Board { get; set; } = null!;
        public ICollection<CardLabel> CardLabels { get; set; } = new List<CardLabel>();
    }

    public class CardLabel
    {
        public Guid CardId { get; set; }
        public Guid LabelId { get; set; }

        public Card Card { get; set; } = null!;
        public Label Label { get; set; } = null!;
    }

    public class ChecklistItem
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid CardId { get; set; }
        public string Text { get; set; } = string.Empty;
        public bool IsDone { get; set; }
        public double Position { get; set; }

        public Card Card { get; set; } = null!;
    }

    public class Comment
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid CardId { get; set; }
        public Guid UserId { get; set; }
        public string Text { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public Card Card { get; set; } = null!;
        public User User { get; set; } = null!;
    }

    /// <summary>
    /// A file attached to a task/card as proof of progress (screenshot,
    /// document, data). Bytes live in Postgres (bytea): the Render free
    /// disk is ephemeral, so files on disk would vanish on redeploy.
    /// FileUrl is legacy (pre-attachment entity) and unused.
    /// </summary>
    public class Attachment
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid CardId { get; set; }
        public string FileName { get; set; } = string.Empty;
        public string FileUrl { get; set; } = string.Empty;
        public string ContentType { get; set; } = "application/octet-stream";
        public long SizeBytes { get; set; }
        public byte[]? Data { get; set; }
        public string? Caption { get; set; }
        public Guid UploadedById { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public Card Card { get; set; } = null!;
        public User UploadedBy { get; set; } = null!;
    }

    public class Activity
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid BoardId { get; set; }
        public Guid UserId { get; set; }
        public string Action { get; set; } = string.Empty;
        public string Details { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public Board Board { get; set; } = null!;
        public User User { get; set; } = null!;
    }

    public class BoardMessage
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid BoardId { get; set; }
        public Guid UserId { get; set; }
        public string Text { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public Board Board { get; set; } = null!;
        public User User { get; set; } = null!;
    }

    public class Notification
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid UserId { get; set; }
        public string Message { get; set; } = string.Empty;
        public bool IsRead { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public User User { get; set; } = null!;
    }
}
