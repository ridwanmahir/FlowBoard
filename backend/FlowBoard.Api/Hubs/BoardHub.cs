using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using FlowBoard.Api.Services;
using System.Security.Claims;

namespace FlowBoard.Api.Hubs
{
    [Authorize]
    public class BoardHub : Hub
    {
        private readonly IBoardService _boardService;

        public BoardHub(IBoardService boardService)
        {
            _boardService = boardService;
        }

        public async Task JoinBoard(string boardIdStr)
        {
            if (Guid.TryParse(boardIdStr, out var boardId))
            {
                var userIdStr = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier) ?? Context.User?.FindFirstValue("sub");
                if (Guid.TryParse(userIdStr, out var userId))
                {
                    var role = await _boardService.GetUserRoleAsync(boardId, userId);
                    if (role != null)
                    {
                        await Groups.AddToGroupAsync(Context.ConnectionId, $"board-{boardId}");
                        await Clients.Group($"board-{boardId}").SendAsync("UserOnline", userId);
                    }
                }
            }
        }

        public async Task LeaveBoard(string boardIdStr)
        {
            if (Guid.TryParse(boardIdStr, out var boardId))
            {
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"board-{boardId}");
            }
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            await base.OnDisconnectedAsync(exception);
        }
    }
}
