import { query, mutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { ADMIN_EMAILS } from "./planConfig";

// ── Admin: Wipe all test data (streams, messages, viewers, tips, follows, subs, etc.) ──
export const adminWipeTestData = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Unauthorized");

    // Delete all streams
    const streams = await ctx.db.query("streams").collect();
    for (const s of streams) await ctx.db.delete(s._id);

    // Delete all messages
    const messages = await ctx.db.query("messages").collect();
    for (const m of messages) await ctx.db.delete(m._id);

    // Delete all stream viewers
    const viewers = await ctx.db.query("streamViewers").collect();
    for (const v of viewers) await ctx.db.delete(v._id);

    // Delete all tips
    const tips = await ctx.db.query("tips").collect();
    for (const t of tips) await ctx.db.delete(t._id);

    // Delete all follows
    const follows = await ctx.db.query("follows").collect();
    for (const f of follows) await ctx.db.delete(f._id);

    // Delete all subscriptions
    const subs = await ctx.db.query("subscriptions").collect();
    for (const s of subs) await ctx.db.delete(s._id);

    // Delete all clips
    const clips = await ctx.db.query("clips").collect();
    for (const c of clips) await ctx.db.delete(c._id);

    // Delete all sponsorships
    const sponsorships = await ctx.db.query("sponsorships").collect();
    for (const s of sponsorships) await ctx.db.delete(s._id);

    // Delete all active promotions
    const promos = await ctx.db.query("activePromotions").collect();
    for (const p of promos) await ctx.db.delete(p._id);

    // Delete all promotion requests
    const promoReqs = await ctx.db.query("promotionRequests").collect();
    for (const r of promoReqs) await ctx.db.delete(r._id);

    // Delete all reports
    const reports = await ctx.db.query("reports").collect();
    for (const r of reports) await ctx.db.delete(r._id);

    // Delete all blocks
    const blocks = await ctx.db.query("blocks").collect();
    for (const b of blocks) await ctx.db.delete(b._id);

    // Delete all notifications
    const notifications = await ctx.db.query("notifications").collect();
    for (const n of notifications) await ctx.db.delete(n._id);

    // Delete all stream reminders
    const reminders = await ctx.db.query("streamReminders").collect();
    for (const r of reminders) await ctx.db.delete(r._id);

    // Delete all meme words
    const memes = await ctx.db.query("memeWords").collect();
    for (const m of memes) await ctx.db.delete(m._id);

    // Delete ALL users (so fresh accounts can be created)
    const users = await ctx.db.query("users").collect();
    for (const u of users) await ctx.db.delete(u._id);

    return null;
  },
});

export const getByAuthId = query({
  args: { authId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", args.authId))
      .unique();
    
    if (!user) return null;
    return {
      ...user,
      name: user.name ?? "User",
    };
  },
});

export const getUserByAuthId = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();
  },
});

export const get = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) return null;
    return {
      ...user,
      name: user.name ?? "User",
    };
  },
});

export const getInternal = internalQuery({
  args: { id: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const getPublic = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.userId);
  },
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    try {
      const identity = await auth.getAuthUser(ctx);
      if (!identity) return null;
      
      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity._id))
        .unique();
        
      if (!user) return null;

      const email = user.email ?? "";
      const role = ADMIN_EMAILS.includes(email.toLowerCase()) ? "admin" : (user.role ?? "user");

      return {
        ...user,
        name: user.name ?? "User",
        email,
        role,
      };
    } catch (error) {
      return null;
    }
  },
});

// Alias for getCurrentUser
export const getMe = query({
  args: {},
  handler: async (ctx) => {
    try {
      const identity = await auth.getAuthUser(ctx);
      if (!identity) return null;

      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity._id))
        .unique();
        
      if (!user) return null;

      const email = user.email ?? "";
      const role = ADMIN_EMAILS.includes(email.toLowerCase()) ? "admin" : (user.role ?? "user");

      return {
        ...user,
        name: user.name ?? "User",
        email,
        role,
      };
    } catch (error) {
      return null;
    }
  },
});

