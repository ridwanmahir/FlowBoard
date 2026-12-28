using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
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
                BackfillSeedProfiles(context);
                SeedWelcomeChat(context);
                SeedSampleAttachment(context);
                return; // Already seeded
            }

            var passwordHasher = new PasswordHasher<User>();

            var demoUser = new User
            {
                Id = Guid.NewGuid(),
                FullName = "Demo User",
                Email = "demo@gmail.com",
                AvatarUrl = "https://api.dicebear.com/7.x/avataaars/svg?seed=demo@gmail.com",
                Bio = "Exploring FlowBoard — boards, live updates and team chat. This is the shared demo account, so feel free to look around!",
                JobTitle = "Product Explorer",
                Location = "Dhaka, Bangladesh",
                AvatarColor = "#4f46e5",
                Theme = "system",
                AccentColor = "#4f46e5"
            };
            demoUser.PasswordHash = passwordHasher.HashPassword(demoUser, "Password123!");

            var adminUser = new User
            {
                Id = Guid.NewGuid(),
                FullName = "Sarah Connor",
                Email = "sarah@gmail.com",
                AvatarUrl = "https://api.dicebear.com/7.x/avataaars/svg?seed=sarah@gmail.com",
                Bio = "Keeping the roadmap on track and the board tidy. Ping me in board chat for progress updates.",
                JobTitle = "Project Lead",
                Location = "Remote",
                AvatarColor = "#be123c",
                Theme = "system",
                AccentColor = "#0891b2"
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

            // Assign the sample cards so member progress has data to show.
            context.CardAssignees.AddRange(
                new CardAssignee { CardId = card1.Id, UserId = demoUser.Id },
                new CardAssignee { CardId = card2.Id, UserId = adminUser.Id });
            context.SaveChanges();

            SeedWelcomeChat(context);
            SeedSampleAttachment(context);
        }


        // One sample progress screenshot on the demo board so attachments
        // are visible immediately. Idempotent: keyed by caption, runs on
        // existing databases too, never duplicates.
        private static void SeedSampleAttachment(FlowBoardDbContext context)
        {
            const string caption = "Sample progress screenshot";
            if (context.Attachments.Any(a => a.Caption == caption)) return;
            var board = context.Boards.FirstOrDefault(b => b.Title == "Product Roadmap & MVP");
            var sarah = context.Users.FirstOrDefault(u => u.Email == "sarah@gmail.com");
            if (board == null || sarah == null) return;
            var card = context.Cards
                .Where(c => c.List.BoardId == board.Id)
                .OrderBy(c => c.CreatedAt)
                .Skip(1).FirstOrDefault()
                ?? context.Cards.FirstOrDefault(c => c.List.BoardId == board.Id);
            if (card == null) return;
            var png = BuildSamplePng();
            context.Attachments.Add(new Attachment
            {
                CardId = card.Id,
                FileName = "sample-progress-screenshot.png",
                FileUrl = string.Empty,
                ContentType = "image/png",
                SizeBytes = png.Length,
                Data = png,
                Caption = caption,
                UploadedById = sarah.Id
            });
            context.SaveChanges();
        }

        /// <summary>
        /// A small generated 640x360 PNG (gradient + progress bars) so the
        /// demo shows a real image attachment without shipping a binary.
        /// Minimal PNG encoder: stored/zlib-compressed scanlines + CRC32.
        /// </summary>
        private static byte[] BuildSamplePng()
        {
            const int width = 640, height = 360;
            var raw = new MemoryStream();
            for (var y = 0; y < height; y++)
            {
                raw.WriteByte(0); // filter: none
                for (var x = 0; x < width; x++)
                {
                    // Indigo-to-teal gradient background.
                    var r = (byte)(79 + (8 - 79) * x / width);
                    var g = (byte)(70 + (145 - 70) * x / width);
                    var b = (byte)(229 + (178 - 229) * x / width);
                    // White card panel.
                    if (x is >= 70 and < 570 && y is >= 60 and < 300) { r = 248; g = 250; b = 252; }
                    // Progress bars inside the panel (done / pending / todo).
                    if (x is >= 110 and < 530 && y is >= 120 and < 146) { r = 226; g = 232; b = 240; }
                    if (x is >= 110 and < 446 && y is >= 120 and < 146) { r = 22; g = 163; b = 74; }
                    if (x is >= 110 and < 530 && y is >= 170 and < 196) { r = 226; g = 232; b = 240; }
                    if (x is >= 110 and < 362 && y is >= 170 and < 196) { r = 245; g = 158; b = 11; }
                    if (x is >= 110 and < 530 && y is >= 220 and < 246) { r = 226; g = 232; b = 240; }
                    if (x is >= 110 and < 236 && y is >= 220 and < 246) { r = 79; g = 70; b = 229; }
                    raw.WriteByte(r); raw.WriteByte(g); raw.WriteByte(b);
                }
            }
            var compressed = new MemoryStream();
            using (var zlib = new ZLibStream(compressed, CompressionLevel.SmallestSize, leaveOpen: true))
            {
                var bytes = raw.ToArray();
                zlib.Write(bytes, 0, bytes.Length);
            }
            var png = new MemoryStream();
            png.Write(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A });
            void Chunk(string type, byte[] data)
            {
                var typeBytes = System.Text.Encoding.ASCII.GetBytes(type);
                var length = BitConverter.GetBytes(data.Length);
                if (BitConverter.IsLittleEndian) Array.Reverse(length);
                png.Write(length); png.Write(typeBytes); png.Write(data);
                var crcData = new byte[typeBytes.Length + data.Length];
                typeBytes.CopyTo(crcData, 0); data.CopyTo(crcData, typeBytes.Length);
                var crc = BitConverter.GetBytes(Crc32(crcData));
                if (BitConverter.IsLittleEndian) Array.Reverse(crc);
                png.Write(crc);
            }
            var ihdr = new byte[13];
            void PutInt(int offset, int value)
            {
                var bytes = BitConverter.GetBytes(value);
                if (BitConverter.IsLittleEndian) Array.Reverse(bytes);
                bytes.CopyTo(ihdr, offset);
            }
            PutInt(0, width); PutInt(4, height);
            ihdr[8] = 8;  // bit depth
            ihdr[9] = 2;  // colour type RGB
            Chunk("IHDR", ihdr);
            Chunk("IDAT", compressed.ToArray());
            Chunk("IEND", Array.Empty<byte>());
            return png.ToArray();
        }

        private static uint Crc32(byte[] data)
        {
            var crc = 0xFFFFFFFFu;
            foreach (var b in data)
            {
                crc ^= b;
                for (var i = 0; i < 8; i++)
                    crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320u : crc >> 1;
            }
            return crc ^ 0xFFFFFFFFu;
        }

        // Give the seeded demo accounts a real profile on databases created
        // before profiles existed. Only fills accounts whose profile details
        // are still empty, so anything a user has customised is left alone.
        private static void BackfillSeedProfiles(FlowBoardDbContext context)
        {
            var changed = false;
            foreach (var seed in new[]
            {
                ("demo@gmail.com",
                 "Exploring FlowBoard \u2014 boards, live updates and team chat. This is the shared demo account, so feel free to look around!",
                 "Product Explorer", "Dhaka, Bangladesh", "#4f46e5", "#4f46e5"),
                ("sarah@gmail.com",
                 "Keeping the roadmap on track and the board tidy. Ping me in board chat for progress updates.",
                 "Project Lead", "Remote", "#be123c", "#0891b2")
            })
            {
                var user = context.Users.FirstOrDefault(u => u.Email == seed.Item1);
                if (user == null) continue;
                if (!string.IsNullOrWhiteSpace(user.Bio) ||
                    !string.IsNullOrWhiteSpace(user.JobTitle) ||
                    !string.IsNullOrWhiteSpace(user.Location))
                {
                    continue; // Already customised (or already backfilled).
                }
                user.Bio = seed.Item2;
                user.JobTitle = seed.Item3;
                user.Location = seed.Item4;
                user.AvatarColor = seed.Item5;
                user.AccentColor = seed.Item6;
                if (string.IsNullOrWhiteSpace(user.Theme)) user.Theme = "system";
                changed = true;
            }
            if (changed) context.SaveChanges();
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
