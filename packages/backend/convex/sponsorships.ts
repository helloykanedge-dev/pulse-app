import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { auth } from "./auth";

export const getDetail = query({
  args: { id: v.id("sponsorships") },
  returns: v.any(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return null;

    const sponsorship = await ctx.db.get(args.id);
    if (!sponsorship) return null;

    // Only the creator or brand on this sponsorship can see details
    if (sponsorship.creatorId !== user._id && sponsorship.brandId !== user._id) {
      return null;
    }

    // Resolve brand info
    let brandUser = null;
    if (sponsorship.brandId) {
      brandUser = await ctx.db.get(sponsorship.brandId);
    }

    // Resolve image URL
    let resolvedImageUrl = null;
    if (sponsorship.imageStorageId) {
      try {
        resolvedImageUrl = await ctx.storage.getUrl(sponsorship.imageStorageId as any);
      } catch {
        // ignore invalid storage id
      }
    }

    return {
      ...sponsorship,
      createdAt: sponsorship.createdAt ?? sponsorship._creationTime,
      resolvedBrandName: sponsorship.brandName ?? brandUser?.name ?? "Brand",
      resolvedBrandAvatar: brandUser?.image ?? null,
      resolvedImageUrl,
    };
  },
});

export const create = mutation({
  args: {
    creatorId: v.id("users"),
    offerAmount: v.number(),
    promotionType: v.string(),
    promotionMessage: v.string(),
    durationMinutes: v.number(),
    scheduledTime: v.number(),
    requestMessage: v.optional(v.string()),
    brandName: v.optional(v.string()),
    link: v.optional(v.string()),
    imageStorageId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const brandUser = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!brandUser) throw new Error("Brand user not found");

    const creator = await ctx.db.get(args.creatorId);
    if (!creator) throw new Error("Creator not found");

    const sponsorshipId = await ctx.db.insert("sponsorships", {
      brandId: brandUser._id,
      creatorId: args.creatorId,
      status: "pending",
      offerAmount: args.offerAmount,
      promotionType: args.promotionType,
      promotionMessage: args.promotionMessage,
      durationMinutes: args.durationMinutes,
      scheduledTime: args.scheduledTime,
      brandName: args.brandName ?? brandUser.name ?? "Brand",
      requestMessage: args.requestMessage,
      link: args.link,
      imageStorageId: args.imageStorageId,
      createdAt: Date.now(),
    });

    // Notify the creator about new sponsor request
    await ctx.db.insert("notifications", {
      userId: args.creatorId,
      type: "sponsor_request",
      title: "New Sponsor Request",
      body: `${args.brandName || brandUser.name || "Someone"} wants to sponsor your stream for $${(args.offerAmount / 100).toFixed(0)}`,
      isRead: false,
      createdAt: Date.now(),
      data: { sponsorshipId },
    });

    return sponsorshipId;
  },
});

export const updateStatus = mutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship) throw new Error("Sponsorship not found");

    if (sponsorship.creatorId !== user._id && sponsorship.brandId !== user._id) {
      throw new Error("Unauthorized");
    }

    await ctx.db.patch(args.sponsorshipId, { status: args.status });

    // If approved, create notification for brand
    if (args.status === "approved") {
      await ctx.db.insert("notifications", {
        userId: sponsorship.brandId,
        type: "sponsorship_approved",
        title: "Sponsorship Approved",
        body: `Your sponsorship request to ${user.name ?? "Creator"} has been approved!`,
        isRead: false,
        createdAt: Date.now(),
        data: { sponsorshipId: args.sponsorshipId },
      });
    } else if (args.status === "declined") {
      await ctx.db.insert("notifications", {
        userId: sponsorship.brandId,
        type: "sponsorship_declined",
        title: "Sponsorship Declined",
        body: `Your sponsorship request to ${user.name ?? "Creator"} was declined.`,
        isRead: false,
        createdAt: Date.now(),
        data: { sponsorshipId: args.sponsorshipId },
      });
    }
  },
});

export const listForCreator = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return [];

    const sponsorships = await ctx.db
      .query("sponsorships")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .order("desc")
      .collect();

    const minOffer = user.minBrandOffer ?? 0;

    // Resolve brand info and image URLs
    const enriched = await Promise.all(
      sponsorships.map(async (s) => {
        let brandUser = null;
        if (s.brandId) {
          brandUser = await ctx.db.get(s.brandId);
        }
        let imageUrl = null;
        if (s.imageStorageId) {
          try {
            imageUrl = await ctx.storage.getUrl(s.imageStorageId as any);
          } catch {
            // ignore invalid storage id
          }
        }
        return {
          ...s,
          belowMinimum: minOffer > 0 && (s.offerAmount ?? 0) < minOffer,
          creatorMinOffer: minOffer,
          resolvedBrandName: s.brandName ?? brandUser?.name ?? "Brand",
          resolvedBrandAvatar: brandUser?.image ?? null,
          resolvedImageUrl: imageUrl,
        };
      })
    );

    return enriched;
  },
});

