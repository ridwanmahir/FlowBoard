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
    [Route("api/boards")]
    public class BoardsController : ControllerBase
    {
        private readonly IBoardService _boardService;
        private readonly IHubContext<BoardHub> _hubContext;

        public BoardsController(IBoardService boardService, IHubContext<BoardHub> hubContext)
        {
            _boardService = boardService;
            _hubContext = hubContext;
        }

        private Guid GetUserId()
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(userIdStr, out var id) ? id : Guid.Empty;
        }

        [HttpGet]
        public async Task<IActionResult> GetUserBoards()
        {
            var userId = GetUserId();
            var boards = await _boardService.GetUserBoardsAsync(userId);
            return Ok(boards);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetBoard(Guid id)
        {
            var userId = GetUserId();
            var board = await _boardService.GetBoardByIdAsync(id, userId);
            if (board == null) return Forbid(); // or NotFound/Forbid if not member
            return Ok(board);
        }

        [HttpPost]
        public async Task<IActionResult> CreateBoard([FromBody] CreateBoardDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var board = await _boardService.CreateBoardAsync(dto, userId);
            await HubNotify.DashboardChangedAsync(_hubContext, new[] { userId });
            return CreatedAtAction(nameof(GetBoard), new { id = board.Id }, board);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateBoard(Guid id, [FromBody] UpdateBoardDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var success = await _boardService.UpdateBoardAsync(id, dto, userId);
            if (!success) return Forbid();

            await HubNotify.BoardChangedAsync(_hubContext, _boardService, id, "BoardUpdated");
            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteBoard(Guid id)
        {
            var userId = GetUserId();
            var memberIds = await _boardService.GetBoardMemberIdsAsync(id);
            var success = await _boardService.DeleteBoardAsync(id, userId);
            if (!success) return Forbid();

            await _hubContext.Clients.Group($"board-{id}").SendAsync("BoardDeleted");
            await HubNotify.DashboardChangedAsync(_hubContext, memberIds);
            return NoContent();
        }

        [HttpPost("{id}/members")]
        public async Task<IActionResult> AddMember(Guid id, [FromBody] AddMemberDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var success = await _boardService.AddMemberAsync(id, dto, userId);
            if (!success) return BadRequest(new { message = "Could not add member. User may not exist or insufficient permissions." });

            var updatedBoard = await _boardService.GetBoardByIdAsync(id, userId);
            await HubNotify.BoardChangedAsync(_hubContext, _boardService, id, "MemberJoined", updatedBoard);
            return Ok(updatedBoard);
        }

        [HttpDelete("{id}/members/{targetUserId}")]
        public async Task<IActionResult> RemoveMember(Guid id, Guid targetUserId)
        {
            var userId = GetUserId();
            var success = await _boardService.RemoveMemberAsync(id, targetUserId, userId);
            if (!success) return Forbid();

            var updatedBoard = await _boardService.GetBoardByIdAsync(id, userId);
            await HubNotify.BoardChangedAsync(_hubContext, _boardService, id, "MemberLeft", targetUserId);
            await HubNotify.DashboardChangedAsync(_hubContext, new[] { targetUserId });
            return Ok(updatedBoard);
        }

        [HttpGet("{id}/messages")]
        public async Task<IActionResult> GetMessages(Guid id)
        {
            var userId = GetUserId();
            var messages = await _boardService.GetBoardMessagesAsync(id, userId);
            if (messages == null) return Forbid();
            return Ok(messages);
        }

        [HttpPost("{id}/messages")]
        public async Task<IActionResult> PostMessage(Guid id, [FromBody] CreateBoardMessageDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var message = await _boardService.AddBoardMessageAsync(id, dto, userId);
            if (message == null) return Forbid();

            await _hubContext.Clients.Group($"board-{id}").SendAsync("ChatMessage", message);
            return Ok(message);
        }

        [HttpGet("{id}/activities")]
        public async Task<IActionResult> GetActivities(Guid id)
        {
            var userId = GetUserId();
            var activities = await _boardService.GetActivitiesAsync(id, userId);
            return Ok(activities);
        }
    }
}