export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    username: v.optional(v.string()),
    bio: v.optional(v.string()),
    image: v.optional(v.string()),
    subscriptionPrice: v.optional(v.number()),
    minBrandOffer: v.optional(v.number()),
    acceptsBrandPlacements: v.optional(v.boolean()),
    tipGoal: v.optional(v.number()),
    subscriberGoal: v.optional(v.number()),
    socialLinks: v.optional(
      v.object({
        instagram: v.optional(v.string()),
        tiktok: v.optional(v.string()),
        twitter: v.optional(v.string()),
        youtube: v.optional(v.string()),
        website: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    // Validate username uniqueness if changed
    if (args.username && args.username !== user.username) {
      const newUsername = args.username;
      const existing = await ctx.db
        .query("users")
        .withIndex("by_username", (q) => q.eq("username", newUsername))
        .unique();
      if (existing) throw new Error("Username is already taken");
    }

    await ctx.db.patch(user._id, {
      name: args.name,
      username: args.username,
      bio: args.bio,
      image: args.image,
      minBrandOffer: args.minBrandOffer,
      acceptsBrandPlacements: args.acceptsBrandPlacements,
      socialLinks: args.socialLinks,
    });
  },
});

export const acceptTerms = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    await ctx.db.patch(user._id, {
      acceptedTermsAt: Date.now(),
      acceptedGuidelinesAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    name: v.optional(v.string()),
    bio: v.optional(v.string()),
    profileImageUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const updates: Record<string, string> = {};
    if (args.name) updates.name = args.name;
    if (args.bio) updates.bio = args.bio;

    await ctx.db.patch(user._id, updates);
  },
});

export const checkEligibility = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recentStreams = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .filter((q) => q.gte(q.field("startedAt"), oneWeekAgo))
      .collect();

    if (recentStreams.length >= 3) {
      await ctx.db.patch(user._id, { isBrandEligible: true });
      return true;
    }
    return false;
  },
});

export const listCreators = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "creator"))
      .collect();
  },
});

export const listBrandEligible = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("users")
      .withIndex("by_isBrandEligible", (q) => q.eq("isBrandEligible", true))
      .collect();
  },
});

export const becomeCreator = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");
    if (user.role === "creator" || user.role === "admin") {
      return null;
    }

    // Cannot self-activate — must apply and be approved
    if (user.creatorApplicationStatus !== "approved") {
      throw new Error("Creator application must be approved first. Please apply via the creator application form.");
    }

    await ctx.db.patch(user._id, {
      role: "creator",
      creatorTier: "starter",
      isCreatorRequestPending: false,
    });

    return null;
  },
});

export const requestCreatorAccess = mutation({
  args: {
    socials: v.object({
      instagram: v.optional(v.string()),
      tiktok: v.optional(v.string()),
      twitter: v.optional(v.string()),
      youtube: v.optional(v.string()),
    }),
    note: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");
    if (user.role === "creator" || user.role === "admin") {
      return null;
    }

    // Require at least 1 social account
    const hasAnySocial = args.socials.instagram || args.socials.tiktok || args.socials.twitter || args.socials.youtube;
    if (!hasAnySocial) {
      throw new Error("You must link at least 1 social account to apply.");
    }

    await ctx.db.patch(user._id, {
      isCreatorRequestPending: true,
      creatorApplicationStatus: "pending",
      creatorApplicationDate: Date.now(),
      creatorApplicationSocials: args.socials,
      creatorApplicationNote: args.note || undefined,
    });

    return null;
  },
});

// Admin: reject creator application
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
    return null;
  },
});