export const listBrand = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return [];

    const sponsorships = await ctx.db
      .query("sponsorships")
      .withIndex("by_brand", (q) => q.eq("brandId", user._id))
      .collect();

    return sponsorships;
  },
});

// Alias for listBrand
export const listForBrand = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return [];

    const sponsorships = await ctx.db
      .query("sponsorships")
      .withIndex("by_brand", (q) => q.eq("brandId", user._id))
      .collect();

    return sponsorships;
  },
});

// Creator approves → auto-activate on stream + capture payment
export const respond = mutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
    status: v.union(v.literal("approved"), v.literal("declined"), v.literal("countered")),
    counterOfferAmount: v.optional(v.number()),
    counterOfferDuration: v.optional(v.number()),
    counterOfferMessage: v.optional(v.string()),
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

    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship) throw new Error("Sponsorship not found");
    if (sponsorship.creatorId !== user._id) throw new Error("Not authorized");
    if (sponsorship.status !== "pending") throw new Error("Sponsorship already responded to");

    if (args.status === "countered") {
      await ctx.db.patch(args.sponsorshipId, {
        status: "countered",
        counterOfferAmount: args.counterOfferAmount,
        counterOfferDuration: args.counterOfferDuration,
        counterOfferMessage: args.counterOfferMessage,
      });

      // Notify brand about counter offer
      await ctx.db.insert("notifications", {
        userId: sponsorship.brandId,
        type: "sponsorship_countered",
        title: "Counter Offer Received",
        body: `${user.name ?? "Creator"} sent a counter offer of $${((args.counterOfferAmount ?? 0) / 100).toFixed(0)}`,
        isRead: false,
        createdAt: Date.now(),
        data: { sponsorshipId: args.sponsorshipId },
      });

      return null;
    }

    await ctx.db.patch(args.sponsorshipId, { status: args.status });

    if (args.status === "approved") {
      // Notify brand about approval
      await ctx.db.insert("notifications", {
        userId: sponsorship.brandId,
        type: "sponsorship_approved",
        title: "Sponsorship Approved!",
        body: `${user.name ?? "Creator"} approved your sponsorship request!`,
        isRead: false,
        createdAt: Date.now(),
        data: { sponsorshipId: args.sponsorshipId },
      });

      // Find the creator's current live stream
      const liveStream = await ctx.db
        .query("streams")
        .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
        .order("desc")
        .first();

      if (liveStream && liveStream.status === "live") {
        // 1. Capture payment
        await ctx.scheduler.runAfter(0, internal.promotions.capturePayment, {
          sponsorshipId: args.sponsorshipId,
        });

        // 2. Activate the promotion on the live stream immediately
        await ctx.scheduler.runAfter(0, internal.promotions.activatePromotion, {
          sponsorshipId: args.sponsorshipId,
          streamId: liveStream._id,
        });
      } else {
        // No live stream — mark as approved, will activate when they go live
        // Payment captured when it activates
      }
    }

    return null;
  },
});

// Brand accepts a creator's counter-offer → triggers activation
export const brandAcceptCounter = mutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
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

    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship) throw new Error("Sponsorship not found");
    if (sponsorship.brandId !== user._id) throw new Error("Not authorized");
    if (sponsorship.status !== "countered") throw new Error("Sponsorship is not in countered state");

    // Accept the counter-offer: update amount/duration to counter values
    const finalAmount = sponsorship.counterOfferAmount ?? sponsorship.offerAmount ?? 0;
    const finalDuration = sponsorship.counterOfferDuration ?? sponsorship.durationMinutes;

    await ctx.db.patch(args.sponsorshipId, {
      status: "approved",
      offerAmount: finalAmount,
      durationMinutes: finalDuration,
    });

    // Notify creator
    await ctx.db.insert("notifications", {
      userId: sponsorship.creatorId,
      type: "counter_accepted",
      title: "Counter Offer Accepted! 🎉",
      body: `${user.name ?? "Brand"} accepted your counter offer of $${(finalAmount / 100).toFixed(0)}!`,
      isRead: false,
      createdAt: Date.now(),
      data: { sponsorshipId: args.sponsorshipId },
    });

    // If creator is currently live, activate immediately
    if (sponsorship.creatorId) {
      const liveStream = await ctx.db
        .query("streams")
        .withIndex("by_creator", (q) => q.eq("creatorId", sponsorship.creatorId!))
        .order("desc")
        .first();

      if (liveStream && liveStream.status === "live") {
        await ctx.scheduler.runAfter(0, internal.promotions.capturePayment, {
          sponsorshipId: args.sponsorshipId,
        });
        await ctx.scheduler.runAfter(0, internal.promotions.activatePromotion, {
          sponsorshipId: args.sponsorshipId,
          streamId: liveStream._id,
        });
      }
    }

    return null;
  },
});

export const get = query({
  args: { id: v.id("sponsorships") },
  returns: v.any(),
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});
