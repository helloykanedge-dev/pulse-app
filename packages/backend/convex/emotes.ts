import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// Default free reactions
const FREE_EMOTES = [
  { name: "Heart", shortcode: ":heart:", emoji: "❤️", keywords: ["love", "heart"], type: "static", tierRequired: "free", packName: "default", sortOrder: 0 },
  { name: "Laugh", shortcode: ":laugh:", emoji: "😂", keywords: ["laugh", "funny", "lol"], type: "static", tierRequired: "free", packName: "default", sortOrder: 1 },
  { name: "Thumbs Up", shortcode: ":thumbsup:", emoji: "👍", keywords: ["thumbs", "up", "yes", "good"], type: "static", tierRequired: "free", packName: "default", sortOrder: 2 },
  { name: "Wow", shortcode: ":wow:", emoji: "😮", keywords: ["wow", "surprised", "omg"], type: "static", tierRequired: "free", packName: "default", sortOrder: 3 },
  { name: "Fire", shortcode: ":fire:", emoji: "🔥", keywords: ["fire", "hot", "lit"], type: "static", tierRequired: "free", packName: "default", sortOrder: 4 },
  { name: "Clap", shortcode: ":clap:", emoji: "👏", keywords: ["clap", "applause", "bravo"], type: "static", tierRequired: "free", packName: "default", sortOrder: 5 },
  { name: "Cry", shortcode: ":cry:", emoji: "😢", keywords: ["cry", "sad", "tears"], type: "static", tierRequired: "free", packName: "default", sortOrder: 6 },
  { name: "Wave", shortcode: ":wave:", emoji: "👋", keywords: ["wave", "hello", "hi", "bye"], type: "static", tierRequired: "free", packName: "default", sortOrder: 7 },
];

