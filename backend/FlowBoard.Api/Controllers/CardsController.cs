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
    [Route("api/cards")]
    public class CardsController : ControllerBase
    {
        private readonly IBoardService _boardService;
        private readonly IHubContext<BoardHub> _hubContext;

        public CardsController(IBoardService boardService, IHubContext<BoardHub> hubContext)
        {
            _boardService = boardService;
            _hubContext = hubContext;
        }

        private Guid GetUserId()
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(userIdStr, out var id) ? id : Guid.Empty;
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetCard(Guid id)
        {
            var userId = GetUserId();
            var card = await _boardService.GetCardByIdAsync(id, userId);
            if (card == null) return NotFound();
            return Ok(card);
        }

        [HttpPost]
        public async Task<IActionResult> CreateCard([FromBody] CreateCardDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var card = await _boardService.CreateCardAsync(dto, userId);
            if (card == null) return Forbid();

            var boardId = await _boardService.GetCardBoardIdAsync(card.Id);
            if (boardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId.Value, "CardCreated", card);
            return Ok(card);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateCard(Guid id, [FromBody] UpdateCardDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var success = await _boardService.UpdateCardAsync(id, dto, userId);
            if (!success) return Forbid();

            var card = await _boardService.GetCardByIdAsync(id, userId);
            var boardId = await _boardService.GetCardBoardIdAsync(id);
            if (boardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId.Value, "CardUpdated", card);
            return Ok(card);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteCard(Guid id)
        {
            var userId = GetUserId();
            var boardId = await _boardService.GetCardBoardIdAsync(id);
            var success = await _boardService.DeleteCardAsync(id, userId);
            if (!success) return Forbid();

            if (boardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId.Value, "CardDeleted", id);
            return NoContent();
        }

        [HttpPut("{id}/move")]
        public async Task<IActionResult> MoveCard(Guid id, [FromBody] MoveCardDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var success = await _boardService.MoveCardAsync(id, dto, userId);
            if (!success) return Forbid();

            var card = await _boardService.GetCardByIdAsync(id, userId);
            var boardId = await _boardService.GetCardBoardIdAsync(id);
            if (boardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId.Value, "CardUpdated", card);
            return Ok(card);
        }

        [HttpPost("{id}/assignees/{assigneeId}")]
        public async Task<IActionResult> AddAssignee(Guid id, Guid assigneeId)
        {
            var userId = GetUserId();
            var success = await _boardService.AddAssigneeAsync(id, assigneeId, userId);
            if (!success) return Forbid();

            var card = await _boardService.GetCardByIdAsync(id, userId);
            var boardId = await _boardService.GetCardBoardIdAsync(id);
            if (boardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId.Value, "CardUpdated", card);
            return Ok(card);
        }

        [HttpDelete("{id}/assignees/{assigneeId}")]
        public async Task<IActionResult> RemoveAssignee(Guid id, Guid assigneeId)
        {
            var userId = GetUserId();
            var success = await _boardService.RemoveAssigneeAsync(id, assigneeId, userId);
            if (!success) return Forbid();

            var card = await _boardService.GetCardByIdAsync(id, userId);
            var boardId = await _boardService.GetCardBoardIdAsync(id);
            if (boardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId.Value, "CardUpdated", card);
            return Ok(card);
        }

        [HttpGet("{id}/comments")]
        public async Task<IActionResult> GetComments(Guid id)
        {
            var userId = GetUserId();
            var comments = await _boardService.GetCommentsAsync(id, userId);
            return Ok(comments);
        }

        [HttpPost("{id}/comments")]
        public async Task<IActionResult> AddComment(Guid id, [FromBody] CreateCommentDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userId = GetUserId();
            var comment = await _boardService.AddCommentAsync(id, dto, userId);
            if (comment == null) return Forbid();

            var boardId = await _boardService.GetCardBoardIdAsync(id);
            if (boardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, boardId.Value, "CommentAdded", comment);
            return Ok(comment);
        }
    }
}
