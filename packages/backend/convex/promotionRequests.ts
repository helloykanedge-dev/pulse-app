import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// Brand: send promotion request to eligible creator
export const send = mutation({
  args: {
    creatorId: v.id("users"),
    campaignName: v.string(),
    budgetMin: v.number(),
    budgetMax: v.number(),
    deliverables: v.array(v.string()),
    scheduleStart: v.optional(v.number()),
    scheduleEnd: v.optional(v.number()),
    message: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const brand = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!brand) throw new Error("User not found");

    // Verify creator is eligible
    const creator = await ctx.db.get(args.creatorId);
    if (!creator) throw new Error("Creator not found");
    if (creator.brandEligibilityStatus !== "ELIGIBLE") {
      throw new Error("Creator is not eligible for brand promotions");
    }
    if (creator.allowBrandContact === false) {
      throw new Error("Creator is not accepting brand offers");
    }

    await ctx.db.insert("promotionRequests", {
      brandId: brand._id,
      creatorId: args.creatorId,
      campaignName: args.campaignName,
      budgetMin: args.budgetMin,
      budgetMax: args.budgetMax,
      deliverables: args.deliverables,
      scheduleStart: args.scheduleStart,
      scheduleEnd: args.scheduleEnd,
      message: args.message,
      status: "SENT",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Send notification to creator
    await ctx.db.insert("notifications", {
      userId: args.creatorId,
      type: "promotion_request",
      title: "New Brand Offer",
      body: `${brand.name || "A brand"} wants to promote with you: ${args.campaignName}`,
      data: { brandId: brand._id },
      isRead: false,
      createdAt: Date.now(),
    });

    return null;
  },
});

// Creator: list incoming promotion requests
export const listForCreator = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!user) return [];

    const requests = await ctx.db
      .query("promotionRequests")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .order("desc")
      .collect();

    return Promise.all(
      requests.map(async (r) => {
        const brand = r.brandId ? await ctx.db.get(r.brandId) : null;
        return {
          ...r,
          brandName: brand?.name ?? "Unknown Brand",
          brandImage: brand?.image,
        };
      })
    );
  },
});

// Brand: list sent requests
export const listForBrand = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!user) return [];

    const requests = await ctx.db
      .query("promotionRequests")
      .withIndex("by_brand", (q) => q.eq("brandId", user._id))
      .order("desc")
      .collect();

    return Promise.all(
      requests.map(async (r) => {
        const creator = r.creatorId ? await ctx.db.get(r.creatorId) : null;
        return {
          ...r,
          creatorName: creator?.name ?? "Creator",
          creatorImage: creator?.image,
        };
      })
    );
  },
});

// Creator: accept / decline / mark viewed
export const updateStatus = mutation({
  args: {
    requestId: v.id("promotionRequests"),
    status: v.union(v.literal("VIEWED"), v.literal("ACCEPTED"), v.literal("DECLINED")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!user) throw new Error("User not found");

    const request = await ctx.db.get(args.requestId);
    if (!request) throw new Error("Request not found");
    if (request.creatorId !== user._id) throw new Error("Unauthorized");

    await ctx.db.patch(args.requestId, {
      status: args.status,
      updatedAt: Date.now(),
    });

    // Notify brand of status change
    if (args.status === "ACCEPTED" || args.status === "DECLINED") {
      if (request.brandId) {
        await ctx.db.insert("notifications", {
          userId: request.brandId,
          type: "promotion_response",
          title: args.status === "ACCEPTED" ? "Offer Accepted!" : "Offer Declined",
          body: `${user.name || "Creator"} ${args.status === "ACCEPTED" ? "accepted" : "declined"} your promotion request: ${request.campaignName}`,
          data: { requestId: args.requestId },
          isRead: false,
          createdAt: Date.now(),
        });
      }
    }

    return null;
  },
});

// Brand: shortlist a creator
export const shortlistCreator = mutation({
  args: { creatorId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const brand = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!brand) throw new Error("User not found");

    // Check if already shortlisted
    const existing = await ctx.db
      .query("brandShortlists")
      .withIndex("by_brand_and_creator", (q) => q.eq("brandId", brand._id).eq("creatorId", args.creatorId))
      .unique();

    if (existing) {
      // Toggle off
      await ctx.db.delete(existing._id);
    } else {
      await ctx.db.insert("brandShortlists", {
        brandId: brand._id,
        creatorId: args.creatorId,
        createdAt: Date.now(),
      });
    }

    return null;
  },
});

// Brand: get shortlist
export const getShortlist = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const brand = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
    if (!brand) return [];

    const shortlisted = await ctx.db
      .query("brandShortlists")
      .withIndex("by_brand", (q) => q.eq("brandId", brand._id))
      .collect();

    return Promise.all(
      shortlisted.map(async (s) => {
        const creator = await ctx.db.get(s.creatorId);
        return {
          ...s,
          creator: creator ? {
            _id: creator._id,
            name: creator.name,
            image: creator.image,
            username: creator.username,
            followersCount: creator.followersCount,
          } : null,
        };
      })
    );
  },
});
