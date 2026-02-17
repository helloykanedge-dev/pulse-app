import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { internal } from "./_generated/api";

export const runMigrations = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    await ctx.runMutation(internal.migrations.backfillRequiredFields, {});
    return "Migrations started";
  },
});

export const approveCreator = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    await ctx.db.patch(args.userId, {
      role: "creator",
      isCreatorRequestPending: false,
      creatorApplicationStatus: "approved",
      creatorTier: "approved",
    });
  },
});

export const assignBrandEligible = mutation({
  args: { userId: v.id("users"), isEligible: v.boolean() },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    await ctx.db.patch(args.userId, { isBrandEligible: args.isEligible });
  },
});

export const toggleFeatured = mutation({
  args: { userId: v.id("users"), isFeatured: v.boolean() },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    await ctx.db.patch(args.userId, { isFeatured: args.isFeatured });
  },
});

export const toggleVerified = mutation({
  args: { userId: v.id("users"), isVerified: v.boolean() },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    await ctx.db.patch(args.userId, { isVerified: args.isVerified });
  },
});

export const listCreators = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") return [];

    return await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "creator"))
      .collect();
  },
});

export const listCreatorRequests = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") return [];

    return await ctx.db
      .query("users")
      .withIndex("by_isCreatorRequestPending", (q) => q.eq("isCreatorRequestPending", true))
      .collect();
  },
});

// Admin: Get all pending creator applications
export const getPendingApplications = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") return [];

    const pending = await ctx.db
      .query("users")
      .withIndex("by_creatorApplicationStatus", (q) => q.eq("creatorApplicationStatus", "pending"))
      .collect();

    return pending.map((u) => ({
      _id: u._id,
      name: u.name || "Unknown",
      email: u.email || "",
      image: u.image || null,
      username: u.username || null,
      creatorApplicationDate: u.creatorApplicationDate || null,
      creatorApplicationSocials: u.creatorApplicationSocials || {},
      creatorApplicationNote: u.creatorApplicationNote || null,
    }));
  },
});

// Admin: Approve a creator application
export const approveCreatorApplication = mutation({
  args: { userId: v.id("users"), tier: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    const tier = args.tier || "starter";
    const maxMinutes = tier === "starter" ? 120 : tier === "approved" ? 480 : 1440;

    await ctx.db.patch(args.userId, {
      role: "creator",
      isCreatorApproved: true,
      creatorApplicationStatus: "approved",
      isCreatorRequestPending: false,
      creatorTier: tier,
      maxDailyStreamMinutes: maxMinutes,
    });

    // Notify the creator
    await ctx.db.insert("notifications", {
      userId: args.userId,
      type: "creator_approved",
      title: "🎉 Creator Application Approved!",
      body: "Welcome to Pulse! You can now go live and start streaming.",
      isRead: false,
      createdAt: Date.now(),
    });

    return null;
  },
});

// Admin: Reject a creator application
export const rejectCreatorApplication = mutation({
  args: { userId: v.id("users"), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    await ctx.db.patch(args.userId, {
      isCreatorRequestPending: false,
      creatorApplicationStatus: "rejected",
      creatorApplicationNote: args.reason || "Application not approved at this time.",
    });

    await ctx.db.insert("notifications", {
      userId: args.userId,
      type: "creator_rejected",
      title: "Creator Application Update",
      body: args.reason || "Your application was not approved. You may reapply after making improvements.",
      isRead: false,
      createdAt: Date.now(),
    });

    return null;
  },
});

// Admin: Upgrade creator tier
export const upgradeCreatorTier = mutation({
  args: { userId: v.id("users"), tier: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Not authorized");

    const maxMinutes = args.tier === "starter" ? 120 : args.tier === "approved" ? 480 : 1440;

    await ctx.db.patch(args.userId, {
      creatorTier: args.tier,
      maxDailyStreamMinutes: maxMinutes,
    });

    return null;
  },
});
