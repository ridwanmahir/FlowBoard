using System;
using System.Linq;
using System.Security.Claims;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using FlowBoard.Api.Data;
using FlowBoard.Api.DTOs;
using FlowBoard.Api.Models;

namespace FlowBoard.Api.Controllers
{
    /// <summary>
    /// User profiles and customization: own profile (details, avatar,
    /// theme/accent, notification preferences), password change, and
    /// read-only profiles of people you share a board with.
    /// </summary>
    [Authorize]
    [ApiController]
    [Route("api/users")]
    public class UsersController : ControllerBase
    {
        private const int MaxAvatarImageBytes = 200 * 1024;
        private static readonly Regex HexColor = new("^#[0-9a-fA-F]{6}$", RegexOptions.Compiled);
        private static readonly Regex AvatarDataUrl = new(
            @"^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$",
            RegexOptions.Compiled);

        private readonly FlowBoardDbContext _context;
        private readonly PasswordHasher<User> _passwordHasher = new();

        public UsersController(FlowBoardDbContext context)
        {
            _context = context;
        }

        private Guid? CurrentUserId()
        {
            var claim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(claim, out var id) ? id : null;
        }

        [HttpGet("me")]
        public async Task<IActionResult> GetMe()
        {
            if (CurrentUserId() is not Guid userId) return Unauthorized();
            var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null) return NotFound(new { message = "Profile not found." });
            return Ok(await MapProfileAsync(user, isSelf: true));
        }

        [HttpPut("me")]
        public async Task<IActionResult> UpdateMe([FromBody] UpdateProfileDto dto)
        {
            if (CurrentUserId() is not Guid userId) return Unauthorized();

            var fullName = (dto.FullName ?? string.Empty).Trim();
            if (fullName.Length < 2 || fullName.Length > 100)
                return BadRequest(new { message = "Full name must be between 2 and 100 characters." });

            var bio = Clean(dto.Bio);
            if (bio != null && bio.Length > 280)
                return BadRequest(new { message = "Bio must be 280 characters or fewer." });

            var jobTitle = Clean(dto.JobTitle);
            if (jobTitle != null && jobTitle.Length > 80)
                return BadRequest(new { message = "Job title must be 80 characters or fewer." });

            var location = Clean(dto.Location);
            if (location != null && location.Length > 80)
                return BadRequest(new { message = "Location must be 80 characters or fewer." });

            var avatarColor = (dto.AvatarColor ?? string.Empty).Trim().ToLowerInvariant();
            if (!HexColor.IsMatch(avatarColor))
                return BadRequest(new { message = "Avatar colour must be a hex colour like #4f46e5." });

            var accentColor = (dto.AccentColor ?? string.Empty).Trim().ToLowerInvariant();
            if (!HexColor.IsMatch(accentColor))
                return BadRequest(new { message = "Accent colour must be a hex colour like #4f46e5." });

            var theme = (dto.Theme ?? string.Empty).Trim().ToLowerInvariant();
            if (theme is not ("light" or "dark" or "system"))
                return BadRequest(new { message = "Theme must be light, dark or system." });

            var avatarImage = string.IsNullOrWhiteSpace(dto.AvatarImage) ? null : dto.AvatarImage.Trim();
            if (avatarImage != null && !IsValidAvatarImage(avatarImage, out var imageError))
                return BadRequest(new { message = imageError });

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null) return NotFound(new { message = "Profile not found." });

