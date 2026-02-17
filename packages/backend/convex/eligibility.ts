import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { internal } from "./_generated/api";

// Default eligibility config
const DEFAULT_CONFIG = {
  minFollowers: 100,
  minLiveMinutesLast30d: 300,
  profileCompleteRequired: true,
  noActiveStrikesRequired: true,
  payoutSetupRequired: false,
  minAccountAgeDays: 7,
  minStreamsLast30d: 2,
  minStreamsEnabled: false,
};

// Get or create eligibility config
export const getConfig = query({
  args: {},
  handler: async (ctx) => {
    const configs = await ctx.db.query("eligibilityConfig").collect();
    if (configs.length > 0) return configs[0];
    return DEFAULT_CONFIG;
  },
});

// Admin: update eligibility config
export const updateConfig = mutation({
  args: {
    minFollowers: v.optional(v.number()),
    minLiveMinutesLast30d: v.optional(v.number()),
    profileCompleteRequired: v.optional(v.boolean()),
    noActiveStrikesRequired: v.optional(v.boolean()),
    payoutSetupRequired: v.optional(v.boolean()),
    minAccountAgeDays: v.optional(v.number()),
    minStreamsLast30d: v.optional(v.number()),
    minStreamsEnabled: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!user || user.role !== "admin") throw new Error("Unauthorized");

    const configs = await ctx.db.query("eligibilityConfig").collect();
    if (configs.length > 0) {
      await ctx.db.patch(configs[0]._id, { ...args });
    } else {
      await ctx.db.insert("eligibilityConfig", {
        minFollowers: args.minFollowers ?? DEFAULT_CONFIG.minFollowers,
        minLiveMinutesLast30d: args.minLiveMinutesLast30d ?? DEFAULT_CONFIG.minLiveMinutesLast30d,
        profileCompleteRequired: args.profileCompleteRequired ?? DEFAULT_CONFIG.profileCompleteRequired,
        noActiveStrikesRequired: args.noActiveStrikesRequired ?? DEFAULT_CONFIG.noActiveStrikesRequired,
        payoutSetupRequired: args.payoutSetupRequired ?? DEFAULT_CONFIG.payoutSetupRequired,
        minAccountAgeDays: args.minAccountAgeDays ?? DEFAULT_CONFIG.minAccountAgeDays,
        minStreamsLast30d: args.minStreamsLast30d ?? DEFAULT_CONFIG.minStreamsLast30d,
        minStreamsEnabled: args.minStreamsEnabled ?? DEFAULT_CONFIG.minStreamsEnabled,
      });
    }
    return null;
  },
});

// Evaluate a creator's eligibility
export const evaluate = mutation({
  args: { creatorId: v.optional(v.id("users")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    let creator;
    if (args.creatorId) {
      creator = await ctx.db.get(args.creatorId);
    } else {
      creator = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    }
    if (!creator) throw new Error("Creator not found");

    // If suspended, don't re-evaluate
    if (creator.brandEligibilityStatus === "SUSPENDED") return null;

    // Load config
    const configs = await ctx.db.query("eligibilityConfig").collect();
    const config = configs.length > 0 ? configs[0] : DEFAULT_CONFIG;

    // Check followers
    const followersOk = (creator.followersCount ?? 0) >= config.minFollowers;

    // Check profile completeness
    const hasAvatar = !!(creator.image);
    const hasBio = !!(creator.bio && creator.bio.length >= 10);
    const hasCategory = false; // We don't store a top-level category on user, so check streams
    const hasUsername = !!(creator.username);
    const profileOk = !config.profileCompleteRequired || (hasAvatar && hasBio && hasUsername);

    // Check strikes
    const strikesOk = !config.noActiveStrikesRequired || (creator.strikesActiveCount ?? 0) === 0;

    // Check payout
    const payoutOk = !config.payoutSetupRequired || (creator.payoutSetupComplete === true);

    // Check account age
    const createdAt = typeof creator.createdAt === "number" ? creator.createdAt : (creator._creationTime ?? Date.now());
    const ageDays = (Date.now() - createdAt) / (1000 * 60 * 60 * 24);
    const accountAgeOk = ageDays >= config.minAccountAgeDays;

    // Check live minutes (last 30 days)
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recentStreams = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q) => q.eq("creatorId", creator!._id))
      .collect();

    const recentEnded = recentStreams.filter(
      (s) => s.status === "ended" && (s.startedAt ?? 0) > thirtyDaysAgo
    );
    const totalMinutes = recentEnded.reduce((sum, s) => {
      if (s.startedAt && s.endedAt) {
        return sum + (s.endedAt - s.startedAt) / 60000;
      }
      return sum + (s.durationMinutes ?? 0);
    }, 0);
    const liveMinutesOk = totalMinutes >= config.minLiveMinutesLast30d;

    // Check stream count
    const streamsCountOk = !config.minStreamsEnabled || recentEnded.length >= (config.minStreamsLast30d ?? 2);

    // Determine status
    const allChecks = followersOk && liveMinutesOk && profileOk && strikesOk && payoutOk && accountAgeOk && streamsCountOk;
    const anyCheckPassed = followersOk || liveMinutesOk || profileOk || strikesOk || payoutOk || accountAgeOk;
    const status = allChecks ? "ELIGIBLE" : anyCheckPassed ? "IN_PROGRESS" : "NOT_ELIGIBLE";

    await ctx.db.patch(creator._id, {
      brandEligibilityStatus: status,
      brandEligibilityChecks: {
        followersOk,
        liveMinutesOk,
        profileOk,
        strikesOk,
        payoutOk,
        accountAgeOk,
        streamsCountOk,
      },
      brandEligibilityUpdatedAt: Date.now(),
      isBrandEligible: status === "ELIGIBLE",
      totalLiveMinutes30d: Math.round(totalMinutes),
      streamsCount30d: recentEnded.length,
    });

    return null;
  },
});

