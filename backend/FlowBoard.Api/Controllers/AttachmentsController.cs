using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using FlowBoard.Api.Hubs;
using FlowBoard.Api.Services;

namespace FlowBoard.Api.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/attachments")]
    public class AttachmentsController : ControllerBase
    {
        private readonly IBoardService _boardService;
        private readonly IHubContext<BoardHub> _hubContext;

        public AttachmentsController(IBoardService boardService, IHubContext<BoardHub> hubContext)
        {
            _boardService = boardService;
            _hubContext = hubContext;
        }

        private Guid GetUserId()
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(userIdStr, out var id) ? id : Guid.Empty;
        }

        /// <summary>
        /// Download/preview an attachment. Membership is re-checked on every
        /// request; images may render inline, everything else downloads.
        /// nosniff + a sanitized filename keep uploads from being sniffed
        /// into active content.
        /// </summary>
        [HttpGet("{id}/download")]
        public async Task<IActionResult> Download(Guid id, [FromQuery] bool inline = false)
        {
            var file = await _boardService.DownloadAttachmentAsync(id, GetUserId());
            if (file == null) return NotFound(new { message = "Attachment not found." });
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            Response.Headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
            if (inline && file.IsImage)
                return File(file.Data, file.ContentType);
            return File(file.Data, file.ContentType, file.FileName);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            var result = await _boardService.DeleteAttachmentAsync(id, GetUserId());
            if (!result.Ok)
                return StatusCode(result.StatusCode, new { message = result.Error });
            if (result.BoardId.HasValue)
                await HubNotify.BoardChangedAsync(_hubContext, _boardService, result.BoardId.Value,
                    "AttachmentRemoved", result.Attachment);
            return NoContent();
        }
    }
}
