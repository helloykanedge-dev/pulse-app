import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { auth } from "./auth";
import { Id } from "./_generated/dataModel";

const PLATFORM_FEE_PERCENT = 20; // 20% platform cut — fallback
const DEFAULT_COMMISSION_RATE = 15; // default 15%
const DEFAULT_DURATION_MINUTES = 5;

// Helper: get commission rate from config
async function getCommissionRate(ctx: any): Promise<number> {
  const configs = await ctx.db.query("commissionConfig").collect();
  if (configs.length > 0) {
    return configs[0].defaultRate ?? DEFAULT_COMMISSION_RATE;
  }
  return DEFAULT_COMMISSION_RATE;
}

// Normalize promotion types for consistent matching
function isOverlay(type?: string) {
  return type === "overlay_label" || type === "overlay";
}
function isPinnedChat(type?: string) {
  return type === "pinned_chat" || type === "pinned";
}
function isShoutout(type?: string) {
  return type === "shoutout";
}

// Query active promotions for a stream (real-time, used by stream page)
export const getActivePromotions = query({
  args: { streamId: v.id("streams") },
  returns: v.any(),
  handler: async (ctx, args) => {
    const promotions = await ctx.db
      .query("activePromotions")
      .withIndex("by_stream_and_active", (q) => 
        q.eq("streamId", args.streamId).eq("isActive", true)
      )
      .collect();

    const now = Date.now();
    const active = promotions.filter((p) => (p.expiresAt ?? 0) > now);

    // Resolve image URLs from sponsorship records
    const enriched = await Promise.all(
      active.map(async (p) => {
        let imageUrl: string | null = null;
        if (p.sponsorshipId) {
          const sponsorship = await ctx.db.get(p.sponsorshipId);
          if (sponsorship?.imageStorageId) {
            try {
              imageUrl = await ctx.storage.getUrl(sponsorship.imageStorageId as any);
            } catch {
              // ignore
            }
          }
        }
        const remainingMs = (p.expiresAt ?? 0) - now;
        return {
          ...p,
          imageUrl,
          remainingSeconds: Math.max(0, Math.floor(remainingMs / 1000)),
        };
      })
    );

    return enriched;
  },
});

// Internal: activate a promotion on the stream when creator approves
export const activatePromotion = internalMutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
    streamId: v.id("streams"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship) throw new Error("Sponsorship not found");

    const durationMs = (sponsorship.durationMinutes || DEFAULT_DURATION_MINUTES) * 60 * 1000;
    const now = Date.now();
    const expiresAt = now + durationMs;

    // 1. Create the active promotion record
    await ctx.db.insert("activePromotions", {
      streamId: args.streamId,
      sponsorshipId: args.sponsorshipId,
      promotionType: sponsorship.promotionType,
      brandName: sponsorship.brandName,
      promotionMessage: sponsorship.promotionMessage,
      link: sponsorship.link,
      activatedAt: now,
      expiresAt,
      isActive: true,
    });

    // 2. Update sponsorship with activation info
    await ctx.db.patch(args.sponsorshipId, {
      activatedAt: now,
      expiresAt,
      streamId: args.streamId,
    });

    // 3. Auto-set overlay or pinned chat on the stream
    const type = sponsorship.promotionType;
    if (isOverlay(type)) {
      await ctx.db.patch(args.streamId, { overlaySponsorshipId: args.sponsorshipId });
    } else if (isPinnedChat(type)) {
      await ctx.db.patch(args.streamId, { pinnedSponsorshipId: args.sponsorshipId });
    }

    // 4. For shoutouts, insert a system message prompting the creator
    if (isShoutout(type)) {
      // Send system message for shoutout
      await ctx.db.insert("messages", {
        streamId: args.streamId,
        userId: sponsorship.brandId,
        content: `📢 SHOUTOUT: ${sponsorship.promotionMessage}`,
        type: "system",
        createdAt: Date.now(),
      });
    }

    // 5. Also post a system message for overlay/pinned to make it visible in chat
    if (isPinnedChat(type) || isOverlay(type)) {
      // Create active promotion record
      await ctx.db.insert("messages", {
        streamId: args.streamId,
        userId: sponsorship.brandId,
        content: `📢 Sponsored: ${sponsorship.promotionMessage}`,
        type: "system",
        createdAt: Date.now(),
      });
    }

    // 6. Schedule auto-deactivation
    await ctx.scheduler.runAfter(durationMs, internal.promotions.deactivatePromotion, {
      sponsorshipId: args.sponsorshipId,
      streamId: args.streamId,
    });
  },
});

