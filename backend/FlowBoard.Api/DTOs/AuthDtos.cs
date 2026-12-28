using System.ComponentModel.DataAnnotations;

namespace FlowBoard.Api.DTOs
{
    public class RegisterDto
    {
        [Required]
        [MaxLength(100)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [MaxLength(256)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MinLength(6)]
        public string Password { get; set; } = string.Empty;
    }

    public class LoginDto
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        public string Password { get; set; } = string.Empty;
    }

    public class AuthResponseDto
    {
        public string Token { get; set; } = string.Empty;
        public UserDto User { get; set; } = null!;
    }

    public class UserDto
    {
        public Guid Id { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public string AvatarColor { get; set; } = "#4f46e5";
        public string? AvatarImage { get; set; }
        public string? Bio { get; set; }
        public string? JobTitle { get; set; }
        public string? Location { get; set; }
        // Included so the header/theme can apply immediately at login.
        public string Theme { get; set; } = "system";
        public string AccentColor { get; set; } = "#4f46e5";
    }
}
