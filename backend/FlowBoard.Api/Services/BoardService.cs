using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using FlowBoard.Api.Data;
using FlowBoard.Api.DTOs;
using FlowBoard.Api.Models;

namespace FlowBoard.Api.Services
{
    public interface IBoardService
    {
        Task<List<BoardResponseDto>> GetUserBoardsAsync(Guid userId);
        Task<BoardResponseDto?> GetBoardByIdAsync(Guid boardId, Guid userId);
        Task<BoardResponseDto> CreateBoardAsync(CreateBoardDto dto, Guid userId);
        Task<bool> UpdateBoardAsync(Guid boardId, UpdateBoardDto dto, Guid userId);
        Task<bool> DeleteBoardAsync(Guid boardId, Guid userId);
        Task<bool> AddMemberAsync(Guid boardId, AddMemberDto dto, Guid userId);
        Task<bool> RemoveMemberAsync(Guid boardId, Guid targetUserId, Guid userId);
        Task<BoardRole?> GetUserRoleAsync(Guid boardId, Guid userId);

        Task<BoardListDto?> CreateListAsync(Guid boardId, CreateListDto dto, Guid userId);
        Task<bool> UpdateListAsync(Guid listId, UpdateListDto dto, Guid userId);
        Task<bool> DeleteListAsync(Guid listId, Guid userId);

        Task<CardDto?> CreateCardAsync(CreateCardDto dto, Guid userId);
        Task<CardDto?> GetCardByIdAsync(Guid cardId, Guid userId);
        Task<bool> UpdateCardAsync(Guid cardId, UpdateCardDto dto, Guid userId);
        Task<bool> DeleteCardAsync(Guid cardId, Guid userId);
        Task<bool> MoveCardAsync(Guid cardId, MoveCardDto dto, Guid userId);

        Task<bool> AddAssigneeAsync(Guid cardId, Guid assigneeUserId, Guid userId);
        Task<bool> RemoveAssigneeAsync(Guid cardId, Guid assigneeUserId, Guid userId);

        Task<List<CommentDto>> GetCommentsAsync(Guid cardId, Guid userId);
        Task<CommentDto?> AddCommentAsync(Guid cardId, CreateCommentDto dto, Guid userId);

        Task<List<ActivityDto>> GetActivitiesAsync(Guid boardId, Guid userId);

        Task<DashboardDto> GetDashboardAsync(Guid userId);
        Task<List<BoardMessageDto>?> GetBoardMessagesAsync(Guid boardId, Guid userId);
        Task<BoardMessageDto?> AddBoardMessageAsync(Guid boardId, CreateBoardMessageDto dto, Guid userId);
        Task<List<Guid>> GetBoardMemberIdsAsync(Guid boardId);
        Task<Guid?> GetCardBoardIdAsync(Guid cardId);

        // Task attachments (proof of progress, bytes in Postgres)
        Task<List<CardAttachmentDto>?> GetAttachmentsAsync(Guid cardId, Guid userId);
        Task<AttachmentResult> AddAttachmentAsync(Guid cardId, Guid userId, string fileName, string contentType, byte[] data, string? caption);
        Task<AttachmentResult> DeleteAttachmentAsync(Guid attachmentId, Guid userId);
        Task<AttachmentDownload?> DownloadAttachmentAsync(Guid attachmentId, Guid userId);

        // Manager approval workflow
        Task<(CardDto? Card, int Status, string? Error, Guid? BoardId)> SubmitCardForApprovalAsync(Guid cardId, Guid userId);
        Task<(CardDto? Card, int Status, string? Error, Guid? BoardId)> ReviewCardAsync(Guid cardId, Guid userId, bool approve, string? note);

        Task<MemberProgressReportDto> GetMemberProgressAsync(Guid userId, Guid? boardId, int? days);
    }

    public class BoardService : IBoardService
    {
        private readonly FlowBoardDbContext _context;

        public BoardService(FlowBoardDbContext context)
        {
            _context = context;
        }

        public async Task<BoardRole?> GetUserRoleAsync(Guid boardId, Guid userId)
        {
            var member = await _context.BoardMembers
                .FirstOrDefaultAsync(bm => bm.BoardId == boardId && bm.UserId == userId);
            return member?.Role;
        }

        public async Task<List<BoardResponseDto>> GetUserBoardsAsync(Guid userId)
        {
            var boards = await _context.Boards
                .Include(b => b.Members)
                .ThenInclude(m => m.User)
                .Where(b => b.OwnerId == userId || b.Members.Any(m => m.UserId == userId))
                .OrderByDescending(b => b.CreatedAt)
                .ToListAsync();

            return boards.Select(b => MapToBoardResponse(b)).ToList();
        }

        public async Task<BoardResponseDto?> GetBoardByIdAsync(Guid boardId, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null) return null;

            var board = await _context.Boards
                .Include(b => b.Members)
                .ThenInclude(m => m.User)
                .Include(b => b.Labels)
                .Include(b => b.Lists)
                .ThenInclude(l => l.Cards.OrderBy(c => c.Position))
                .ThenInclude(c => c.Assignees)
                .ThenInclude(ca => ca.User)
                .Include(b => b.Lists)
                .ThenInclude(l => l.Cards)
                .ThenInclude(c => c.CardLabels)
                .Include(b => b.Lists)
                .ThenInclude(l => l.Cards)
                .ThenInclude(c => c.ChecklistItems)
                .Include(b => b.Lists)
                .ThenInclude(l => l.Cards)
                .ThenInclude(c => c.Comments)
                .FirstOrDefaultAsync(b => b.Id == boardId);

            if (board == null) return null;

            var cardIds = board.Lists.SelectMany(l => l.Cards).Select(c => c.Id).ToList();
            var attachmentMeta = await GetAttachmentMetaAsync(cardIds);
            return MapToBoardResponse(board, attachmentMeta);
        }

        public async Task<BoardResponseDto> CreateBoardAsync(CreateBoardDto dto, Guid userId)
        {
            var board = new Board
            {
                Title = dto.Title,
                Description = dto.Description,
                OwnerId = userId,
                BackgroundColor = dto.BackgroundColor
            };

            _context.Boards.Add(board);
            await _context.SaveChangesAsync();

            var member = new BoardMember
            {
                BoardId = board.Id,
                UserId = userId,
                Role = BoardRole.Owner
            };
            _context.BoardMembers.Add(member);

            // Default lists
            var lists = new[]
            {
                new BoardList { BoardId = board.Id, Title = "To Do", Position = 1000 },
                new BoardList { BoardId = board.Id, Title = "In Progress", Position = 2000 },
                new BoardList { BoardId = board.Id, Title = "Done", Position = 3000 }
            };
            _context.BoardLists.AddRange(lists);

            LogActivity(board.Id, userId, "Created Board", $"Created board '{board.Title}'");

            await _context.SaveChangesAsync();

            return (await GetBoardByIdAsync(board.Id, userId))!;
        }