// Stream safety check: returns warnings for the creator
export const getStreamSafetyStatus = query({
  args: { streamId: v.id("streams") },
  returns: v.any(),
  handler: async (ctx, args) => {
    const stream = await ctx.db.get(args.streamId);
    if (!stream) return null;

    const warnings: Array<string> = [];
    let suggestEnd = false;

    // Check stream duration
    if (stream.startedAt && stream.status === "live") {
      const durationMinutes = (Date.now() - (stream.startedAt as number)) / (1000 * 60);

      // Warning if stream exceeds 4 hours
      if (durationMinutes > 240) {
        warnings.push("Your stream has been running for over 4 hours. Consider taking a break.");
      }

      // Check viewer count — if no viewers for extended time
      const viewers = await ctx.db
        .query("streamViewers")
        .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
        .collect();

      const recentViewers = viewers.filter(
        (v: any) => Date.now() - (v.lastHeartbeat as number) < 2 * 60 * 1000
      );

      if (durationMinutes > 10 && recentViewers.length === 0) {
        suggestEnd = true;
        warnings.push("No viewers detected for over 10 minutes. You may want to end the stream.");
      }

      // Long stream with few viewers
      if (durationMinutes > 120 && recentViewers.length < 2) {
        warnings.push("Low viewership for an extended period. Consider promoting your stream or ending it.");
      }
    }

    return {
      warnings,
      suggestEnd,
      durationMinutes: stream.startedAt && stream.status === "live"
        ? Math.floor((Date.now() - (stream.startedAt as number)) / (1000 * 60))
        : 0,
    };
  },
});

// Check creator daily stream limits
export const getCreatorStreamLimits = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return null;

    const today = new Date().toISOString().split("T")[0];
    const usedToday = user.dailyStreamMinutesDate === today ? (user.dailyStreamMinutesUsed || 0) : 0;
    const tier = user.creatorTier || "starter";
    const maxMinutes = user.maxDailyStreamMinutes || (tier === "starter" ? 120 : tier === "approved" ? 480 : 1440);

    return {
      tier,
      usedMinutes: usedToday,
      maxMinutes,
      remainingMinutes: Math.max(0, maxMinutes - usedToday),
      canStream: usedToday < maxMinutes,
    };
  },
});

export const deleteAccount = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    // Delete all follows (follower or followed)
    const followerFollows = await ctx.db.query("follows").withIndex("by_follower", (q) => q.eq("followerId", user._id)).collect();
    for (const f of followerFollows) await ctx.db.delete(f._id);
    const creatorFollows = await ctx.db.query("follows").withIndex("by_creator", (q) => q.eq("creatorId", user._id)).collect();
    for (const f of creatorFollows) await ctx.db.delete(f._id);

    // Delete subscriptions
    const subs = await ctx.db.query("subscriptions").withIndex("by_subscriber", (q) => q.eq("subscriberId", user._id)).collect();
    for (const s of subs) await ctx.db.delete(s._id);
    const creatorSubs = await ctx.db.query("subscriptions").withIndex("by_creator", (q) => q.eq("creatorId", user._id)).collect();
    for (const s of creatorSubs) await ctx.db.delete(s._id);

    // Delete reports and blocks
    const reports = await ctx.db.query("reports").withIndex("by_reporter", (q) => q.eq("reporterId", user._id)).collect();
    for (const r of reports) await ctx.db.delete(r._id);
    const blocks = await ctx.db.query("blocks").withIndex("by_blocker", (q) => q.eq("blockerId", user._id)).collect();
    for (const b of blocks) await ctx.db.delete(b._id);

    // Delete notifications
    const notifs = await ctx.db.query("notifications").withIndex("by_user", (q) => q.eq("userId", user._id)).collect();
    for (const n of notifs) await ctx.db.delete(n._id);

    // Delete tips
    const tips = await ctx.db.query("tips").withIndex("by_creator", (q) => q.eq("creatorId", user._id)).collect();
    for (const t of tips) await ctx.db.delete(t._id);

    // Delete the user
    await ctx.db.delete(user._id);
    return null;
  },
});

export const reportUser = mutation({
  args: {
    reportedUserId: v.id("users"),
    reason: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const reporter = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!reporter) throw new Error("User not found");

    await ctx.db.insert("reports", {
      reporterId: reporter._id,
      reportedUserId: args.reportedUserId,
      reason: args.reason,
      description: args.description,
      status: "pending",
      createdAt: Date.now(),
    });
  },
});

export const blockUser = mutation({
  args: { blockedUserId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const blocker = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!blocker) throw new Error("User not found");

    await ctx.db.insert("blocks", {
      blockerId: blocker._id,
      blockedUserId: args.blockedUserId,
      createdAt: Date.now(),
    });
  },
});

