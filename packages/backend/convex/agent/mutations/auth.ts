import { mutation } from "../../_generated/server";
import { v } from "convex/values";

export const initiateChat = mutation({
  args: {
    streamId: v.id("streams"),
    creatorId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Use dynamic import to break circular dependency
    const { auth } = await import("../../auth");
    const user = await auth.getAuthUser(ctx);
    if (!user) {
      throw new Error("Unauthenticated");
    }

    const stream = await ctx.db.get(args.streamId);
    if (!stream) {
      throw new Error("Stream not found");
    }

    const creator = await ctx.db.get(args.creatorId);
    if (!creator) {
      throw new Error("Creator not found");
    }

    return { success: true, streamId: args.streamId };
  },
});