// Pulse Pack — subscriber-only emotes (24 static + 8 animated)
const PULSE_PACK_EMOTES = [
  // Static emotes (24)
  { name: "Pulse Hype", shortcode: ":pulse_hype:", emoji: "⚡", keywords: ["hype", "excited", "lets go"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 0 },
  { name: "Pulse Fire", shortcode: ":pulse_fire:", emoji: "🔴", keywords: ["fire", "hot", "pulse"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 1 },
  { name: "Pulse Crown", shortcode: ":pulse_crown:", emoji: "👑", keywords: ["crown", "king", "queen", "goat"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 2 },
  { name: "Pulse GG", shortcode: ":pulse_gg:", emoji: "🎮", keywords: ["gg", "good game", "gaming"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 3 },
  { name: "Pulse Vibes", shortcode: ":pulse_vibes:", emoji: "✨", keywords: ["vibes", "mood", "chill"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 4 },
  { name: "Pulse W", shortcode: ":pulse_w:", emoji: "🏆", keywords: ["w", "win", "dub", "victory"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 5 },
  { name: "Pulse L", shortcode: ":pulse_l:", emoji: "💀", keywords: ["l", "loss", "rip", "dead"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 6 },
  { name: "Pulse Love", shortcode: ":pulse_love:", emoji: "💖", keywords: ["love", "heart", "pulse love"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 7 },
  { name: "Pulse Salute", shortcode: ":pulse_salute:", emoji: "🫡", keywords: ["salute", "respect", "honor"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 8 },
  { name: "Pulse Shock", shortcode: ":pulse_shock:", emoji: "😱", keywords: ["shock", "no way", "insane"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 9 },
  { name: "Pulse Chill", shortcode: ":pulse_chill:", emoji: "🧊", keywords: ["chill", "cool", "ice", "relax"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 10 },
  { name: "Pulse Money", shortcode: ":pulse_money:", emoji: "💰", keywords: ["money", "bag", "cash", "rich"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 11 },
  { name: "Pulse Flex", shortcode: ":pulse_flex:", emoji: "💪", keywords: ["flex", "strong", "muscle", "power"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 12 },
  { name: "Pulse Cap", shortcode: ":pulse_cap:", emoji: "🧢", keywords: ["cap", "no cap", "lie", "truth"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 13 },
  { name: "Pulse Eyes", shortcode: ":pulse_eyes:", emoji: "👀", keywords: ["eyes", "watching", "see", "look"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 14 },
  { name: "Pulse 100", shortcode: ":pulse_100:", emoji: "💯", keywords: ["100", "perfect", "real", "facts"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 15 },
  { name: "Pulse Sus", shortcode: ":pulse_sus:", emoji: "🤨", keywords: ["sus", "suspicious", "hmm", "doubt"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 16 },
  { name: "Pulse Chef", shortcode: ":pulse_chef:", emoji: "👨‍🍳", keywords: ["chef", "cook", "chef kiss", "perfect"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 17 },
  { name: "Pulse Ghost", shortcode: ":pulse_ghost:", emoji: "👻", keywords: ["ghost", "boo", "spooky", "vanish"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 18 },
  { name: "Pulse Naija", shortcode: ":pulse_naija:", emoji: "🇳🇬", keywords: ["naija", "nigeria", "ng", "home"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 19 },
  { name: "Pulse Rocket", shortcode: ":pulse_rocket:", emoji: "🚀", keywords: ["rocket", "moon", "launch", "fly"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 20 },
  { name: "Pulse Diamond", shortcode: ":pulse_diamond:", emoji: "💎", keywords: ["diamond", "gem", "precious", "rare"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 21 },
  { name: "Pulse Pray", shortcode: ":pulse_pray:", emoji: "🙏", keywords: ["pray", "please", "thanks", "bless"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 22 },
  { name: "Pulse Star", shortcode: ":pulse_star:", emoji: "⭐", keywords: ["star", "fav", "favorite", "shine"], type: "static", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 23 },
  // Animated stickers (8)
  { name: "Pulse Bounce", shortcode: ":pulse_bounce:", emoji: "🔴", keywords: ["bounce", "jump", "boing"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 24 },
  { name: "Pulse Wave Anim", shortcode: ":pulse_wave_anim:", emoji: "🌊", keywords: ["wave", "animated", "flow"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 25 },
  { name: "Pulse Explode", shortcode: ":pulse_explode:", emoji: "💥", keywords: ["explode", "boom", "mind blown"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 26 },
  { name: "Pulse Party", shortcode: ":pulse_party:", emoji: "🎉", keywords: ["party", "confetti", "celebrate"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 27 },
  { name: "Pulse Heartbeat", shortcode: ":pulse_heartbeat:", emoji: "💓", keywords: ["heartbeat", "pulse", "beat", "love"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 28 },
  { name: "Pulse Lightning", shortcode: ":pulse_lightning:", emoji: "⚡", keywords: ["lightning", "zap", "electric"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 29 },
  { name: "Pulse Siren", shortcode: ":pulse_siren:", emoji: "🚨", keywords: ["siren", "alert", "emergency", "ayo"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 30 },
  { name: "Pulse Drop", shortcode: ":pulse_drop:", emoji: "🎤", keywords: ["mic drop", "drop", "done", "finished"], type: "animated", tierRequired: "subscriber", packName: "pulse_pack", sortOrder: 31 },
];

// Seed emotes (run once)
export const seedEmotes = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    // Check if already seeded
    const existing = await ctx.db.query("emotes").collect();
    if (existing.length > 0) return null;

    const allEmotes = [...FREE_EMOTES, ...PULSE_PACK_EMOTES];
    for (const emote of allEmotes) {
      await ctx.db.insert("emotes", emote);
    }
    return null;
  },
});

// Get all emotes with access gating info
export const getAll = query({
  args: { creatorId: v.optional(v.id("users")) },
  handler: async (ctx, args) => {
    let emotes = await ctx.db.query("emotes").collect();

    // If no emotes seeded, return built-in data
    if (emotes.length === 0) {
      return {
        free: FREE_EMOTES.map((e, i) => ({ ...e, _id: `free_${i}`, locked: false })),
        pulsePack: PULSE_PACK_EMOTES.map((e, i) => ({ ...e, _id: `pulse_${i}`, locked: true })),
        isSubscriber: false,
      };
    }

    // Check subscription status
    let isSubscriber = false;
    try {
      const identity = await auth.getAuthUser(ctx);
      if (identity && args.creatorId) {
        const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
        if (user) {
          const sub = await ctx.db
            .query("subscriptions")
            .withIndex("by_subscriber_and_creator", (q) =>
              q.eq("subscriberId", user._id).eq("creatorId", args.creatorId!)
            )
            .unique();
          isSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
        }
      }
    } catch {
      // Not authenticated
    }

    const free = emotes
      .filter((e) => e.packName === "default")
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((e) => ({ ...e, locked: false }));

    const pulsePack = emotes
      .filter((e) => e.packName === "pulse_pack")
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((e) => ({ ...e, locked: !isSubscriber }));

    return { free, pulsePack, isSubscriber };
  },
});

// Get default emotes (no auth needed)
export const getDefaults = query({
  args: {},
  handler: async () => {
    return FREE_EMOTES;
  },
});

// Get Pulse Pack metadata (with lock status)
export const getPulsePack = query({
  args: { creatorId: v.optional(v.id("users")) },
  handler: async (ctx, args) => {
    let isSubscriber = false;
    try {
      const identity = await auth.getAuthUser(ctx);
      if (identity && args.creatorId) {
        const user = await ctx.db.query("users").withIndex("by_userId", (q) => q.eq("userId", identity._id)).unique();
        if (user) {
          const sub = await ctx.db
            .query("subscriptions")
            .withIndex("by_subscriber_and_creator", (q) =>
              q.eq("subscriberId", user._id).eq("creatorId", args.creatorId!)
            )
            .unique();
          isSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
        }
      }
    } catch {
      // Not authenticated
    }

    return {
      emotes: PULSE_PACK_EMOTES.map((e) => ({ ...e, locked: !isSubscriber })),
      isSubscriber,
    };
  },
});