        public async Task<bool> UpdateBoardAsync(Guid boardId, UpdateBoardDto dto, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role != BoardRole.Owner && role != BoardRole.Admin) return false;

            var board = await _context.Boards.FindAsync(boardId);
            if (board == null) return false;

            board.Title = dto.Title;
            board.Description = dto.Description;
            board.BackgroundColor = dto.BackgroundColor;

            LogActivity(boardId, userId, "Updated Board", $"Updated board details");
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DeleteBoardAsync(Guid boardId, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role != BoardRole.Owner) return false;

            var board = await _context.Boards.FindAsync(boardId);
            if (board == null) return false;

            _context.Boards.Remove(board);
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> AddMemberAsync(Guid boardId, AddMemberDto dto, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role != BoardRole.Owner && role != BoardRole.Admin) return false;

            var userToInvite = await _context.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);
            if (userToInvite == null) return false;

            if (await _context.BoardMembers.AnyAsync(bm => bm.BoardId == boardId && bm.UserId == userToInvite.Id))
            {
                return true; // Already member
            }

            var member = new BoardMember
            {
                BoardId = boardId,
                UserId = userToInvite.Id,
                Role = dto.Role
            };

            _context.BoardMembers.Add(member);
            LogActivity(boardId, userId, "Added Member", $"Added {userToInvite.FullName} as {dto.Role}");
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> RemoveMemberAsync(Guid boardId, Guid targetUserId, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role != BoardRole.Owner && role != BoardRole.Admin) return false;

            var targetMember = await _context.BoardMembers.FirstOrDefaultAsync(bm => bm.BoardId == boardId && bm.UserId == targetUserId);
            if (targetMember == null || targetMember.Role == BoardRole.Owner) return false;

            _context.BoardMembers.Remove(targetMember);
            LogActivity(boardId, userId, "Removed Member", $"Removed member");
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<BoardListDto?> CreateListAsync(Guid boardId, CreateListDto dto, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null || role == BoardRole.Viewer) return null;

            var list = new BoardList
            {
                BoardId = boardId,
                Title = dto.Title,
                Position = dto.Position
            };

            _context.BoardLists.Add(list);
            LogActivity(boardId, userId, "Created List", $"Created list '{list.Title}'");
            await _context.SaveChangesAsync();

            return new BoardListDto
            {
                Id = list.Id,
                BoardId = list.BoardId,
                Title = list.Title,
                Position = list.Position,
                Cards = new()
            };
        }

        public async Task<bool> UpdateListAsync(Guid listId, UpdateListDto dto, Guid userId)
        {
            var list = await _context.BoardLists.Include(l => l.Board).FirstOrDefaultAsync(l => l.Id == listId);
            if (list == null) return false;

            var role = await GetUserRoleAsync(list.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return false;

            list.Title = dto.Title;
            list.Position = dto.Position;

            LogActivity(list.BoardId, userId, "Updated List", $"Updated list '{list.Title}'");
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DeleteListAsync(Guid listId, Guid userId)
        {
            var list = await _context.BoardLists.Include(l => l.Board).FirstOrDefaultAsync(l => l.Id == listId);
            if (list == null) return false;

            var role = await GetUserRoleAsync(list.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return false;

            _context.BoardLists.Remove(list);
            LogActivity(list.BoardId, userId, "Deleted List", $"Deleted list '{list.Title}'");
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<CardDto?> CreateCardAsync(CreateCardDto dto, Guid userId)
        {
            var list = await _context.BoardLists.Include(l => l.Board).FirstOrDefaultAsync(l => l.Id == dto.ListId);
            if (list == null) return null;

            var role = await GetUserRoleAsync(list.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return null;

            var card = new Card
            {
                ListId = dto.ListId,
                Title = dto.Title,
                Description = dto.Description,
                Position = dto.Position,
                Priority = dto.Priority,
                DueDate = dto.DueDate,
                CreatedById = userId
            };

            _context.Cards.Add(card);
            LogActivity(list.BoardId, userId, "Created Card", $"Created card '{card.Title}' in list '{list.Title}'");
            await _context.SaveChangesAsync();

            return await GetCardByIdAsync(card.Id, userId);
        }

        public async Task<CardDto?> GetCardByIdAsync(Guid cardId, Guid userId)
        {
            var card = await _context.Cards
                .Include(c => c.List)
                .Include(c => c.Assignees)
                .ThenInclude(ca => ca.User)
                .Include(c => c.CardLabels)
                .ThenInclude(cl => cl.Label)
                .Include(c => c.ChecklistItems)
                .Include(c => c.Comments)
                .FirstOrDefaultAsync(c => c.Id == cardId);

            if (card == null) return null;

            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null) return null;

            var meta = await GetAttachmentMetaAsync(new List<Guid> { card.Id });
            return MapToCardDto(card, meta);
        }

        public async Task<bool> UpdateCardAsync(Guid cardId, UpdateCardDto dto, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return false;

            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return false;

            card.Title = dto.Title;
            card.Description = dto.Description;
            card.Priority = dto.Priority;
            card.DueDate = dto.DueDate;
            card.UpdatedAt = DateTime.UtcNow;

            LogActivity(card.List.BoardId, userId, "Updated Card", $"Updated card '{card.Title}'");
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DeleteCardAsync(Guid cardId, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return false;

            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return false;

            _context.Cards.Remove(card);
            LogActivity(card.List.BoardId, userId, "Deleted Card", $"Deleted card '{card.Title}'");
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> MoveCardAsync(Guid cardId, MoveCardDto dto, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return false;

            var targetList = await _context.BoardLists.FirstOrDefaultAsync(l => l.Id == dto.TargetListId);
            if (targetList == null || targetList.BoardId != card.List.BoardId) return false;

            var role = await GetUserRoleAsync(targetList.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return false;

            var oldListName = card.List.Title;
            card.ListId = dto.TargetListId;
            card.Position = dto.NewPosition;
            card.UpdatedAt = DateTime.UtcNow;

            LogActivity(targetList.BoardId, userId, "Moved Card", $"Moved card '{card.Title}' to '{targetList.Title}'");

            // Approval workflow: moving into a Done-like list submits the
            // work. Members wait for owner/manager approval; an Owner/Admin
            // moving it approves it themselves (labelled in activity).
            // Moving an approved/pending card OUT of Done reopens it.
            if (IsDoneList(targetList.Title) && card.ApprovalStatus != ApprovalStatus.Approved)
            {
                if (role == BoardRole.Owner || role == BoardRole.Admin)
                {
                    card.ApprovalStatus = ApprovalStatus.Approved;
                    card.SubmittedById ??= userId;
                    card.SubmittedAt ??= DateTime.UtcNow;
                    card.ReviewedById = userId;
                    card.ReviewedAt = DateTime.UtcNow;
                    card.ReviewNote = "Approved by manager moving the card to Done.";
                    LogActivity(targetList.BoardId, userId, "Approved", $"Approved '{card.Title}' (manager moved it to '{targetList.Title}')");
                }
                else if (card.ApprovalStatus != ApprovalStatus.PendingApproval)
                {
                    card.ApprovalStatus = ApprovalStatus.PendingApproval;
                    card.SubmittedById = userId;
                    card.SubmittedAt = DateTime.UtcNow;
                    card.ReviewedById = null;
                    card.ReviewedAt = null;
                    card.ReviewNote = null;
                    LogActivity(targetList.BoardId, userId, "Submitted for approval", $"Submitted '{card.Title}' for owner/manager approval");
                }
            }
            else if (!IsDoneList(targetList.Title) &&
                     card.ApprovalStatus is ApprovalStatus.Approved or ApprovalStatus.PendingApproval)
            {
                card.ApprovalStatus = ApprovalStatus.NotSubmitted;
                card.SubmittedById = null;
                card.SubmittedAt = null;
                card.ReviewedById = null;
                card.ReviewedAt = null;
                card.ReviewNote = null;
                LogActivity(targetList.BoardId, userId, "Reopened", $"Reopened '{card.Title}' — approval reset, it must be submitted and approved again");
            }
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> AddAssigneeAsync(Guid cardId, Guid assigneeUserId, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return false;

            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return false;

            if (await _context.CardAssignees.AnyAsync(ca => ca.CardId == cardId && ca.UserId == assigneeUserId))
            {
                return true;
            }

            _context.CardAssignees.Add(new CardAssignee { CardId = cardId, UserId = assigneeUserId });
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> RemoveAssigneeAsync(Guid cardId, Guid assigneeUserId, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return false;

            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return false;

            var assignee = await _context.CardAssignees.FirstOrDefaultAsync(ca => ca.CardId == cardId && ca.UserId == assigneeUserId);
            if (assignee != null)
            {
                _context.CardAssignees.Remove(assignee);
                await _context.SaveChangesAsync();
            }
            return true;
        }

        public async Task<List<CommentDto>> GetCommentsAsync(Guid cardId, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return new();

            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null) return new();

            return await _context.Comments
                .Include(cm => cm.User)
                .Where(cm => cm.CardId == cardId)
                .OrderBy(cm => cm.CreatedAt)
                .Select(cm => new CommentDto
                {
                    Id = cm.Id,
                    CardId = cm.CardId,
                    UserId = cm.UserId,
                    UserFullName = cm.User.FullName,
                    UserAvatarUrl = cm.User.AvatarUrl,
                    UserAvatarColor = cm.User.AvatarColor,
                    UserAvatarImage = cm.User.AvatarImage,
                    Text = cm.Text,
                    CreatedAt = cm.CreatedAt
                })
                .ToListAsync();
        }

        public async Task<CommentDto?> AddCommentAsync(Guid cardId, CreateCommentDto dto, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return null;

            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null || role == BoardRole.Viewer) return null;

            var comment = new Comment
            {
                CardId = cardId,
                UserId = userId,
                Text = dto.Text
            };

            _context.Comments.Add(comment);
            LogActivity(card.List.BoardId, userId, "Commented", $"Commented on card '{card.Title}'");
            await _context.SaveChangesAsync();

            var user = await _context.Users.FindAsync(userId);
            return new CommentDto
            {
                Id = comment.Id,
                CardId = comment.CardId,
                UserId = comment.UserId,
                UserFullName = user?.FullName ?? "",
                UserAvatarUrl = user?.AvatarUrl,
                UserAvatarColor = user?.AvatarColor ?? "#4f46e5",
                UserAvatarImage = user?.AvatarImage,
                Text = comment.Text,
                CreatedAt = comment.CreatedAt
            };
        }

        public async Task<List<ActivityDto>> GetActivitiesAsync(Guid boardId, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null) return new();

            return await _context.Activities
                .Include(a => a.User)
                .Where(a => a.BoardId == boardId)
                .OrderByDescending(a => a.CreatedAt)
                .Take(50)
                .Select(a => new ActivityDto
                {
                    Id = a.Id,
                    BoardId = a.BoardId,
                    UserId = a.UserId,
                    UserFullName = a.User.FullName,
                    UserAvatarUrl = a.User.AvatarUrl,
                    UserAvatarColor = a.User.AvatarColor,
                    UserAvatarImage = a.User.AvatarImage,
                    Action = a.Action,
                    Details = a.Details,
                    CreatedAt = a.CreatedAt
                })
                .ToListAsync();
        }


        public async Task<List<Guid>> GetBoardMemberIdsAsync(Guid boardId)
        {
            return await _context.BoardMembers
                .Where(bm => bm.BoardId == boardId)
                .Select(bm => bm.UserId)
                .ToListAsync();
        }

        public async Task<Guid?> GetCardBoardIdAsync(Guid cardId)
        {
            var card = await _context.Cards.Include(c => c.List)
                .FirstOrDefaultAsync(c => c.Id == cardId);
            return card?.List.BoardId;
        }

        public async Task<List<BoardMessageDto>?> GetBoardMessagesAsync(Guid boardId, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null) return null;

            return await _context.BoardMessages
                .Include(m => m.User)
                .Where(m => m.BoardId == boardId)
                .OrderBy(m => m.CreatedAt)
                .Take(200)
                .Select(m => new BoardMessageDto
                {
                    Id = m.Id,
                    BoardId = m.BoardId,
                    UserId = m.UserId,
                    UserFullName = m.User.FullName,
                    UserAvatarUrl = m.User.AvatarUrl,
                    UserAvatarColor = m.User.AvatarColor,
                    UserAvatarImage = m.User.AvatarImage,
                    Text = m.Text,
                    CreatedAt = m.CreatedAt
                })
                .ToListAsync();
        }

        public async Task<BoardMessageDto?> AddBoardMessageAsync(Guid boardId, CreateBoardMessageDto dto, Guid userId)
        {
            var role = await GetUserRoleAsync(boardId, userId);
            // Viewers are read-only everywhere in FlowBoard, including chat.
            if (role == null || role == BoardRole.Viewer) return null;

            var text = dto.Text.Trim();
            if (text.Length == 0 || text.Length > 1000) return null;

            var message = new BoardMessage
            {
                BoardId = boardId,
                UserId = userId,
                Text = text
            };
            _context.BoardMessages.Add(message);
            await _context.SaveChangesAsync();

            var user = await _context.Users.FindAsync(userId);
            return new BoardMessageDto
            {
                Id = message.Id,
                BoardId = message.BoardId,
                UserId = message.UserId,
                UserFullName = user?.FullName ?? string.Empty,
                UserAvatarUrl = user?.AvatarUrl,
                UserAvatarColor = user?.AvatarColor ?? "#4f46e5",
                UserAvatarImage = user?.AvatarImage,
                Text = message.Text,
                CreatedAt = message.CreatedAt
            };
        }

        // A task counts as completed ONLY when the board owner/manager has
        // approved it (ApprovalStatus.Approved). Sitting in a Done list
        // means submitted/pending, not done. The UI states this everywhere.
        private static bool IsDoneList(string title)
        {
            var t = title.Trim().ToLowerInvariant();
            return t.Contains("done") || t.Contains("complete") || t.Contains("finished");
        }

        public async Task<DashboardDto> GetDashboardAsync(Guid userId)
        {
            var now = DateTime.UtcNow;
            var soon = now.AddDays(7);

            // One scoped query: only boards the user is a member of.
            var boards = await _context.Boards
                .AsNoTracking()
                .Include(b => b.Members).ThenInclude(m => m.User)
                .Include(b => b.Lists).ThenInclude(l => l.Cards).ThenInclude(c => c.Assignees).ThenInclude(ca => ca.User)
                .Where(b => b.Members.Any(m => m.UserId == userId))
                .OrderByDescending(b => b.CreatedAt)
                .ToListAsync();

            var boardIds = boards.Select(b => b.Id).ToList();
            var activities = await _context.Activities
                .AsNoTracking()
                .Include(a => a.User)
                .Include(a => a.Board)
                .Where(a => boardIds.Contains(a.BoardId))
                .OrderByDescending(a => a.CreatedAt)
                .Take(12)
                .ToListAsync();

            var dto = new DashboardDto { TotalBoards = boards.Count };
            var statusCounts = new Dictionary<string, int>();
            var priorityCounts = new Dictionary<string, int>
            {
                ["Low"] = 0, ["Medium"] = 0, ["High"] = 0, ["Urgent"] = 0
            };
            var workload = new Dictionary<Guid, WorkloadDto>();
            var upcoming = new List<UpcomingTaskDto>();

            foreach (var board in boards)
            {
                var role = board.Members.First(m => m.UserId == userId).Role;
                var progress = new BoardProgressDto
                {
                    Id = board.Id,
                    Title = board.Title,
                    BackgroundColor = board.BackgroundColor,
                    Role = role,
                    MemberCount = board.Members.Count
                };

                foreach (var list in board.Lists.OrderBy(l => l.Position))
                {
                    var listIsDone = IsDoneList(list.Title);
                    statusCounts[list.Title] = statusCounts.GetValueOrDefault(list.Title) + list.Cards.Count;

                    foreach (var card in list.Cards)
                    {
                        progress.TotalTasks++;
                        dto.TotalTasks++;
                        priorityCounts[card.Priority.ToString()]++;
                        var done = card.ApprovalStatus == ApprovalStatus.Approved;
                        var pending = card.ApprovalStatus == ApprovalStatus.PendingApproval;
                        if (pending)
                        {
                            progress.PendingApprovalTasks++;
                            dto.PendingApprovalTasks++;
                        }

                        var overdue = !done && card.DueDate.HasValue && card.DueDate.Value < now;
                        if (done)
                        {
                            progress.CompletedTasks++;
                            dto.CompletedTasks++;
                        }
                        else if (overdue)
                        {
                            progress.OverdueTasks++;
                            dto.OverdueTasks++;
                        }
                        else if (card.DueDate.HasValue && card.DueDate.Value <= soon)
                        {
                            dto.DueSoonTasks++;
                        }

                        if (!done && card.DueDate.HasValue)
                        {
                            upcoming.Add(new UpcomingTaskDto
                            {
                                CardId = card.Id,
                                Title = card.Title,
                                BoardId = board.Id,
                                BoardTitle = board.Title,
                                ListTitle = list.Title,
                                Priority = card.Priority,
                                DueDate = card.DueDate.Value,
                                IsOverdue = overdue,
                                Assignees = card.Assignees.Select(a => a.User.FullName).ToList()
                            });
                        }

                        foreach (var assignee in card.Assignees)
                        {
                            if (!workload.TryGetValue(assignee.UserId, out var entry))
                            {
                                entry = new WorkloadDto
                                {
                                    UserId = assignee.UserId,
                                    FullName = assignee.User.FullName,
                                    AvatarUrl = assignee.User.AvatarUrl,
                                    AvatarColor = assignee.User.AvatarColor,
                                    AvatarImage = assignee.User.AvatarImage,
                                    JobTitle = assignee.User.JobTitle
                                };
                                workload[assignee.UserId] = entry;
                            }
                            if (done) entry.CompletedTasks++;
                            else
                            {
                                entry.OpenTasks++;
                                if (pending) entry.PendingApprovalTasks++;
                                if (overdue) entry.OverdueTasks++;
                            }
                        }
                    }
                }

                progress.CompletionPercent = progress.TotalTasks == 0
                    ? 0
                    : (int)Math.Round(100.0 * progress.CompletedTasks / progress.TotalTasks);
                dto.Boards.Add(progress);
            }

            dto.OpenTasks = dto.TotalTasks - dto.CompletedTasks;
            dto.CompletionPercent = dto.TotalTasks == 0
                ? 0
                : (int)Math.Round(100.0 * dto.CompletedTasks / dto.TotalTasks);
            dto.ByStatus = statusCounts
                .Select(kv => new StatusCountDto { Label = kv.Key, Count = kv.Value })
                .OrderByDescending(x => x.Count)
                .ToList();
            dto.ByPriority = new[] { "Urgent", "High", "Medium", "Low" }
                .Select(label => new StatusCountDto { Label = label, Count = priorityCounts[label] })
                .ToList();
            dto.Workload = workload.Values
                .OrderByDescending(w => w.OpenTasks)
                .ThenByDescending(w => w.CompletedTasks)
                .ToList();
            dto.Upcoming = upcoming.OrderBy(u => u.DueDate).Take(8).ToList();
            dto.RecentActivity = activities.Select(a => new DashboardActivityDto
            {
                Id = a.Id,
                BoardId = a.BoardId,
                BoardTitle = a.Board.Title,
                UserId = a.UserId,
                UserFullName = a.User.FullName,
                UserAvatarUrl = a.User.AvatarUrl,
                UserAvatarColor = a.User.AvatarColor,
                UserAvatarImage = a.User.AvatarImage,
                Action = a.Action,
                Details = a.Details,
                CreatedAt = a.CreatedAt
            }).ToList();

            return dto;
        }


        // ---------------- Task attachments ----------------

        public const long MaxAttachmentBytes = 5 * 1024 * 1024;
        public const int MaxAttachmentsPerCard = 20;

        private static readonly Dictionary<string, string> AllowedAttachmentTypes = new()
        {
            [".png"] = "image/png", [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg",
            [".gif"] = "image/gif", [".webp"] = "image/webp",
            [".pdf"] = "application/pdf",
            [".txt"] = "text/plain", [".md"] = "text/markdown", [".csv"] = "text/csv",
            [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            [".zip"] = "application/zip"
        };

        private async Task<Dictionary<Guid, (int Count, Guid? CoverId)>> GetAttachmentMetaAsync(List<Guid> cardIds)
        {
            var result = new Dictionary<Guid, (int, Guid?)>();
            if (cardIds.Count == 0) return result;
            // Metadata projection only — never pull the bytea payloads here.
            var rows = await _context.Attachments.AsNoTracking()
                .Where(a => cardIds.Contains(a.CardId))
                .OrderBy(a => a.CreatedAt)
                .Select(a => new { a.Id, a.CardId, a.ContentType })
                .ToListAsync();
            foreach (var group in rows.GroupBy(r => r.CardId))
            {
                var cover = group.FirstOrDefault(r => r.ContentType.StartsWith("image/"))?.Id;
                result[group.Key] = (group.Count(), cover);
            }
            return result;
        }

        private static CardAttachmentDto MapAttachment(Attachment a, Guid boardId) => new()
        {
            Id = a.Id,
            CardId = a.CardId,
            BoardId = boardId,
            FileName = a.FileName,
            ContentType = a.ContentType,
            SizeBytes = a.SizeBytes,
            Caption = a.Caption,
            IsImage = a.ContentType.StartsWith("image/"),
            UploadedById = a.UploadedById,
            UploadedByName = a.UploadedBy?.FullName ?? string.Empty,
            UploadedByAvatarColor = a.UploadedBy?.AvatarColor ?? "#4f46e5",
            UploadedByAvatarImage = a.UploadedBy?.AvatarImage,
            CreatedAt = a.CreatedAt
        };

        public async Task<List<CardAttachmentDto>?> GetAttachmentsAsync(Guid cardId, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return null;
            var role = await GetUserRoleAsync(card.List.BoardId, userId);
            if (role == null) return null;
            var rows = await _context.Attachments.AsNoTracking()
                .Include(a => a.UploadedBy)
                .Where(a => a.CardId == cardId)
                .OrderBy(a => a.CreatedAt)
                .Select(a => new Attachment
                {
                    Id = a.Id, CardId = a.CardId, FileName = a.FileName,
                    ContentType = a.ContentType, SizeBytes = a.SizeBytes,
                    Caption = a.Caption, UploadedById = a.UploadedById,
                    CreatedAt = a.CreatedAt, UploadedBy = a.UploadedBy
                })
                .ToListAsync();
            return rows.Select(a => MapAttachment(a, card.List.BoardId)).ToList();
        }

        private static string SanitizeFileName(string? name)
        {
            var fileName = System.IO.Path.GetFileName((name ?? "file").Trim());
            var cleaned = new string(fileName.Select(ch =>
                char.IsLetterOrDigit(ch) || ch is '.' or '-' or '_' or ' ' ? ch : '_').ToArray()).Trim();
            if (cleaned.Length == 0 || cleaned == ".") cleaned = "file";
            return cleaned.Length > 120 ? cleaned[..120] : cleaned;
        }

        private static bool MagicMatches(string ext, byte[] d)
        {
            bool Starts(params byte[] sig) => d.Length >= sig.Length && sig.SequenceEqual(d.Take(sig.Length));
            return ext switch
            {
                ".png" => Starts(0x89, 0x50, 0x4E, 0x47),
                ".jpg" or ".jpeg" => Starts(0xFF, 0xD8, 0xFF),
                ".gif" => Starts((byte)'G', (byte)'I', (byte)'F', (byte)'8'),
                ".webp" => d.Length >= 12 && Starts((byte)'R', (byte)'I', (byte)'F', (byte)'F')
                           && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P',
                ".pdf" => Starts((byte)'%', (byte)'P', (byte)'D', (byte)'F'),
                ".zip" or ".docx" or ".xlsx" or ".pptx" => Starts(0x50, 0x4B),
                _ => true // text formats checked by content sniff below
            };
        }

        public async Task<AttachmentResult> AddAttachmentAsync(Guid cardId, Guid userId, string fileName, string contentType, byte[] data, string? caption)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return new() { StatusCode = 404, Error = "Task not found." };
            var boardId = card.List.BoardId;
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null) return new() { StatusCode = 404, Error = "Task not found.", BoardId = boardId };
            if (role == BoardRole.Viewer)
                return new() { StatusCode = 403, Error = "Viewers can view and download attachments, but cannot upload.", BoardId = boardId };

            var safeName = SanitizeFileName(fileName);
            var ext = System.IO.Path.GetExtension(safeName).ToLowerInvariant();
            if (!AllowedAttachmentTypes.TryGetValue(ext, out var canonicalType))
                return new() { StatusCode = 400, Error = "That file type is not allowed. Upload an image (PNG/JPG/GIF/WebP), PDF, text/CSV/Markdown, Office document or ZIP.", BoardId = boardId };
            if (data.Length == 0)
                return new() { StatusCode = 400, Error = "The file is empty.", BoardId = boardId };
            if (data.Length > MaxAttachmentBytes)
                return new() { StatusCode = 400, Error = "Files must be 5 MB or smaller.", BoardId = boardId };
            if (!MagicMatches(ext, data))
                return new() { StatusCode = 400, Error = "The file contents do not match its type, so it was rejected for safety.", BoardId = boardId };
            if (ext is ".txt" or ".md" or ".csv")
            {
                // Reject binary/script payloads disguised as text.
                var sample = System.Text.Encoding.UTF8.GetString(data.Take(Math.Min(data.Length, 4096)).ToArray());
                if (sample.Contains('\0') || sample.Contains("<script", StringComparison.OrdinalIgnoreCase))
                    return new() { StatusCode = 400, Error = "That text file contains unsafe content and was rejected.", BoardId = boardId };
            }
            var count = await _context.Attachments.CountAsync(a => a.CardId == cardId);
            if (count >= MaxAttachmentsPerCard)
                return new() { StatusCode = 400, Error = $"This task already has the maximum of {MaxAttachmentsPerCard} attachments. Delete one first.", BoardId = boardId };

            var cleanCaption = string.IsNullOrWhiteSpace(caption) ? null : caption.Trim();
            if (cleanCaption != null && cleanCaption.Length > 200) cleanCaption = cleanCaption[..200];

            var attachment = new Attachment
            {
                CardId = cardId,
                FileName = safeName,
                FileUrl = string.Empty,
                ContentType = canonicalType,
                SizeBytes = data.Length,
                Data = data,
                Caption = cleanCaption,
                UploadedById = userId
            };
            _context.Attachments.Add(attachment);
            LogActivity(boardId, userId, "Attached file",
                $"Attached '{safeName}' to '{card.Title}' as proof of progress");
            await _context.SaveChangesAsync();
            attachment.UploadedBy = (await _context.Users.FindAsync(userId))!;
            return new() { Attachment = MapAttachment(attachment, boardId), BoardId = boardId };
        }

        public async Task<AttachmentResult> DeleteAttachmentAsync(Guid attachmentId, Guid userId)
        {
            var attachment = await _context.Attachments
                .Include(a => a.Card).ThenInclude(c => c.List)
                .Include(a => a.UploadedBy)
                .FirstOrDefaultAsync(a => a.Id == attachmentId);
            if (attachment == null) return new() { StatusCode = 404, Error = "Attachment not found." };
            var boardId = attachment.Card.List.BoardId;
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null) return new() { StatusCode = 404, Error = "Attachment not found.", BoardId = boardId };
            var canDelete = attachment.UploadedById == userId
                            || role == BoardRole.Owner || role == BoardRole.Admin;
            if (role == BoardRole.Viewer || !canDelete)
                return new() { StatusCode = 403, Error = "Only the uploader or a board owner/admin can delete this attachment.", BoardId = boardId };
            var dto = MapAttachment(attachment, boardId);
            _context.Attachments.Remove(attachment);
            LogActivity(boardId, userId, "Removed attachment",
                $"Removed '{attachment.FileName}' from '{attachment.Card.Title}'");
            await _context.SaveChangesAsync();
            return new() { Attachment = dto, BoardId = boardId };
        }

        public async Task<AttachmentDownload?> DownloadAttachmentAsync(Guid attachmentId, Guid userId)
        {
            var attachment = await _context.Attachments.AsNoTracking()
                .Include(a => a.Card).ThenInclude(c => c.List)
                .FirstOrDefaultAsync(a => a.Id == attachmentId);
            if (attachment?.Data == null) return null;
            var role = await GetUserRoleAsync(attachment.Card.List.BoardId, userId);
            if (role == null) return null;
            return new AttachmentDownload
            {
                Data = attachment.Data,
                ContentType = attachment.ContentType,
                FileName = SanitizeFileName(attachment.FileName),
                IsImage = attachment.ContentType.StartsWith("image/")
            };
        }

        // ---------------- Manager approval ----------------

        public async Task<(CardDto? Card, int Status, string? Error, Guid? BoardId)> SubmitCardForApprovalAsync(Guid cardId, Guid userId)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return (null, 404, "Task not found.", null);
            var boardId = card.List.BoardId;
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null) return (null, 404, "Task not found.", boardId);
            if (role == BoardRole.Viewer)
                return (null, 403, "Viewers cannot submit work for approval.", boardId);
            if (card.ApprovalStatus == ApprovalStatus.Approved)
                return (null, 400, "This task is already approved.", boardId);
            if (card.ApprovalStatus == ApprovalStatus.PendingApproval)
                return (null, 400, "This task is already awaiting approval.", boardId);

            card.ApprovalStatus = ApprovalStatus.PendingApproval;
            card.SubmittedById = userId;
            card.SubmittedAt = DateTime.UtcNow;
            card.ReviewedById = null;
            card.ReviewedAt = null;
            card.ReviewNote = null;
            card.UpdatedAt = DateTime.UtcNow;

            // Submitted work belongs in the Done column awaiting review.
            if (!IsDoneList(card.List.Title))
            {
                var doneList = await _context.BoardLists
                    .Where(l => l.BoardId == boardId)
                    .OrderBy(l => l.Position).ToListAsync();
                var target = doneList.FirstOrDefault(l => IsDoneList(l.Title));
                if (target != null)
                {
                    var maxPos = await _context.Cards.Where(c => c.ListId == target.Id)
                        .Select(c => (double?)c.Position).MaxAsync() ?? 0;
                    card.ListId = target.Id;
                    card.Position = maxPos + 1000;
                }
            }
            LogActivity(boardId, userId, "Submitted for approval",
                $"Submitted '{card.Title}' for owner/manager approval");
            await AddSystemChatAsync(boardId, userId,
                $"submitted '{card.Title}' for approval — owner/admin, please review it (attachments on the card are the proof of progress).");
            await _context.SaveChangesAsync();
            return (await GetCardByIdAsync(cardId, userId), 200, null, boardId);
        }

        public async Task<(CardDto? Card, int Status, string? Error, Guid? BoardId)> ReviewCardAsync(Guid cardId, Guid userId, bool approve, string? note)
        {
            var card = await _context.Cards.Include(c => c.List).FirstOrDefaultAsync(c => c.Id == cardId);
            if (card == null) return (null, 404, "Task not found.", null);
            var boardId = card.List.BoardId;
            var role = await GetUserRoleAsync(boardId, userId);
            if (role == null) return (null, 404, "Task not found.", boardId);
            if (role != BoardRole.Owner && role != BoardRole.Admin)
                return (null, 403, "Only the board owner or an admin (manager) can approve or reject work.", boardId);
            if (card.ApprovalStatus != ApprovalStatus.PendingApproval)
                return (null, 400, "This task is not awaiting approval.", boardId);
            // No self-approval for admins; the owner is the final authority.
            if (card.SubmittedById == userId && role != BoardRole.Owner)
                return (null, 403, "You submitted this work, so another manager must review it. Admins cannot approve their own submissions.", boardId);
            var cleanNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
            if (!approve && cleanNote == null)
                return (null, 400, "Please add a note explaining what needs to change before rejecting.", boardId);
            if (cleanNote != null && cleanNote.Length > 500) cleanNote = cleanNote[..500];

            card.ReviewedById = userId;
            card.ReviewedAt = DateTime.UtcNow;
            card.ReviewNote = cleanNote;
            card.UpdatedAt = DateTime.UtcNow;

            if (approve)
            {
                card.ApprovalStatus = ApprovalStatus.Approved;
                LogActivity(boardId, userId, "Approved",
                    $"Approved '{card.Title}' — it now counts as done" +
                    (cleanNote != null ? $": {cleanNote}" : string.Empty));
            }
            else
            {
                card.ApprovalStatus = ApprovalStatus.Rejected;
                // Send it back to an In Progress-like list when one exists.
                var lists = await _context.BoardLists.Where(l => l.BoardId == boardId)
                    .OrderBy(l => l.Position).ToListAsync();
                var target = lists.FirstOrDefault(l =>
                    l.Title.Contains("progress", StringComparison.OrdinalIgnoreCase) ||
                    l.Title.Contains("doing", StringComparison.OrdinalIgnoreCase));
                if (target != null && target.Id != card.ListId)
                {
                    var maxPos = await _context.Cards.Where(c => c.ListId == target.Id)
                        .Select(c => (double?)c.Position).MaxAsync() ?? 0;
                    card.ListId = target.Id;
                    card.Position = maxPos + 1000;
                }
                LogActivity(boardId, userId, "Rejected",
                    $"Sent '{card.Title}' back for changes: {cleanNote}");
            }
            await AddSystemChatAsync(boardId, userId, approve
                ? $"approved '{card.Title}' — it now counts as done." + (cleanNote != null ? $" Note: {cleanNote}" : string.Empty)
                : $"sent '{card.Title}' back for changes: {cleanNote}");
            await _context.SaveChangesAsync();
            return (await GetCardByIdAsync(cardId, userId), 200, null, boardId);
        }

        // ---------------- Member progress ----------------

        private static bool IsNotStartedList(string title)
        {
            var t = title.Trim().ToLowerInvariant();
            return t.Contains("to do") || t.Contains("todo") || t.Contains("backlog") || t.Contains("not started");
        }

        public async Task<MemberProgressReportDto> GetMemberProgressAsync(Guid userId, Guid? boardId, int? days)
        {
            var now = DateTime.UtcNow;
            var soon = now.AddDays(7);
            var since = days.HasValue && days.Value > 0 ? now.AddDays(-days.Value) : (DateTime?)null;

            var boardsQuery = _context.Boards.AsNoTracking()
                .Include(b => b.Members).ThenInclude(m => m.User)
                .Include(b => b.Lists).ThenInclude(l => l.Cards).ThenInclude(c => c.Assignees)
                .Include(b => b.Lists).ThenInclude(l => l.Cards).ThenInclude(c => c.ChecklistItems)
                .Where(b => b.Members.Any(m => m.UserId == userId));
            if (boardId.HasValue) boardsQuery = boardsQuery.Where(b => b.Id == boardId.Value);
            var boards = await boardsQuery.ToListAsync();
            var boardIds = boards.Select(b => b.Id).ToList();

            var report = new MemberProgressReportDto { BoardId = boardId, Days = days };
            var members = new Dictionary<Guid, MemberProgressDto>();
            MemberProgressDto For(User u)
            {
                if (!members.TryGetValue(u.Id, out var entry))
                {
                    entry = new MemberProgressDto
                    {
                        UserId = u.Id, FullName = u.FullName, AvatarUrl = u.AvatarUrl,
                        AvatarColor = u.AvatarColor, AvatarImage = u.AvatarImage,
                        JobTitle = u.JobTitle
                    };
                    members[u.Id] = entry;
                }
                return entry;
            }

            var cardBoard = new Dictionary<Guid, Guid>();
            foreach (var board in boards)
            {
                foreach (var member in board.Members)
                {
                    var entry = For(member.User);
                    entry.BoardsCount++;
                    if (boardId.HasValue) entry.Role = member.Role;
                }
                foreach (var list in board.Lists)
                {
                    foreach (var card in list.Cards)
                    {
                        report.TotalTasks++;
                        cardBoard[card.Id] = board.Id;
                        if (card.Assignees.Count == 0) report.UnassignedTasks++;
                        var approved = card.ApprovalStatus == ApprovalStatus.Approved;
                        var pending = card.ApprovalStatus == ApprovalStatus.PendingApproval;
                        var rejected = card.ApprovalStatus == ApprovalStatus.Rejected;
                        var status = approved ? "done"
                            : pending ? "pending-approval"
                            : rejected ? "rejected"
                            : IsNotStartedList(list.Title) ? "not-started" : "in-progress";
                        var overdue = !approved && card.DueDate.HasValue && card.DueDate.Value < now;
                        var dueSoon = !approved && !overdue && card.DueDate.HasValue && card.DueDate.Value <= soon;
                        foreach (var assignee in card.Assignees)
                        {
                            // Assignee user rows come via board members when possible.
                            var memberUser = board.Members.FirstOrDefault(m => m.UserId == assignee.UserId)?.User;
                            if (memberUser == null) continue;
                            var entry = For(memberUser);
                            entry.AssignedTasks++;
                            if (approved) entry.DoneTasks++;
                            else if (pending) entry.PendingApprovalTasks++;
                            else if (rejected) { entry.RejectedTasks++; entry.InProgressTasks++; }
                            else if (status == "not-started") entry.NotStartedTasks++;
                            else entry.InProgressTasks++;
                            if (overdue) entry.OverdueTasks++;
                            if (dueSoon) entry.DueSoonTasks++;
                            entry.ChecklistTotal += card.ChecklistItems.Count;
                            entry.ChecklistDone += card.ChecklistItems.Count(ci => ci.IsDone);
                            entry.Tasks.Add(new MemberTaskDto
                            {
                                CardId = card.Id, Title = card.Title, BoardId = board.Id,
                                BoardTitle = board.Title, ListTitle = list.Title,
                                Status = status, Priority = card.Priority,
                                DueDate = card.DueDate, IsOverdue = overdue
                            });
                        }
                    }
                }
            }

            if (boardIds.Count > 0)
            {
                var cardIds = cardBoard.Keys.ToList();
                var attachmentRows = await _context.Attachments.AsNoTracking()
                    .Where(a => cardIds.Contains(a.CardId))
                    .Select(a => new { a.CardId, a.UploadedById, a.CreatedAt })
                    .ToListAsync();
                foreach (var row in attachmentRows)
                {
                    foreach (var entry in members.Values)
                        foreach (var task in entry.Tasks.Where(tk => tk.CardId == row.CardId))
                            task.AttachmentsCount++;
                    if (members.TryGetValue(row.UploadedById, out var uploader) &&
                        (since == null || row.CreatedAt >= since))
                        uploader.AttachmentsCount++;
                }

                var comments = await _context.Comments.AsNoTracking()
                    .Where(c => cardIds.Contains(c.CardId) && (since == null || c.CreatedAt >= since))
                    .GroupBy(c => c.UserId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync();
                foreach (var row in comments)
                    if (members.TryGetValue(row.Key, out var e)) e.CommentsCount = row.Count;

                var chats = await _context.BoardMessages.AsNoTracking()
                    .Where(m => boardIds.Contains(m.BoardId) && (since == null || m.CreatedAt >= since))
                    .GroupBy(m => m.UserId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync();
                foreach (var row in chats)
                    if (members.TryGetValue(row.Key, out var e)) e.ChatMessagesCount = row.Count;

                var lastActivity = await _context.Activities.AsNoTracking()
                    .Where(a => boardIds.Contains(a.BoardId))
                    .GroupBy(a => a.UserId)
                    .Select(g => new { g.Key, Last = g.Max(a => a.CreatedAt) }).ToListAsync();
                foreach (var row in lastActivity)
                    if (members.TryGetValue(row.Key, out var e)) e.LastActivityAt = row.Last;
            }

            foreach (var entry in members.Values)
            {
                entry.CompletionPercent = entry.AssignedTasks == 0
                    ? 0 : (int)Math.Round(100.0 * entry.DoneTasks / entry.AssignedTasks);
                entry.Tasks = entry.Tasks
                    .OrderBy(tk => tk.Status == "done" ? 1 : 0)
                    .ThenBy(tk => tk.DueDate ?? DateTime.MaxValue)
                    .Take(50).ToList();
            }
            report.Members = members.Values
                .OrderByDescending(m => m.CompletionPercent)
                .ThenByDescending(m => m.DoneTasks)
                .ThenBy(m => m.FullName).ToList();
            return report;
        }

        private async Task AddSystemChatAsync(Guid boardId, Guid userId, string text)
        {
            var user = await _context.Users.FindAsync(userId);
            _context.BoardMessages.Add(new BoardMessage
            {
                BoardId = boardId,
                UserId = userId,
                Text = $"📋 {user?.FullName ?? "A teammate"} {text}"
            });
        }

        private void LogActivity(Guid boardId, Guid userId, string action, string details)
        {
            _context.Activities.Add(new Activity
            {
                BoardId = boardId,
                UserId = userId,
                Action = action,
                Details = details
            });
        }

        private static BoardResponseDto MapToBoardResponse(Board b, Dictionary<Guid, (int Count, Guid? CoverId)>? attachmentMeta = null) => new()
        {
            Id = b.Id,
            Title = b.Title,
            Description = b.Description,
            OwnerId = b.OwnerId,
            BackgroundColor = b.BackgroundColor,
            CreatedAt = b.CreatedAt,
            Members = b.Members.Select(m => new BoardMemberDto
            {
                UserId = m.UserId,
                FullName = m.User.FullName,
                Email = m.User.Email,
                AvatarUrl = m.User.AvatarUrl,
                AvatarColor = m.User.AvatarColor,
                AvatarImage = m.User.AvatarImage,
                Bio = m.User.Bio,
                JobTitle = m.User.JobTitle,
                Location = m.User.Location,
                Role = m.Role,
                JoinedAt = m.JoinedAt
            }).ToList(),
            Labels = b.Labels.Select(l => new LabelDto
            {
                Id = l.Id,
                BoardId = l.BoardId,
                Name = l.Name,
                Color = l.Color
            }).ToList(),
            Lists = b.Lists.OrderBy(l => l.Position).Select(l => new BoardListDto
            {
                Id = l.Id,
                BoardId = l.BoardId,
                Title = l.Title,
                Position = l.Position,
                Cards = l.Cards.OrderBy(c => c.Position).Select(c => MapToCardDto(c, attachmentMeta)).ToList()
            }).ToList()
        };

        private static CardDto MapToCardDto(Card c, Dictionary<Guid, (int Count, Guid? CoverId)>? attachmentMeta = null) => new()
        {
            Id = c.Id,
            ListId = c.ListId,
            Title = c.Title,
            Description = c.Description,
            Position = c.Position,
            Priority = c.Priority,
            DueDate = c.DueDate,
            CreatedById = c.CreatedById,
            CreatedAt = c.CreatedAt,
            UpdatedAt = c.UpdatedAt,
            Assignees = c.Assignees?.Select(a => new UserDto
            {
                Id = a.User.Id,
                FullName = a.User.FullName,
                Email = a.User.Email,
                AvatarUrl = a.User.AvatarUrl,
                AvatarColor = a.User.AvatarColor,
                AvatarImage = a.User.AvatarImage,
                Bio = a.User.Bio,
                JobTitle = a.User.JobTitle,
                Location = a.User.Location,
                Theme = a.User.Theme,
                AccentColor = a.User.AccentColor
            }).ToList() ?? new(),
            Labels = c.CardLabels?.Select(cl => new LabelDto
            {
                Id = cl.Label.Id,
                BoardId = cl.Label.BoardId,
                Name = cl.Label.Name,
                Color = cl.Label.Color
            }).ToList() ?? new(),
            CommentsCount = c.Comments?.Count ?? 0,
            AttachmentsCount = attachmentMeta != null && attachmentMeta.TryGetValue(c.Id, out var am) ? am.Count : 0,
            CoverAttachmentId = attachmentMeta != null && attachmentMeta.TryGetValue(c.Id, out var cm) ? cm.CoverId : null,
            ApprovalStatus = c.ApprovalStatus,
            SubmittedById = c.SubmittedById,
            SubmittedAt = c.SubmittedAt,
            ReviewedById = c.ReviewedById,
            ReviewedAt = c.ReviewedAt,
            ReviewNote = c.ReviewNote,
            ChecklistCompletedCount = c.ChecklistItems?.Count(ci => ci.IsDone) ?? 0,
            ChecklistTotalCount = c.ChecklistItems?.Count ?? 0
        };
    }
}
