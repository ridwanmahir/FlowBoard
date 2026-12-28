using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using FlowBoard.Api.Models;

namespace FlowBoard.Api.DTOs
{
    public class CreateBoardDto
    {
        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string BackgroundColor { get; set; } = "#0079bf";
    }

    public class UpdateBoardDto
    {
        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string BackgroundColor { get; set; } = "#0079bf";
    }

    public class BoardResponseDto
    {
        public Guid Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public Guid OwnerId { get; set; }
        public string BackgroundColor { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public List<BoardMemberDto> Members { get; set; } = new();
        public List<BoardListDto> Lists { get; set; } = new();
        public List<LabelDto> Labels { get; set; } = new();
    }

    public class BoardMemberDto
    {
        public Guid UserId { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? AvatarUrl { get; set; }
        public string AvatarColor { get; set; } = "#4f46e5";
        public string? AvatarImage { get; set; }
        public string? Bio { get; set; }
        public string? JobTitle { get; set; }
        public string? Location { get; set; }
        public BoardRole Role { get; set; }
        public DateTime JoinedAt { get; set; }
    }

    public class AddMemberDto
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;
        public BoardRole Role { get; set; } = BoardRole.Member;
    }

    public class UpdateMemberRoleDto
    {
        public BoardRole Role { get; set; }
    }

    public class BoardListDto
    {
        public Guid Id { get; set; }
        public Guid BoardId { get; set; }
        public string Title { get; set; } = string.Empty;
        public double Position { get; set; }
        public List<CardDto> Cards { get; set; } = new();
    }

    public class CreateListDto
    {
        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;
        public double Position { get; set; } = 1000;
    }

    public class UpdateListDto
    {
        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;
        public double Position { get; set; }
    }

    public class CardDto
    {
        public Guid Id { get; set; }
        public Guid ListId { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public double Position { get; set; }
        public Priority Priority { get; set; }
        public DateTime? DueDate { get; set; }
        public Guid CreatedById { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public List<UserDto> Assignees { get; set; } = new();
        public List<LabelDto> Labels { get; set; } = new();
        public int CommentsCount { get; set; }
        public int AttachmentsCount { get; set; }
        // 0 NotSubmitted, 1 PendingApproval, 2 Approved, 3 Rejected
        public ApprovalStatus ApprovalStatus { get; set; }
        public Guid? SubmittedById { get; set; }
        public string? SubmittedByName { get; set; }
        public DateTime? SubmittedAt { get; set; }
        public Guid? ReviewedById { get; set; }
        public string? ReviewedByName { get; set; }
        public DateTime? ReviewedAt { get; set; }
        public string? ReviewNote { get; set; }
        // First image attachment, shown as the card cover thumbnail.
        public Guid? CoverAttachmentId { get; set; }
        public int ChecklistCompletedCount { get; set; }
        public int ChecklistTotalCount { get; set; }
    }

    public class CreateCardDto
    {
        [Required]
        public Guid ListId { get; set; }
        [Required]
        [MaxLength(200)]
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public double Position { get; set; } = 1000;
        public Priority Priority { get; set; } = Priority.Medium;
        public DateTime? DueDate { get; set; }
    }

    public class UpdateCardDto
    {
        [Required]
        [MaxLength(200)]
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public Priority Priority { get; set; }
        public DateTime? DueDate { get; set; }
    }

    public class MoveCardDto
    {
        [Required]
        public Guid TargetListId { get; set; }
        public double NewPosition { get; set; }
    }

    public class LabelDto
    {
        public Guid Id { get; set; }
        public Guid BoardId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Color { get; set; } = string.Empty;
    }

    public class CommentDto
    {
        public Guid Id { get; set; }
        public Guid CardId { get; set; }
        public Guid UserId { get; set; }
        public string UserFullName { get; set; } = string.Empty;
        public string? UserAvatarUrl { get; set; }
        public string UserAvatarColor { get; set; } = "#4f46e5";
        public string? UserAvatarImage { get; set; }
        public string Text { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }

    public class CreateCommentDto
    {
        [Required]
        public string Text { get; set; } = string.Empty;
    }

    public class ActivityDto
    {
        public Guid Id { get; set; }
        public Guid BoardId { get; set; }
        public Guid UserId { get; set; }
        public string UserFullName { get; set; } = string.Empty;
        public string? UserAvatarUrl { get; set; }
        public string UserAvatarColor { get; set; } = "#4f46e5";
        public string? UserAvatarImage { get; set; }
        public string Action { get; set; } = string.Empty;
        public string Details { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }

    public class ReviewCardDto
    {
        public bool Approve { get; set; }
        // Required when rejecting, optional when approving.
        public string? Note { get; set; }
    }
}
