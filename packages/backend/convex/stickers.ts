import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// ─── Platform Default Packs (seeded data structure) ───
const PLATFORM_REACTIONS = [
  { label: "❤️", code: ":heart:" },
  { label: "🔥", code: ":fire:" },
  { label: "😂", code: ":laugh:" },
  { label: "😱", code: ":shocked:" },
  { label: "👏", code: ":clap:" },
  { label: "🎉", code: ":party:" },
  { label: "💯", code: ":100:" },
  { label: "🙌", code: ":hands:" },
  { label: "⚡", code: ":bolt:" },
  { label: "🤩", code: ":starstruck:" },
  { label: "😍", code: ":heart_eyes:" },
  { label: "💀", code: ":skull:" },
];

const PULSE_PACK_EMOTES = [
  { label: "PULSE🔥", code: ":pulse_fire:" },
  { label: "LETSGOOOO", code: ":letsgo:" },
  { label: "W STREAM", code: ":w_stream:" },
  { label: "NAHHH💀", code: ":nah:" },
  { label: "GOAT🐐", code: ":goat:" },
  { label: "EZ CLAP", code: ":ez_clap:" },
  { label: "SHEESH", code: ":sheesh:" },
  { label: "NO CAP", code: ":no_cap:" },
  { label: "FIRE🔥", code: ":fire_text:" },
  { label: "BASED", code: ":based:" },
  { label: "MASSIVE W", code: ":massive_w:" },
  { label: "DOWN BAD", code: ":down_bad:" },
  { label: "VIBES✨", code: ":vibes:" },
  { label: "LFGGG", code: ":lfg:" },
  { label: "HYPE🎯", code: ":hype:" },
];

const PRO_EMOTES = [
  { label: "👑 CROWN", code: ":crown:" },
  { label: "💎 DIAMOND", code: ":diamond:" },
  { label: "🌟 ELITE", code: ":elite:" },
  { label: "⚡ SURGE", code: ":surge:" },
  { label: "🦁 KING", code: ":king:" },
  { label: "🚀 LAUNCH", code: ":launch:" },
  { label: "🎯 SNIPER", code: ":sniper:" },
  { label: "🔮 MYSTIC", code: ":mystic:" },
];

// ─── Get all sticker packs for a stream context ───
export const getPacksForStream = query({
  args: {
    creatorId: v.optional(v.id("users")),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    // 1. Get user auth + subscription status
    let currentUser = null;
    let isSubscribed = false;
    let subTier: string | null = null;
    let isCreator = false;

    try {
      const identity = await auth.getAuthUser(ctx);
      if (identity) {
        currentUser = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", identity._id))
          .unique();

        if (currentUser && args.creatorId) {
          isCreator = currentUser._id === args.creatorId;

          if (!isCreator) {
            const sub = await ctx.db
              .query("subscriptions")
              .withIndex("by_subscriber_and_creator", (q) =>
                q.eq("subscriberId", currentUser!._id).eq("creatorId", args.creatorId!)
              )
              .unique();
            if (sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now()) {
              isSubscribed = true;
              subTier = sub.tier || "core_monthly";
            }
          } else {
            isSubscribed = true;
            subTier = "pro_monthly";
          }
        }
      }
    } catch {
      // Not authenticated — show locked state
    }

    const isPro = subTier === "pro_monthly" || isCreator;

    // 2. Build packs
    const packs = [];

    // A) Free Reactions — always available
    packs.push({
      id: "reactions",
      name: "Reactions",
      type: "platform",
      tierRequired: "free",
      isLocked: false,
      icon: "happy-outline",
      stickers: PLATFORM_REACTIONS,
    });

    // B) Pulse Pack — subscriber only
    packs.push({
      id: "pulse_pack",
      name: "Pulse Pack",
      type: "platform",
      tierRequired: "core",
      isLocked: !isSubscribed,
      icon: "flash",
      stickers: PULSE_PACK_EMOTES,
    });

    // C) Pro Pack — pro subscribers only
    packs.push({
      id: "pro_pack",
      name: "Pro Exclusives",
      type: "platform",
      tierRequired: "pro",
      isLocked: !isPro,
      icon: "diamond",
      stickers: PRO_EMOTES,
    });

    // D) Creator custom pack
    if (args.creatorId) {
      const creatorMemes = await ctx.db
        .query("creatorMemes")
        .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId!))
        .collect();

      const creator = await ctx.db.get(args.creatorId);
      const creatorName = creator?.name || "Creator";

      // Also get DB-stored sticker packs for this creator
      const dbCreatorPacks = await ctx.db
        .query("stickerPacks")
        .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId!))
        .collect();

      const activePacks = dbCreatorPacks.filter((p) => p.isActive !== false);

      // Combine legacy creatorMemes with new sticker packs
      const creatorStickers = [
        ...creatorMemes.map((m, i) => ({
          label: m.text,
          code: `:creator_${i}:`,
        })),
      ];

      // Add stickers from DB packs
      for (const pack of activePacks) {
        const dbStickers = await ctx.db
          .query("stickers")
          .withIndex("by_pack", (q) => q.eq("packId", pack._id))
          .collect();
        for (const s of dbStickers) {
          creatorStickers.push({
            label: s.label,
            code: s.code,
          });
        }
      }

      packs.push({
        id: "creator_pack",
        name: `${creatorName}'s Pack`,
        type: "creator",
        tierRequired: "core",
        isLocked: !isSubscribed,
        icon: "star",
        stickers: creatorStickers,
        isEmpty: creatorStickers.length === 0,
      });
    }

    // E) Sponsored packs for this creator
    if (args.creatorId) {
      const sponsoredPacks = await ctx.db
        .query("stickerPacks")
        .withIndex("by_type_and_active", (q) =>
          q.eq("type", "sponsored").eq("isActive", true)
        )
        .collect();

      for (const sp of sponsoredPacks) {
        // Only show sponsored packs linked to this creator or global
        if (sp.creatorId && sp.creatorId !== args.creatorId) continue;

        const spStickers = await ctx.db
          .query("stickers")
          .withIndex("by_pack", (q) => q.eq("packId", sp._id))
          .collect();

        if (spStickers.length > 0) {
          packs.push({
            id: `sponsored_${sp._id}`,
            name: sp.brandName || sp.name,
            type: "sponsored",
            tierRequired: "free", // Sponsored packs are free — brand pays
            isLocked: false,
            icon: "megaphone",
            brandName: sp.brandName,
            brandLogoUrl: sp.brandLogoUrl,
            stickers: spStickers.map((s) => ({
              label: s.label,
              code: s.code,
              imageUrl: s.imageUrl,
              isAnimated: s.isAnimated,
            })),
          });
        }
      }
    }

    return {
      packs,
      userState: {
        isAuthenticated: !!currentUser,
        isSubscribed,
        subTier,
        isCreator,
        isPro,
      },
    };
  },
});

