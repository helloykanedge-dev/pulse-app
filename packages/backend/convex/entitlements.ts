import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// Get stream entitlements for viewer (HD gating + emote access)
export const getStreamEntitlements = query({
  args: { streamId: v.id("streams") },
  handler: async (ctx, args) => {
    const stream = await ctx.db.get(args.streamId);
    if (!stream) return null;

    let isSubscriber = false;
    let isCreator = false;
    let userId = null;

    try {
      const identity = await auth.getAuthUser(ctx);
      if (identity && stream.creatorId) {
        const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
        if (user) {
          userId = user._id;
          isCreator = user._id === stream.creatorId;
          if (!isCreator) {
            const sub = await ctx.db
              .query("subscriptions")
              .withIndex("by_subscriber_and_creator", (q) =>
                q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId!)
              )
              .unique();
            isSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
          }
        }
      }
    } catch {
      // Not authenticated
    }

    // HD gating logic
    const hdGatingOn = stream.hdSubsOnly ?? true; // Default ON
    const creator = stream.creatorId ? await ctx.db.get(stream.creatorId) : null;
    const creatorHdSetting = creator?.hdSubsOnly ?? true;
    const effectiveGating = hdGatingOn || creatorHdSetting;

    let maxQualityAllowed: string;
    if (isCreator) {
      maxQualityAllowed = "720p"; // Creator always gets max
    } else if (isSubscriber || !effectiveGating) {
      maxQualityAllowed = "720p"; // Subs or gating OFF = HD
    } else {
      maxQualityAllowed = "480p"; // Non-subs with gating ON
    }

    const availableQualities = ["360p", "480p"];
    if (maxQualityAllowed === "720p") {
      availableQualities.push("720p");
    }

    return {
      isSubscriber,
      isCreator,
      maxQualityAllowed,
      availableQualities,
      hdGatingOn: effectiveGating,
      hdLocked: !isSubscriber && !isCreator && effectiveGating,
      emoteAccess: isSubscriber || isCreator ? "full" : "free_only",
    };
  },
});

// Toggle HD subscriber gating for creator
export const toggleHdGating = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!user) throw new Error("User not found");
    await ctx.db.patch(user._id, { hdSubsOnly: !(user.hdSubsOnly ?? true) });
    return null;
  },
});

// Get subscription status for a creator (public)
export const getSubscriptionStatus = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    try {
      const identity = await auth.getAuthUser(ctx);
      if (!identity) return { isSubscriber: false, tier: null, expiresAt: null };
      const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
      if (!user) return { isSubscriber: false, tier: null, expiresAt: null };

      const sub = await ctx.db
        .query("subscriptions")
        .withIndex("by_subscriber_and_creator", (q) =>
          q.eq("subscriberId", user._id).eq("creatorId", args.creatorId)
        )
        .unique();

      if (sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now()) {
        return { isSubscriber: true, tier: sub.tier ?? "core_monthly", expiresAt: sub.expiresAt };
      }
      return { isSubscriber: false, tier: null, expiresAt: null };
    } catch {
      return { isSubscriber: false, tier: null, expiresAt: null };
    }
  },
});
