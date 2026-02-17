import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { authComponent, createAuth } from "./auth";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth, { cors: true });

// Mux webhook: auto-transition stream status
http.route({
  path: "/mux-webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json();
      const eventType = body?.type;
      const muxLiveStreamId = body?.data?.id || body?.object?.id;

      if (!muxLiveStreamId) {
        return new Response("No stream ID in webhook", { status: 200 });
      }

      if (eventType === "video.live_stream.active") {
        // Video publishing started → set "live"
        await ctx.runMutation(internal.streams.internalSetLiveByMuxId, { muxLiveStreamId });
      } else if (eventType === "video.live_stream.idle" || eventType === "video.live_stream.disconnected") {
        // Video stopped → set "ended"
        await ctx.runMutation(internal.streams.internalSetEndedByMuxId, { muxLiveStreamId });
      }

      return new Response("OK", { status: 200 });
    } catch (error) {
      console.error("Mux webhook error:", error);
      return new Response("Error", { status: 500 });
    }
  }),
});

export default http;