// ─── Send a sticker to chat ───
export const sendSticker = mutation({
  args: {
    streamId: v.id("streams"),
    stickerCode: v.string(),
    stickerLabel: v.string(),
    packType: v.string(), // "platform" | "creator" | "sponsored"
    tierRequired: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");

    const isCreator = stream.creatorId === user._id;

    // Check follow (required for all except free reactions)
    if (!isCreator) {
      const isFollowing = await ctx.db
        .query("follows")
        .withIndex("by_follower_and_creator", (q) =>
          q.eq("followerId", user._id).eq("creatorId", stream.creatorId!)
        )
        .first();

      if (!isFollowing && args.tierRequired !== "free") {
        throw new Error("Must follow to send stickers");
      }

      // Check subscription for gated packs
      if (args.tierRequired === "core" || args.tierRequired === "pro") {
        const sub = await ctx.db
          .query("subscriptions")
          .withIndex("by_subscriber_and_creator", (q) =>
            q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId!)
          )
          .unique();

        const isActive = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
        if (!isActive) {
          throw new Error("Subscribe to unlock this sticker pack");
        }

        if (args.tierRequired === "pro") {
          const isPro = sub?.tier === "pro_monthly";
          if (!isPro) {
            throw new Error("Pro subscription required for this pack");
          }
        }
      }
    }

    // Determine message type based on pack
    const messageType = args.packType === "sponsored" ? "sponsored_sticker" : "sticker";

    await ctx.db.insert("messages", {
      streamId: args.streamId,
      userId: user._id,
      content: args.stickerLabel,
      type: messageType,
      createdAt: Date.now(),
      isSubscriber: args.tierRequired !== "free",
      isMuted: false,
      tier: args.tierRequired,
    });

    return null;
  },
});

// ─── Creator: Create a sticker pack ───
export const createCreatorPack = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
  },
  returns: v.id("stickerPacks"),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");
    if (user.role !== "creator" && user.role !== "admin") {
      throw new Error("Only creators can create sticker packs");
    }

    return await ctx.db.insert("stickerPacks", {
      name: args.name,
      type: "creator",
      creatorId: user._id,
      description: args.description,
      tierRequired: "core",
      isActive: true,
      createdAt: Date.now(),
    });
  },
});

// ─── Creator: Add sticker to pack ───
export const addStickerToPack = mutation({
  args: {
    packId: v.id("stickerPacks"),
    label: v.string(),
    code: v.string(),
    imageStorageId: v.optional(v.id("_storage")),
    isAnimated: v.optional(v.boolean()),
  },
  returns: v.id("stickers"),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const pack = await ctx.db.get(args.packId);
    if (!pack) throw new Error("Pack not found");
    if (pack.creatorId !== user._id && user.role !== "admin") {
      throw new Error("Not authorized to modify this pack");
    }

    let imageUrl: string | undefined;
    if (args.imageStorageId) {
      imageUrl = (await ctx.storage.getUrl(args.imageStorageId)) ?? undefined;
    }

    return await ctx.db.insert("stickers", {
      packId: args.packId,
      label: args.label,
      code: args.code,
      imageUrl,
      imageStorageId: args.imageStorageId,
      isAnimated: args.isAnimated,
      createdAt: Date.now(),
    });
  },
});

// ─── Admin: Create sponsored sticker pack ───
export const createSponsoredPack = mutation({
  args: {
    name: v.string(),
    brandName: v.string(),
    brandLogoUrl: v.optional(v.string()),
    creatorId: v.optional(v.id("users")),
    description: v.optional(v.string()),
  },
  returns: v.id("stickerPacks"),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user || user.role !== "admin") {
      throw new Error("Admin access required");
    }

    return await ctx.db.insert("stickerPacks", {
      name: args.name,
      type: "sponsored",
      brandName: args.brandName,
      brandLogoUrl: args.brandLogoUrl,
      creatorId: args.creatorId,
      description: args.description,
      tierRequired: "free",
      isActive: true,
      createdAt: Date.now(),
    });
  },
});