// Get current user's eligibility details
export const getMyEligibility = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return null;
    const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!user) return null;

    const configs = await ctx.db.query("eligibilityConfig").collect();
    const config = configs.length > 0 ? configs[0] : DEFAULT_CONFIG;

    return {
      status: user.brandEligibilityStatus ?? "NOT_ELIGIBLE",
      checks: user.brandEligibilityChecks ?? {
        followersOk: false,
        liveMinutesOk: false,
        profileOk: false,
        strikesOk: true,
        payoutOk: !config.payoutSetupRequired,
        accountAgeOk: false,
        streamsCountOk: !config.minStreamsEnabled,
      },
      updatedAt: user.brandEligibilityUpdatedAt,
      allowBrandContact: user.allowBrandContact ?? true,
      suspendedReason: user.suspendedReason,
      // Current values for display
      currentFollowers: user.followersCount ?? 0,
      currentMinutes: user.totalLiveMinutes30d ?? 0,
      currentStreams: user.streamsCount30d ?? 0,
      hasAvatar: !!(user.image),
      hasBio: !!(user.bio && user.bio.length >= 10),
      hasUsername: !!(user.username),
      payoutSetup: user.payoutSetupComplete ?? false,
      // Targets
      config: {
        minFollowers: config.minFollowers,
        minLiveMinutesLast30d: config.minLiveMinutesLast30d,
        profileCompleteRequired: config.profileCompleteRequired,
        payoutSetupRequired: config.payoutSetupRequired,
        minAccountAgeDays: config.minAccountAgeDays,
        minStreamsLast30d: config.minStreamsLast30d ?? 2,
        minStreamsEnabled: config.minStreamsEnabled ?? false,
      },
    };
  },
});

// Toggle allow brand contact
export const toggleBrandContact = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!user) throw new Error("User not found");
    await ctx.db.patch(user._id, { allowBrandContact: !(user.allowBrandContact ?? true) });
    return null;
  },
});

// Admin: suspend/unsuspend a creator
export const adminSuspend = mutation({
  args: { creatorId: v.id("users"), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const admin = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!admin || admin.role !== "admin") throw new Error("Unauthorized");

    await ctx.db.patch(args.creatorId, {
      brandEligibilityStatus: "SUSPENDED",
      isBrandEligible: false,
      suspendedReason: args.reason ?? "Policy violation",
      brandEligibilityUpdatedAt: Date.now(),
    });
    return null;
  },
});

export const adminUnsuspend = mutation({
  args: { creatorId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const admin = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!admin || admin.role !== "admin") throw new Error("Unauthorized");

    await ctx.db.patch(args.creatorId, {
      brandEligibilityStatus: "NOT_ELIGIBLE",
      suspendedReason: undefined,
      brandEligibilityUpdatedAt: Date.now(),
    });
    return null;
  },
});

// Brand discovery: only eligible creators
export const discoverEligibleCreators = query({
  args: {
    category: v.optional(v.string()),
    minFollowers: v.optional(v.number()),
    maxFollowers: v.optional(v.number()),
    liveOnly: v.optional(v.boolean()),
    sortBy: v.optional(v.string()), // "followers" | "viewers" | "active"
  },
  handler: async (ctx, args) => {
    const eligible = await ctx.db
      .query("users")
      .withIndex("by_brandEligibilityStatus", (q) => q.eq("brandEligibilityStatus", "ELIGIBLE"))
      .collect();

    // Filter by brand contact preference
    let filtered = eligible.filter((u) => u.allowBrandContact !== false);

    // Filter by follower range
    if (args.minFollowers) {
      filtered = filtered.filter((u) => (u.followersCount ?? 0) >= args.minFollowers!);
    }
    if (args.maxFollowers) {
      filtered = filtered.filter((u) => (u.followersCount ?? 0) <= args.maxFollowers!);
    }

    // Check if live
    if (args.liveOnly) {
      const liveStreams = await ctx.db.query("streams").withIndex("by_status", (q) => q.eq("status", "live")).collect();
      const liveCreatorIds = new Set(liveStreams.map((s) => s.creatorId).filter(Boolean));
      filtered = filtered.filter((u) => liveCreatorIds.has(u._id));
    }

    // Sort
    if (args.sortBy === "followers") {
      filtered.sort((a, b) => (b.followersCount ?? 0) - (a.followersCount ?? 0));
    } else if (args.sortBy === "viewers") {
      filtered.sort((a, b) => (b.avgConcurrentViewers30d ?? 0) - (a.avgConcurrentViewers30d ?? 0));
    } else if (args.sortBy === "active") {
      filtered.sort((a, b) => (b.streamsCount30d ?? 0) - (a.streamsCount30d ?? 0));
    } else {
      // Default: mix of followers + recent activity
      filtered.sort((a, b) => {
        const scoreA = (a.followersCount ?? 0) + (a.streamsCount30d ?? 0) * 50;
        const scoreB = (b.followersCount ?? 0) + (b.streamsCount30d ?? 0) * 50;
        return scoreB - scoreA;
      });
    }

    return filtered.slice(0, 50).map((u) => ({
      _id: u._id,
      name: u.name,
      username: u.username,
      image: u.image,
      bio: u.bio,
      followersCount: u.followersCount ?? 0,
      avgViewers: u.avgConcurrentViewers30d ?? 0,
      totalMinutes: u.totalLiveMinutes30d ?? 0,
      streamsCount: u.streamsCount30d ?? 0,
      isVerified: u.isVerified,
      isBrandEligible: true,
      minBrandOffer: u.minBrandOffer ?? 0,
    }));
  },
});