export const setSubscriberGoal = mutation({
  args: { goal: v.number() },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    await ctx.db.patch(user._id, { subscriberGoal: args.goal });
  },
});

export const setTipGoal = mutation({
  args: { goal: v.number() },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    await ctx.db.patch(user._id, { tipGoal: args.goal });
  },
});

export const registerPushToken = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return;

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return;

    await ctx.db.patch(user._id, { pushToken: args.token });
  },
});

export const setMinBrandOffer = mutation({
  args: { amount: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    await ctx.db.patch(user._id, { minBrandOffer: args.amount });
    return null;
  },
});

export const adminToggleVerified = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Unauthorized");

    const user = await ctx.db.get(args.userId);
    if (!user) throw new Error("User not found");

    await ctx.db.patch(args.userId, { isVerified: !user.isVerified });
  },
});

export const adminToggleBrandEligible = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const admin = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!admin || admin.role !== "admin") throw new Error("Unauthorized");

    const user = await ctx.db.get(args.userId);
    if (!user) throw new Error("User not found");

    await ctx.db.patch(args.userId, { isBrandEligible: !user.isBrandEligible });
  },
});

export const searchCreators = query({
  args: { searchTerm: v.string() },
  handler: async (ctx, args) => {
    const term = args.searchTerm.toLowerCase();
    if (term.length === 0) return [];

    const creators = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "creator"))
      .collect();

    return creators.filter((c) => {
      const name = (c.name || "").toLowerCase();
      const username = (c.username || "").toLowerCase();
      return name.includes(term) || username.includes(term);
    }).slice(0, 20);
  },
});

// ✅ FIXED: getEarnings now returns all fields the UI expects, with safe 0 defaults
export const getEarnings = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return null;

    const user = await ctx.db.get(args.userId);
    if (!user) return null;
    
    // Ensure the requesting user is the owner
    const requestingUser = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
      
    if (!requestingUser || requestingUser._id !== args.userId) return null;

    // Get all tips for this creator
    const tips = await ctx.db
      .query("tips")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.userId))
      .collect();

    // Get all sponsorships (completed/approved/paid)
    const sponsorships = await ctx.db
      .query("sponsorships")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.userId))
      .collect();

    // Get active subscriptions
    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.userId))
      .collect();

    // Safe tip totals
    const totalTips = tips.reduce((sum, tip) => sum + (tip.amount ?? 0), 0);

    // Safe sponsorship totals (approved or paid_out)
    const totalSponsorships = sponsorships
      .filter((s) => s.status === "approved" || s.paymentStatus === "paid_out" || s.paymentStatus === "captured")
      .reduce((sum, s) => sum + (s.creatorPayout ?? s.offerAmount ?? 0), 0);

    // Active subscribers count
    const activeSubscriptions = subs.filter(
      (s) => s.status === "active" && (s.expiresAt ?? 0) > Date.now()
    ).length;

    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const oneWeek = 7 * oneDay;
    const oneMonth = 30 * oneDay;

    let today = 0;
    let week = 0;
    let month = 0;

    for (const tip of tips) {
      const amount = tip.amount ?? 0;
      const createdAt = tip.createdAt ?? 0;
      
      if (now - createdAt < oneDay) today += amount;
      if (now - createdAt < oneWeek) week += amount;
      if (now - createdAt < oneMonth) month += amount;
    }

    // Add sponsorship earnings to period totals
    for (const s of sponsorships) {
      if (s.status !== "approved" && s.paymentStatus !== "paid_out" && s.paymentStatus !== "captured") continue;
      const amount = s.creatorPayout ?? s.offerAmount ?? 0;
      const createdAt = s.createdAt ?? 0;
      
      if (now - createdAt < oneDay) today += amount;
      if (now - createdAt < oneWeek) week += amount;
      if (now - createdAt < oneMonth) month += amount;
    }

    // Pending payout = total earned but not yet paid out
    const pendingPayout = totalTips + totalSponsorships;

    return {
      totalTips,
      totalSponsorships,
      activeSubscriptions,
      pendingPayout,
      today,
      week,
      month,
    };
  },
});
