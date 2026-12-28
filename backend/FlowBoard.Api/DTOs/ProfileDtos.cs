using System;

namespace FlowBoard.Api.DTOs
{
    public class ProfileStatsDto
    {
        public int BoardsCount { get; set; }
        public int AssignedTasks { get; set; }
        // Assigned cards sitting in a Done/Complete/Finished list
        // (same definition as the dashboard).
        public int CompletedTasks { get; set; }
        public int CommentsCount { get; set; }
        public int ChatMessagesCount { get; set; }
        // Files/screenshots uploaded to tasks as proof of progress.
        public int AttachmentsCount { get; set; }
    }

    public class UserProfileDto
    {
        public Guid Id { get; set; }
        public string FullName { get; set; } = string.Empty;
        // Null when viewing another user's profile.
        public string? Email { get; set; }
        public string? Bio { get; set; }
        public string? JobTitle { get; set; }
        public string? Location { get; set; }
        public string? AvatarUrl { get; set; }
        public string AvatarColor { get; set; } = "#4f46e5";
        public string? AvatarImage { get; set; }
        public string Theme { get; set; } = "system";
        public string AccentColor { get; set; } = "#4f46e5";
        public bool EmailNotifications { get; set; } = true;
        public bool ChatNotifications { get; set; } = true;
        public DateTime MemberSince { get; set; }
        public ProfileStatsDto Stats { get; set; } = new();
    }

    /// <summary>Full profile update (details + avatar + preferences in one save).
    /// Validated in UsersController so every failure returns a { message }.</summary>
    public class UpdateProfileDto
    {
        public string FullName { get; set; } = string.Empty;

        public string? Bio { get; set; }

        public string? JobTitle { get; set; }

        public string? Location { get; set; }

        public string AvatarColor { get; set; } = "#4f46e5";

        // Null clears the uploaded photo; otherwise a validated data URL.
        public string? AvatarImage { get; set; }

        public string Theme { get; set; } = "system";

        public string AccentColor { get; set; } = "#4f46e5";

        public bool EmailNotifications { get; set; } = true;
        public bool ChatNotifications { get; set; } = true;
    }

    public class ChangePasswordDto
    {
        public string CurrentPassword { get; set; } = string.Empty;

        public string NewPassword { get; set; } = string.Empty;
    }
}
