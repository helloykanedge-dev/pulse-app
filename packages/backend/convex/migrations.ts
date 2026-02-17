import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

export const backfillRequiredFields = internalMutation({
  args: {},
  handler: async (ctx) => {
    // 1. Backfill Streams
    const streams = await ctx.db.query("streams").collect();
    for (const stream of streams) {
      const updates: any = {};
      if (!stream.title) updates.title = "Untitled Stream";
      if (!stream.status) updates.status = "ended";
      // If category is missing, schema says optional, so no need to backfill unless we want to.
      // But user said: streams.category: if missing, set "Just Chatting".
      if (!stream.category) updates.category = "Just Chatting";
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(stream._id, updates);
      }
    }

    // 2. Backfill Users
    const users = await ctx.db.query("users").collect();
    for (const user of users) {
      const updates: any = {};
      if (user.followersCount === undefined) updates.followersCount = 0;
      if (!user.role) updates.role = "user";
      if (!user.name) updates.name = "User";
      if (!user.email) updates.email = "user@example.com";
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(user._id, updates);
      }
    }

    // 3. Backfill Messages (if any exist with missing fields)
    const messages = await ctx.db.query("messages").collect();
    for (const msg of messages) {
      const updates: any = {};
      if (!msg.type) updates.type = "text";
      if (!msg.createdAt) updates.createdAt = Date.now();
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(msg._id, updates);
      }
    }

    // 4. Backfill Notifications
    const notifications = await ctx.db.query("notifications").collect();
    for (const notif of notifications) {
      const updates: any = {};
      if (notif.isRead === undefined) updates.isRead = false;
      if (!notif.createdAt) updates.createdAt = Date.now();
      if (!notif.type) updates.type = "system";
      if (!notif.title) updates.title = "Notification";
      if (!notif.body) updates.body = "You have a new notification";

      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(notif._id, updates);
      }
    }

    // 5. Backfill Subscriptions
    const subscriptions = await ctx.db.query("subscriptions").collect();
    for (const sub of subscriptions) {
      const updates: any = {};
      if (!sub.status) updates.status = "active";
      if (!sub.tier) updates.tier = "core_monthly";
      if (!sub.expiresAt) updates.expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days from now
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(sub._id, updates);
      }
    }

    // 6. Backfill Clips
    const clips = await ctx.db.query("clips").collect();
    for (const clip of clips) {
      const updates: any = {};
      if (!clip.views) updates.views = 0;
      if (!clip.createdAt) updates.createdAt = Date.now();
      if (!clip.title) updates.title = "Untitled Clip";
      // clipperId is optional in schema now, but if we want to backfill, we'd need a user ID. 
      // Skipping clipperId backfill as it's hard to guess.
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(clip._id, updates);
      }
    }

    // 7. Backfill Tips
    const tips = await ctx.db.query("tips").collect();
    for (const tip of tips) {
      const updates: any = {};
      if (!tip.amount) updates.amount = 0;
      if (!tip.createdAt) updates.createdAt = Date.now();
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(tip._id, updates);
      }
    }

    // 8. Backfill Reports
    const reports = await ctx.db.query("reports").collect();
    for (const report of reports) {
      const updates: any = {};
      if (!report.status) updates.status = "pending";
      if (!report.createdAt) updates.createdAt = Date.now();
      if (!report.reason) updates.reason = "Other";
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(report._id, updates);
      }
    }

    // 9. Backfill Blocks
    const blocks = await ctx.db.query("blocks").collect();
    for (const block of blocks) {
      const updates: any = {};
      if (!block.createdAt) updates.createdAt = Date.now();
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(block._id, updates);
      }
    }

    // 10. Backfill StreamReminders
    const reminders = await ctx.db.query("streamReminders").collect();
    for (const reminder of reminders) {
      const updates: any = {};
      if (!reminder.createdAt) updates.createdAt = Date.now();
      
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(reminder._id, updates);
      }
    }
    
    return "Migration complete";
  },
});