            user.FullName = fullName;
            user.Bio = bio;
            user.JobTitle = jobTitle;
            user.Location = location;
            user.AvatarColor = avatarColor;
            user.AvatarImage = avatarImage;
            user.Theme = theme;
            user.AccentColor = accentColor;
            user.EmailNotifications = dto.EmailNotifications;
            user.ChatNotifications = dto.ChatNotifications;
            user.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            return Ok(await MapProfileAsync(user, isSelf: true));
        }

        [HttpPost("me/change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            if (CurrentUserId() is not Guid userId) return Unauthorized();

            var current = dto.CurrentPassword ?? string.Empty;
            var next = dto.NewPassword ?? string.Empty;
            if (next.Length < 8 || !next.Any(char.IsLetter) || !next.Any(char.IsDigit))
                return BadRequest(new { message = "New password must be at least 8 characters and include a letter and a number." });
            if (next == current)
                return BadRequest(new { message = "New password must be different from your current password." });

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null) return NotFound(new { message = "Profile not found." });

            var result = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, current);
            if (result == PasswordVerificationResult.Failed)
                return BadRequest(new { message = "Current password is incorrect." });

            user.PasswordHash = _passwordHasher.HashPassword(user, next);
            user.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return Ok(new { message = "Password changed successfully." });
        }

        /// <summary>
        /// Another user's profile. Only visible when you share a board;
        /// otherwise 404 (same as a nonexistent user, so ids cannot be probed).
        /// Email and preferences are never exposed for other users.
        /// </summary>
        [HttpGet("{id:guid}/profile")]
        public async Task<IActionResult> GetProfile(Guid id)
        {
            if (CurrentUserId() is not Guid userId) return Unauthorized();

            var isSelf = id == userId;
            if (!isSelf)
            {
                var sharesBoard = await _context.BoardMembers.AnyAsync(mine =>
                    mine.UserId == userId &&
                    _context.BoardMembers.Any(theirs =>
                        theirs.BoardId == mine.BoardId && theirs.UserId == id));
                if (!sharesBoard) return NotFound(new { message = "Profile not found." });
            }

            var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id);
            if (user == null) return NotFound(new { message = "Profile not found." });
            return Ok(await MapProfileAsync(user, isSelf));
        }

        private async Task<UserProfileDto> MapProfileAsync(User user, bool isSelf)
        {
            // List titles of assigned cards: assigned count and completed
            // count (Done/Complete/Finished list, as on the dashboard).
            // Completed = approved by the owner/manager, as everywhere else.
            var assignedApprovals = await _context.CardAssignees
                .AsNoTracking()
                .Where(ca => ca.UserId == user.Id)
                .Select(ca => ca.Card.ApprovalStatus)
                .ToListAsync();

            return new UserProfileDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = isSelf ? user.Email : null,
                Bio = user.Bio,
                JobTitle = user.JobTitle,
                Location = user.Location,
                AvatarUrl = user.AvatarUrl,
                AvatarColor = user.AvatarColor,
                AvatarImage = user.AvatarImage,
                // Preferences are private: defaults stand in for other users.
                Theme = isSelf ? user.Theme : "system",
                AccentColor = isSelf ? user.AccentColor : UserDefaults.DefaultAccentColor,
                EmailNotifications = isSelf && user.EmailNotifications,
                ChatNotifications = isSelf && user.ChatNotifications,
                MemberSince = user.CreatedAt,
                Stats = new ProfileStatsDto
                {
                    BoardsCount = await _context.BoardMembers.CountAsync(bm => bm.UserId == user.Id),
                    AssignedTasks = assignedApprovals.Count,
                    CompletedTasks = assignedApprovals.Count(s => s == ApprovalStatus.Approved),
                    CommentsCount = await _context.Comments.CountAsync(c => c.UserId == user.Id),
                    ChatMessagesCount = await _context.BoardMessages.CountAsync(m => m.UserId == user.Id),
                    AttachmentsCount = await _context.Attachments.CountAsync(a => a.UploadedById == user.Id)
                }
            };
        }

        // Same definition as BoardService.IsDoneList (dashboard).
        private static bool IsDoneList(string title)
        {
            var t = title.Trim().ToLowerInvariant();
            return t.Contains("done") || t.Contains("complete") || t.Contains("finished");
        }

        private static string? Clean(string? value)
        {
            var trimmed = value?.Trim();
            return string.IsNullOrEmpty(trimmed) ? null : trimmed;
        }

        /// <summary>
        /// Avatar photo must be a PNG/JPEG/WebP data URL, at most 200 KB
        /// decoded, with magic bytes matching the declared type.
        /// </summary>
        private static bool IsValidAvatarImage(string dataUrl, out string error)
        {
            error = "Avatar image must be a PNG, JPEG or WebP image of 200 KB or smaller.";
            // Reject oversized payloads before decoding anything.
            if (dataUrl.Length > (MaxAvatarImageBytes * 4 / 3) + 64) return false;

            var match = AvatarDataUrl.Match(dataUrl);
            if (!match.Success) return false;

            byte[] bytes;
            try
            {
                bytes = Convert.FromBase64String(match.Groups[2].Value);
            }
            catch (FormatException)
            {
                return false;
            }
            if (bytes.Length == 0 || bytes.Length > MaxAvatarImageBytes) return false;

            return match.Groups[1].Value switch
            {
                "png" => bytes.Length >= 4 &&
                         bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
                "jpeg" => bytes.Length >= 3 &&
                          bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
                "webp" => bytes.Length >= 12 &&
                          bytes[0] == (byte)'R' && bytes[1] == (byte)'I' &&
                          bytes[2] == (byte)'F' && bytes[3] == (byte)'F' &&
                          bytes[8] == (byte)'W' && bytes[9] == (byte)'E' &&
                          bytes[10] == (byte)'B' && bytes[11] == (byte)'P',
                _ => false
            };
        }
    }
}
