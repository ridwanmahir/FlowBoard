using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using FlowBoard.Api.Models;
using FlowBoard.Api.Services;

namespace FlowBoard.Api.Hubs
{
    [Authorize]
    public class BoardHub : Hub
    {
        private readonly IBoardService _boardService;

        // boardId -> (connectionId -> userId), for presence.
        private static readonly ConcurrentDictionary<Guid, ConcurrentDictionary<string, Guid>> Presence = new();

        public BoardHub(IBoardService boardService)
        {
            _boardService = boardService;
        }

        private Guid? CurrentUserId()
        {
            var userIdStr = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? Context.User?.FindFirstValue("sub");
            return Guid.TryParse(userIdStr, out var userId) ? userId : null;
        }

        public override async Task OnConnectedAsync()
        {
            // Personal group: lets the server push DashboardChanged to every
            // member of a board wherever they are in the app.
            if (CurrentUserId() is Guid userId)
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, $"user-{userId}");
            }
            await base.OnConnectedAsync();
        }

        public async Task JoinBoard(string boardIdStr)
        {
            if (!Guid.TryParse(boardIdStr, out var boardId)) return;
            if (CurrentUserId() is not Guid userId) return;

            var role = await _boardService.GetUserRoleAsync(boardId, userId);
            if (role == null) return;

            await Groups.AddToGroupAsync(Context.ConnectionId, $"board-{boardId}");
            var members = Presence.GetOrAdd(boardId, _ => new ConcurrentDictionary<string, Guid>());
            members[Context.ConnectionId] = userId;
            await BroadcastPresence(boardId);
        }

        public async Task LeaveBoard(string boardIdStr)
        {
            if (!Guid.TryParse(boardIdStr, out var boardId)) return;
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"board-{boardId}");
            if (Presence.TryGetValue(boardId, out var members))
            {
                members.TryRemove(Context.ConnectionId, out _);
                await BroadcastPresence(boardId);
            }
        }

        public async Task Typing(string boardIdStr, bool isTyping)
        {
            if (!Guid.TryParse(boardIdStr, out var boardId)) return;
            if (CurrentUserId() is not Guid userId) return;

            var role = await _boardService.GetUserRoleAsync(boardId, userId);
            if (role == null || role == BoardRole.Viewer) return;

            var name = Context.User?.FindFirstValue(ClaimTypes.Name)
                ?? Context.User?.FindFirstValue("name")
                ?? "A teammate";
            await Clients.OthersInGroup($"board-{boardId}")
                .SendAsync("ChatTyping", new { boardId, userId, userName = name, isTyping });
        }

        private async Task BroadcastPresence(Guid boardId)
        {
            var online = Presence.TryGetValue(boardId, out var members)
                ? members.Values.Distinct().ToList()
                : new List<Guid>();
            await Clients.Group($"board-{boardId}").SendAsync("PresenceUpdated", online);
            if (online.Count > 0)
            {
                await Clients.Group($"board-{boardId}").SendAsync("UserOnline", online[^1]);
            }
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            foreach (var (boardId, members) in Presence)
            {
                if (members.TryRemove(Context.ConnectionId, out _))
                {
                    await BroadcastPresence(boardId);
                }
            }
            await base.OnDisconnectedAsync(exception);
        }
    }
}
