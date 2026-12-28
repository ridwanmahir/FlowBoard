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
        // Legacy external avatar (DiceBear). Kept for compatibility; the UI
        // prefers AvatarImage, then coloured initials (AvatarColor).
        public string? AvatarUrl { get; set; }
        public string? Bio { get; set; }
        public string? JobTitle { get; set; }
        public string? Location { get; set; }
        public string AvatarColor { get; set; } = UserDefaults.DefaultAvatarColor;
        // Uploaded profile photo as a data URL (validated, <= 200 KB decoded).
        public string? AvatarImage { get; set; }
        // "light" | "dark" | "system"
        public string Theme { get; set; } = "system";
        public string AccentColor { get; set; } = UserDefaults.DefaultAccentColor;
        public bool EmailNotifications { get; set; } = true;
        public bool ChatNotifications { get; set; } = true;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        public ICollection<BoardMember> BoardMembers { get; set; } = new List<BoardMember>();
        public ICollection<CardAssignee> CardAssignees { get; set; } = new List<CardAssignee>();
        public ICollection<Comment> Comments { get; set; } = new List<Comment>();
        public ICollection<Attachment> Attachments { get; set; } = new List<Attachment>();
        public ICollection<Activity> Activities { get; set; } = new List<Activity>();
        public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
        public ICollection<BoardMessage> BoardMessages { get; set; } = new List<BoardMessage>();
    }

    /// <summary>Shared profile defaults and the avatar colour palette.</summary>
    public static class UserDefaults
    {
        public const string DefaultAvatarColor = "#4f46e5";
        // FlowBoard's existing brand indigo (see frontend --fb-brand).
        public const string DefaultAccentColor = "#4f46e5";

        public static readonly string[] AvatarPalette =
        {
            "#4f46e5", "#0079bf", "#0f766e", "#15803d", "#b45309",
            "#be123c", "#7c3aed", "#c026d3", "#0369a1", "#334155"
        };

        /// <summary>Stable palette colour for a seed (email), so new users
        /// do not all start with the same initials colour.</summary>
        public static string PickAvatarColor(string seed)
        {
            // FNV-1a: tiny, stable across processes (unlike GetHashCode).
            uint hash = 2166136261;
            foreach (var c in (seed ?? string.Empty).Trim().ToLowerInvariant())
            {
                hash ^= c;
                hash *= 16777619;
            }
            return AvatarPalette[(int)(hash % (uint)AvatarPalette.Length)];
        }
    }
}
