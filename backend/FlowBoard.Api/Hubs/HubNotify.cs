using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.SignalR;
using FlowBoard.Api.Services;

namespace FlowBoard.Api.Hubs
{
    /// <summary>
    /// Broadcasts a board event to everyone viewing the board, and a
    /// DashboardChanged ping to every board member's personal group so an
    /// open dashboard refreshes live wherever the member is.
    /// </summary>
    public static class HubNotify
    {
        public static async Task BoardChangedAsync(
            IHubContext<BoardHub> hub,
            IBoardService boardService,
            Guid boardId,
            string eventName,
            object? payload = null)
        {
            if (payload == null)
            {
                await hub.Clients.Group($"board-{boardId}").SendAsync(eventName);
            }
            else
            {
                await hub.Clients.Group($"board-{boardId}").SendAsync(eventName, payload);
            }

            var memberIds = await boardService.GetBoardMemberIdsAsync(boardId);
            await DashboardChangedAsync(hub, memberIds);
        }

        public static async Task DashboardChangedAsync(
            IHubContext<BoardHub> hub,
            IEnumerable<Guid> userIds)
        {
            var groups = userIds.Select(id => $"user-{id}").Distinct().ToList();
            if (groups.Count == 0) return;
            await hub.Clients.Groups(groups).SendAsync("DashboardChanged");
        }
    }
}