// Internal: auto-activate all approved sponsorships when a creator goes live
export const activateApprovedForStream = internalMutation({
  args: {
    creatorId: v.id("users"),
    streamId: v.id("streams"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // Find all approved but not yet activated sponsorships for this creator
    const sponsorships = await ctx.db
      .query("sponsorships")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();

    const toActivate = sponsorships.filter(
      (s) => s.status === "approved" && !s.activatedAt
    );

    for (const s of toActivate) {
      const durationMs = (s.durationMinutes || DEFAULT_DURATION_MINUTES) * 60 * 1000;
      const now = Date.now();
      const expiresAt = now + durationMs;

      // Create active promotion record
      await ctx.db.insert("activePromotions", {
        streamId: args.streamId,
        sponsorshipId: s._id,
        promotionType: s.promotionType,
        brandName: s.brandName,
        promotionMessage: s.promotionMessage,
        link: s.link,
        activatedAt: now,
        expiresAt,
        isActive: true,
      });

      // Update sponsorship
      await ctx.db.patch(s._id, {
        activatedAt: now,
        expiresAt,
        streamId: args.streamId,
      });

      // Set overlay/pinned on stream
      const type = s.promotionType;
      if (isOverlay(type)) {
        await ctx.db.patch(args.streamId, { overlaySponsorshipId: s._id });
      } else if (isPinnedChat(type)) {
        await ctx.db.patch(args.streamId, { pinnedSponsorshipId: s._id });
      }

      // Post system message
      if (isShoutout(type)) {
        await ctx.db.insert("messages", {
          streamId: args.streamId,
          userId: s.brandId,
          content: `📢 SHOUTOUT: ${s.promotionMessage}`,
          type: "system",
          createdAt: Date.now(),
        });
      } else {
        await ctx.db.insert("messages", {
          streamId: args.streamId,
          userId: s.brandId,
          content: `📢 Sponsored by ${s.brandName}: ${s.promotionMessage}`,
          type: "system",
          createdAt: Date.now(),
        });
      }

      // Capture payment
      const totalAmount = s.offerAmount ?? 0;
      const platformFee = Math.round(totalAmount * (PLATFORM_FEE_PERCENT / 100));
      const creatorPayout = totalAmount - platformFee;
      await ctx.db.patch(s._id, {
        platformFee,
        creatorPayout,
        paymentStatus: "captured",
      });

      // Schedule auto-deactivation
      await ctx.scheduler.runAfter(durationMs, internal.promotions.deactivatePromotion, {
        sponsorshipId: s._id,
        streamId: args.streamId,
      });

      // Notify brand
      await ctx.db.insert("notifications", {
        userId: s.brandId,
        type: "promotion_live",
        title: "Your Promotion is Live! 🎉",
        body: `Your ${s.promotionType} promotion is now live on stream!`,
        isRead: false,
        createdAt: Date.now(),
        data: { sponsorshipId: s._id, streamId: args.streamId },
      });
    }

    return null;
  },
});

// Internal: deactivate a promotion after its duration ends
export const deactivatePromotion = internalMutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
    streamId: v.id("streams"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // 1. Find and deactivate the active promotion record
    const activePromos = await ctx.db
      .query("activePromotions")
      .withIndex("by_stream_and_active", (q) =>
        q.eq("streamId", args.streamId).eq("isActive", true)
      )
      .collect();

    for (const promo of activePromos) {
      if (promo.sponsorshipId === args.sponsorshipId) {
        await ctx.db.patch(promo._id, { isActive: false });
      }
    }

    // 2. Mark sponsorship as completed
    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (sponsorship) {
      await ctx.db.patch(args.sponsorshipId, { status: "completed" });

      // 3. Release escrow funds
      if (sponsorship.escrowTransactionId) {
        const escrow = await ctx.db.get(sponsorship.escrowTransactionId);
        if (escrow && escrow.status === "held") {
          await ctx.db.patch(escrow._id, {
            status: "released",
            releasedAt: Date.now(),
          });
        }
      }

      // 4. Update support goal with brand deal revenue
      if (sponsorship.creatorId) {
        const supportGoal = await ctx.db
          .query("supportGoals")
          .withIndex("by_creator", (q) => q.eq("creatorId", sponsorship.creatorId!))
          .first();
        if (supportGoal) {
          await ctx.db.patch(supportGoal._id, {
            currentAmount: (supportGoal.currentAmount ?? 0) + (sponsorship.creatorPayout ?? 0),
          });
        }
      }

      // 5. Create campaign analytics record
      const stream = await ctx.db.get(args.streamId);
      const durationMinutes = sponsorship.durationMinutes ?? DEFAULT_DURATION_MINUTES;
      const totalSpend = sponsorship.offerAmount ?? 0;
      const platformRevenue = sponsorship.platformFee ?? 0;
      const creatorRevenue = sponsorship.creatorPayout ?? 0;

      await ctx.db.insert("campaignAnalytics", {
        sponsorshipId: args.sponsorshipId,
        streamId: args.streamId,
        brandId: sponsorship.brandId!,
        creatorId: sponsorship.creatorId!,
        impressions: stream?.viewerCount ?? 0,
        durationMinutes,
        totalSpend,
        platformRevenue,
        creatorRevenue,
        completedAt: Date.now(),
      });

      // 6. Track analytics event
      await ctx.db.insert("analyticsEvents", {
        event: "campaign_completed",
        userId: sponsorship.creatorId,
        data: {
          sponsorshipId: args.sponsorshipId,
          brandId: sponsorship.brandId,
          totalSpend,
          platformRevenue,
          creatorRevenue,
          impressions: stream?.viewerCount ?? 0,
        },
        createdAt: Date.now(),
      });

      // 7. Remove from stream overlay/pinned
      if (stream) {
        const type = sponsorship.promotionType;

        if (isOverlay(type) && stream.overlaySponsorshipId === args.sponsorshipId) {
          await ctx.db.patch(args.streamId, { overlaySponsorshipId: undefined });
        }
        if (isPinnedChat(type) && stream.pinnedSponsorshipId === args.sponsorshipId) {
          await ctx.db.patch(args.streamId, { pinnedSponsorshipId: undefined });
        }

        // 8. Post expiry system message
        await ctx.db.insert("messages", {
          streamId: args.streamId,
          userId: stream.creatorId,
          content: `✅ Sponsored placement from ${sponsorship.brandName} has ended.`,
          type: "system",
          createdAt: Date.now(),
        });
      }
    }

    return null;
  },
});

