using Microsoft.EntityFrameworkCore;
using FlowBoard.Api.Models;

namespace FlowBoard.Api.Data
{
    public class FlowBoardDbContext : DbContext
    {
        public FlowBoardDbContext(DbContextOptions<FlowBoardDbContext> options) : base(options) { }

        public DbSet<User> Users => Set<User>();
        public DbSet<Board> Boards => Set<Board>();
        public DbSet<BoardMember> BoardMembers => Set<BoardMember>();
        public DbSet<BoardList> BoardLists => Set<BoardList>();
        public DbSet<Card> Cards => Set<Card>();
        public DbSet<CardAssignee> CardAssignees => Set<CardAssignee>();
        public DbSet<Label> Labels => Set<Label>();
        public DbSet<CardLabel> CardLabels => Set<CardLabel>();
        public DbSet<ChecklistItem> ChecklistItems => Set<ChecklistItem>();
        public DbSet<Comment> Comments => Set<Comment>();
        public DbSet<Attachment> Attachments => Set<Attachment>();
        public DbSet<Activity> Activities => Set<Activity>();
        public DbSet<Notification> Notifications => Set<Notification>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<BoardMember>()
                .HasKey(bm => new { bm.BoardId, bm.UserId });

            modelBuilder.Entity<BoardMember>()
                .HasOne(bm => bm.Board)
                .WithMany(b => b.Members)
                .HasForeignKey(bm => bm.BoardId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<BoardMember>()
                .HasOne(bm => bm.User)
                .WithMany(u => u.BoardMembers)
                .HasForeignKey(bm => bm.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CardAssignee>()
                .HasKey(ca => new { ca.CardId, ca.UserId });

            modelBuilder.Entity<CardLabel>()
                .HasKey(cl => new { cl.CardId, cl.LabelId });

            modelBuilder.Entity<Board>()
                .HasOne(b => b.Owner)
                .WithMany()
                .HasForeignKey(b => b.OwnerId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
