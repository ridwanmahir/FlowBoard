using System;
using System.Linq;
using Microsoft.AspNetCore.Identity;
using FlowBoard.Api.Models;

namespace FlowBoard.Api.Data
{
    public static class DbSeeder
    {
        public static void SeedData(FlowBoardDbContext context)
        {
            // Demo accounts use gmail.com addresses. Rename the seeded users in
            // existing databases (keeping their boards and memberships) instead
            // of reseeding, so demo@gmail.com works everywhere.
            var renamed = false;
            foreach (var (oldEmail, newEmail) in new[]
            {
                ("demo@flowboard.com", "demo@gmail.com"),
                ("sarah@flowboard.com", "sarah@gmail.com")
            })
            {
                var existing = context.Users.FirstOrDefault(u => u.Email == oldEmail);
                if (existing != null && !context.Users.Any(u => u.Email == newEmail))
                {
                    existing.Email = newEmail;
                    existing.AvatarUrl = $"https://api.dicebear.com/7.x/avataaars/svg?seed={newEmail}";
                    renamed = true;
                }
            }
            if (renamed)
            {
                context.SaveChanges();
            }

            if (context.Users.Any())
            {
                SeedWelcomeChat(context);
                return; // Already seeded
            }

            var passwordHasher = new PasswordHasher<User>();

            var demoUser = new User
            {
                Id = Guid.NewGuid(),
                FullName = "Demo User",
                Email = "demo@gmail.com",
                AvatarUrl = "https://api.dicebear.com/7.x/avataaars/svg?seed=demo@gmail.com"
            };
            demoUser.PasswordHash = passwordHasher.HashPassword(demoUser, "Password123!");

            var adminUser = new User
            {
                Id = Guid.NewGuid(),
                FullName = "Sarah Connor",
                Email = "sarah@gmail.com",
                AvatarUrl = "https://api.dicebear.com/7.x/avataaars/svg?seed=sarah@gmail.com"
            };
            adminUser.PasswordHash = passwordHasher.HashPassword(adminUser, "Password123!");

            context.Users.AddRange(demoUser, adminUser);
            context.SaveChanges();

            // Sample Board
            var board = new Board
            {
                Id = Guid.NewGuid(),
                Title = "Product Roadmap & MVP",
                Description = "Main tracking board for FlowBoard development and tasks.",
                OwnerId = demoUser.Id,
                BackgroundColor = "#0079bf"
            };
            context.Boards.Add(board);
            context.SaveChanges();

            // Board Members
            context.BoardMembers.AddRange(
                new BoardMember { BoardId = board.Id, UserId = demoUser.Id, Role = BoardRole.Owner },
                new BoardMember { BoardId = board.Id, UserId = adminUser.Id, Role = BoardRole.Admin }
            );

            // Labels
            var label1 = new Label { Id = Guid.NewGuid(), BoardId = board.Id, Name = "Frontend", Color = "#61bd4f" };
            var label2 = new Label { Id = Guid.NewGuid(), BoardId = board.Id, Name = "Backend", Color = "#f2d600" };
            var label3 = new Label { Id = Guid.NewGuid(), BoardId = board.Id, Name = "Bug", Color = "#eb5a46" };
            context.Labels.AddRange(label1, label2, label3);
            context.SaveChanges();

            // Lists
            var listTodo = new BoardList { Id = Guid.NewGuid(), BoardId = board.Id, Title = "To Do", Position = 1000 };
            var listInProgress = new BoardList { Id = Guid.NewGuid(), BoardId = board.Id, Title = "In Progress", Position = 2000 };
            var listDone = new BoardList { Id = Guid.NewGuid(), BoardId = board.Id, Title = "Done", Position = 3000 };
            context.BoardLists.AddRange(listTodo, listInProgress, listDone);
            context.SaveChanges();

            // Cards
            var card1 = new Card
            {
                Id = Guid.NewGuid(),
                ListId = listTodo.Id,
                Title = "Setup SignalR Hub and Presence",
                Description = "Implement real-time WebSocket connection for board updates.",
                Position = 1000,
                Priority = Priority.High,
                DueDate = DateTime.UtcNow.AddDays(3),
                CreatedById = demoUser.Id
            };

            var card2 = new Card
            {
                Id = Guid.NewGuid(),
                ListId = listInProgress.Id,
                Title = "Implement Angular Drag and Drop",
                Description = "Use Angular CDK drag-and-drop for board cards.",
                Position = 1000,
                Priority = Priority.Medium,
                DueDate = DateTime.UtcNow.AddDays(1),
                CreatedById = adminUser.Id
            };

            context.Cards.AddRange(card1, card2);
            context.SaveChanges();

            SeedWelcomeChat(context);
        }

        // A few friendly starter messages on the demo board so chat never
        // opens empty. Runs once: only when the board has no messages yet.
        private static void SeedWelcomeChat(FlowBoardDbContext context)
        {
            var demo = context.Users.FirstOrDefault(u => u.Email == "demo@gmail.com");
            var sarah = context.Users.FirstOrDefault(u => u.Email == "sarah@gmail.com");
            var board = context.Boards.FirstOrDefault(b => b.Title == "Product Roadmap & MVP");
            if (demo == null || board == null) return;
            if (context.BoardMessages.Any(m => m.BoardId == board.Id)) return;

            var now = DateTime.UtcNow;
            context.BoardMessages.Add(new BoardMessage
            {
                BoardId = board.Id,
                UserId = demo.Id,
                Text = "Welcome to the board chat! Use this space for quick team updates — card comments stay on the card, everything else goes here.",
                CreatedAt = now.AddMinutes(-30)
            });
            if (sarah != null)
            {
                context.BoardMessages.Add(new BoardMessage
                {
                    BoardId = board.Id,
                    UserId = sarah.Id,
                    Text = "Hi everyone! I will post progress updates here as cards move. Check the Dashboard for live project progress.",
                    CreatedAt = now.AddMinutes(-25)
                });
            }
            context.BoardMessages.Add(new BoardMessage
            {
                BoardId = board.Id,
                UserId = demo.Id,
                Text = "Tip: press Enter to send, Shift+Enter for a new line. Viewers can read along but cannot post.",
                CreatedAt = now.AddMinutes(-20)
            });
            context.SaveChanges();
        }
    }
}
