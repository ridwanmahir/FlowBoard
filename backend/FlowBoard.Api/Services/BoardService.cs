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

            return boards.Select(MapToBoardResponse).ToList();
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

            var response = MapToBoardResponse(board);
            return response;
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

            return MapToCardDto(card);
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

        // A task counts as completed when it sits in a Done-like list
        // (title contains done / complete / finished). The dashboard UI
        // states this definition so the numbers are never ambiguous.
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
                    var done = IsDoneList(list.Title);
                    statusCounts[list.Title] = statusCounts.GetValueOrDefault(list.Title) + list.Cards.Count;

                    foreach (var card in list.Cards)
                    {
                        progress.TotalTasks++;
                        dto.TotalTasks++;
                        priorityCounts[card.Priority.ToString()]++;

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

        private static BoardResponseDto MapToBoardResponse(Board b) => new()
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
                Cards = l.Cards.OrderBy(c => c.Position).Select(MapToCardDto).ToList()
            }).ToList()
        };

        private static CardDto MapToCardDto(Card c) => new()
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
            ChecklistCompletedCount = c.ChecklistItems?.Count(ci => ci.IsDone) ?? 0,
            ChecklistTotalCount = c.ChecklistItems?.Count ?? 0
        };
    }
}
