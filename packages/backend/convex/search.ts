import { query } from "./_generated/server";
import { v } from "convex/values";

export const search = query({
  args: { q: v.string() },
  returns: v.object({
    liveStreams: v.array(v.any()),
    creators: v.array(v.any()),
    categories: v.array(v.string()),
  }),
  handler: async (ctx, args) => {
    const term = args.q.trim();
    if (!term) {
      return { liveStreams: [], creators: [], categories: [] };
    }

    // Search users by name
    const userResults = await ctx.db
      .query("users")
      .withSearchIndex("search_name", (q) => q.search("name", term))
      .take(10);

    // Search streams by title (only live ones)
    const streamResults = await ctx.db
      .query("streams")
      .withSearchIndex("search_title", (q) => q.search("title", term))
      .take(20);

    const liveStreams = await Promise.all(
      streamResults
        .filter((s) => s.status === "live")
        .slice(0, 8)
        .map(async (stream) => {
          const creator = stream.creatorId ? await ctx.db.get(stream.creatorId) : null;
          const { streamKey, rtmpUrl, ...safe } = stream;
          return { ...safe, creator };
        })
    );

    // Match categories
    const ALL_CATEGORIES = [
      "Just Chatting", "Gaming", "Music", "Creative",
      "Sports", "Travel", "Education", "Tech", "Cooking", "Fitness",
    ];
    const lowerTerm = term.toLowerCase();
    const categories = ALL_CATEGORIES.filter((c) =>
      c.toLowerCase().includes(lowerTerm)
    );

    return {
      liveStreams,
      creators: userResults.filter((u) => u.role === "creator" || u.role === "admin"),
      categories,
    };
  },
});

export const getFeaturedCreators = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    // Get featured creators first
    const featured = await ctx.db
      .query("users")
      .withIndex("by_isFeatured", (q) => q.eq("isFeatured", true))
      .take(10);

    if (featured.length >= 5) return featured;

    // Fill with brand-eligible creators
    const brandEligible = await ctx.db
      .query("users")
      .withIndex("by_isBrandEligible", (q) => q.eq("isBrandEligible", true))
      .take(10);

    const ids = new Set(featured.map((f) => f._id));
    const merged = [...featured];
    for (const c of brandEligible) {
      if (!ids.has(c._id)) {
        merged.push(c);
        ids.add(c._id);
      }
    }

    if (merged.length >= 5) return merged.slice(0, 10);

    // Fill with regular creators
    const creators = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "creator"))
      .take(10);

    for (const c of creators) {
      if (!ids.has(c._id)) {
        merged.push(c);
        ids.add(c._id);
      }
    }

    return merged.slice(0, 10);
  },
});
