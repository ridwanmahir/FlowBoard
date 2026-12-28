using System;

namespace FlowBoard.Api.DTOs
{
    /// <summary>Attachment metadata (never the bytes). Download via
    /// GET /api/attachments/{id}/download, which re-checks membership.</summary>
    public class CardAttachmentDto
    {
        public Guid Id { get; set; }
        public Guid CardId { get; set; }
        public Guid BoardId { get; set; }
        public string FileName { get; set; } = string.Empty;
        public string ContentType { get; set; } = string.Empty;
        public long SizeBytes { get; set; }
        public string? Caption { get; set; }
        public bool IsImage { get; set; }
        public Guid UploadedById { get; set; }
        public string UploadedByName { get; set; } = string.Empty;
        public string UploadedByAvatarColor { get; set; } = "#4f46e5";
        public string? UploadedByAvatarImage { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>Result of an attachment operation: either the DTO, or an
    /// HTTP status + user-facing message explaining the refusal.</summary>
    public class AttachmentResult
    {
        public CardAttachmentDto? Attachment { get; set; }
        public int StatusCode { get; set; } = 200;
        public string? Error { get; set; }
        public Guid? BoardId { get; set; }
        public bool Ok => Attachment != null;
    }

    public class AttachmentDownload
    {
        public byte[] Data { get; set; } = Array.Empty<byte>();
        public string ContentType { get; set; } = "application/octet-stream";
        public string FileName { get; set; } = "file";
        public bool IsImage { get; set; }
    }
}
