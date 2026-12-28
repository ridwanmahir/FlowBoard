using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using FlowBoard.Api.DTOs;
using FlowBoard.Api.Hubs;
using FlowBoard.Api.Services;

namespace FlowBoard.Api.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/boards/{boardId}/lists")]
    public class ListsController : ControllerBase
    {
        private readonly IBoardService _boardService;
        private readonly IHubContext<BoardHub> _hubContext;

        public ListsController(IBoardService boardService, IHubContext<BoardHub> hubContext)
        {
            _boardService = boardService;
            _hubContext = hubContext;
        }

        private Guid GetUserId()
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(userIdStr, out var id) ? id : Guid.Empty;
        }

        [HttpPost]
        public async Task<IActionResult> CreateList(Guid boardId, [FromBody] CreateListDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var list = await _boardService.CreateListAsync(boardId, dto, userId);
            if (list == null) return Forbid();

            await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId, "ListCreated", list);
            return Ok(list);
        }

        [HttpPut("{listId}")]
        public async Task<IActionResult> UpdateList(Guid boardId, Guid listId, [FromBody] UpdateListDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var success = await _boardService.UpdateListAsync(listId, dto, userId);
            if (!success) return Forbid();

            await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId, "ListUpdated", new { id = listId, dto });
            return NoContent();
        }

        [HttpDelete("{listId}")]
        public async Task<IActionResult> DeleteList(Guid boardId, Guid listId, [FromBody] object? _ = null)
        {
            var userId = GetUserId();
            var success = await _boardService.DeleteListAsync(listId, userId);
            if (!success) return Forbid();

            await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId, "ListDeleted", listId);
            return NoContent();
        }
    }
}