// Internal: capture payment and split revenue with escrow
export const capturePayment = internalMutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship) throw new Error("Sponsorship not found");

    const commissionRate = sponsorship.commissionRate ?? (await getCommissionRate(ctx));
    const totalAmount = sponsorship.offerAmount ?? 0;
    const platformFee = Math.round(totalAmount * (commissionRate / 100));
    const creatorPayout = totalAmount - platformFee;

    // Create escrow transaction (mocked — in production this holds real funds)
    const escrowId = await ctx.db.insert("escrowTransactions", {
      sponsorshipId: args.sponsorshipId,
      brandId: sponsorship.brandId!,
      creatorId: sponsorship.creatorId!,
      amount: totalAmount,
      platformCommission: platformFee,
      creatorPayout,
      commissionRate,
      status: "held",
      heldAt: Date.now(),
    });

    // Update sponsorship with payment info
    await ctx.db.patch(args.sponsorshipId, {
      platformFee,
      creatorPayout,
      commissionRate,
      paymentStatus: "escrow_held",
      escrowTransactionId: escrowId,
    });

    // Track analytics
    await ctx.db.insert("analyticsEvents", {
      event: "campaign_accepted",
      userId: sponsorship.creatorId,
      data: {
        sponsorshipId: args.sponsorshipId,
        brandId: sponsorship.brandId,
        totalAmount,
        commissionRate,
        platformFee,
        creatorPayout,
      },
      createdAt: Date.now(),
    });

    return null;
  },
});

// Query: get promotion history for a creator (for their dashboard)
export const getCreatorPromotionHistory = query({
  args: {},
  returns: v.array(v.object({
    _id: v.id("sponsorships"),
    brandName: v.optional(v.string()),
    promotionType: v.optional(v.string()),
    offerAmount: v.optional(v.number()),
    platformFee: v.optional(v.number()),
    creatorPayout: v.optional(v.number()),
    paymentStatus: v.optional(v.string()),
    status: v.optional(v.string()),
    activatedAt: v.optional(v.number()),
    promotionMessage: v.optional(v.string()),
  })),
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
      .collect();

    return sponsorships.map((s) => ({
      _id: s._id,
      brandName: s.brandName,
      promotionType: s.promotionType,
      offerAmount: s.offerAmount,
      platformFee: s.platformFee,
      creatorPayout: s.creatorPayout,
      paymentStatus: s.paymentStatus,
      status: s.status,
      activatedAt: s.activatedAt,
      promotionMessage: s.promotionMessage,
    }));
  },
});
