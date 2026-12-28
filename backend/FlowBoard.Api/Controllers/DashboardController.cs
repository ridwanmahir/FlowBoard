using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FlowBoard.Api.Services;

namespace FlowBoard.Api.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/dashboard")]
    public class DashboardController : ControllerBase
    {
        private readonly IBoardService _boardService;

        public DashboardController(IBoardService boardService)
        {
            _boardService = boardService;
        }

        [HttpGet]
        public async Task<IActionResult> GetDashboard()
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            if (!Guid.TryParse(userIdStr, out var userId)) return Unauthorized();
            var dashboard = await _boardService.GetDashboardAsync(userId);
            return Ok(dashboard);
        }

        /// <summary>Per-member progress: assigned / in progress / awaiting
        /// approval / approved-done, evidence uploads, last activity.
        /// Optional board filter and period (7/30 days; omit = all time)
        /// for comments/chat/attachment counts.</summary>
        [HttpGet("members")]
        public async Task<IActionResult> GetMemberProgress([FromQuery] Guid? boardId, [FromQuery] int? days)
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            if (!Guid.TryParse(userIdStr, out var userId)) return Unauthorized();
            if (days.HasValue && days.Value is not (7 or 30))
                return BadRequest(new { message = "Period must be 7, 30, or omitted for all time." });
            return Ok(await _boardService.GetMemberProgressAsync(userId, boardId, days));
        }
    }
}
