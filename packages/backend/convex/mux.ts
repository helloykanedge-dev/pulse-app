"use node";
import { action } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import Mux from "@mux/mux-node";

export const createStream = action({
  args: {
    title: v.string(),
    category: v.string(),
    isMembersOnly: v.boolean(),
    chatMode: v.union(v.literal("public"), v.literal("followers"), v.literal("subscribers")),
  },
  handler: async (ctx, args): Promise<Id<"streams">> => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.runQuery(internal.users.getUserByAuthId, { userId: identity._id });
    if (!user) throw new Error("User not found");

    const tokenId = process.env.MUX_TOKEN_ID;
    const tokenSecret = process.env.MUX_TOKEN_SECRET;

    if (!tokenId || !tokenSecret) {
      throw new Error(
        `Mux credentials missing! MUX_TOKEN_ID is ${tokenId ? "set" : "NOT SET"}, MUX_TOKEN_SECRET is ${tokenSecret ? "set" : "NOT SET"}. Please add them in the Convex Dashboard → Settings → Environment Variables.`
      );
    }

    console.log("Mux credentials found, creating live stream...");

    const mux = new Mux({
      tokenId,
      tokenSecret,
    });

    let stream;
    try {
      stream = await mux.video.liveStreams.create({
        playback_policy: ["public"],
        new_asset_settings: { playback_policy: ["public"] },
      });
    } catch (error: any) {
      console.error("Mux creation failed:", error);
      throw new Error(`Failed to create Mux stream: ${error.message}`);
    }
    
    if (!stream.playback_ids?.[0]?.id) {
      throw new Error("Failed to create stream: No playback ID returned from Mux");
    }

    const streamId: Id<"streams"> = await ctx.runMutation(internal.streams.internalCreate, {
      userId: user._id,
      title: args.title,
      category: args.category,
      isMembersOnly: args.isMembersOnly,
      chatMode: args.chatMode,
      playbackId: stream.playback_ids[0].id,
      streamKey: stream.stream_key || "",
      rtmpUrl: "rtmp://global-live.mux.com:5222/app",
      muxLiveStreamId: stream.id,
    });

    return streamId;
  },
});

export const regenerateStream = action({
  args: { streamId: v.id("streams") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.runQuery(internal.users.getUserByAuthId, { userId: identity._id });
    if (!user) throw new Error("User not found");

    const stream = await ctx.runQuery(internal.streams.getStreamById, { streamId: args.streamId });
    if (!stream) throw new Error("Stream not found");
    if (stream.creatorId !== user._id) throw new Error("Unauthorized");

    const tokenId = process.env.MUX_TOKEN_ID;
    const tokenSecret = process.env.MUX_TOKEN_SECRET;

    if (!tokenId || !tokenSecret) {
      throw new Error(
        `Mux credentials missing! MUX_TOKEN_ID is ${tokenId ? "set" : "NOT SET"}, MUX_TOKEN_SECRET is ${tokenSecret ? "set" : "NOT SET"}. Please add them in the Convex Dashboard → Settings → Environment Variables.`
      );
    }

    const mux = new Mux({
      tokenId,
      tokenSecret,
    });

    const newStream = await mux.video.liveStreams.create({
      playback_policy: ["public"],
      new_asset_settings: { playback_policy: ["public"] },
      reconnect_window: 60,
    });

    if (!newStream.playback_ids || newStream.playback_ids.length === 0) {
      throw new Error("Failed to regenerate Mux stream: No playback ID returned");
    }

    await ctx.runMutation(internal.streams.updatePlaybackId, {
      streamId: args.streamId,
      playbackId: newStream.playback_ids[0].id,
      streamKey: newStream.stream_key || "",
      rtmpUrl: "rtmp://global-live.mux.com:5222/app",
      muxLiveStreamId: newStream.id,
    });

    return newStream.playback_ids[0].id;
  },
});

export const fixStream = action({
  args: { streamId: v.id("streams") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.runQuery(internal.users.getUserByAuthId, { userId: identity._id });
    if (!user) throw new Error("User not found");

    const stream = await ctx.runQuery(internal.streams.getStreamById, { streamId: args.streamId });
    if (!stream) throw new Error("Stream not found");
    if (stream.creatorId !== user._id) throw new Error("Unauthorized");

    if (!stream.muxLiveStreamId) {
      throw new Error("No Mux Live Stream ID found for this stream. Cannot fix.");
    }

    const tokenId = process.env.MUX_TOKEN_ID;
    const tokenSecret = process.env.MUX_TOKEN_SECRET;

    if (!tokenId || !tokenSecret) {
      throw new Error("Mux credentials missing");
    }

    const mux = new Mux({
      tokenId,
      tokenSecret,
    });

    try {
      const muxStream = await mux.video.liveStreams.retrieve(stream.muxLiveStreamId);
      
      if (muxStream.playback_ids && muxStream.playback_ids.length > 0) {
        await ctx.runMutation(internal.streams.updatePlaybackId, {
          streamId: args.streamId,
          playbackId: muxStream.playback_ids[0].id,
          streamKey: muxStream.stream_key || "",
          rtmpUrl: "rtmp://global-live.mux.com:5222/app",
          muxLiveStreamId: muxStream.id,
        });
        return "Stream fixed successfully";
      } else {
        throw new Error("Mux stream has no playback ID");
      }
    } catch (error: any) {
      console.error("Failed to fix stream:", error);
      throw new Error(`Failed to fix stream: ${error.message}`);
    }
  },
});
