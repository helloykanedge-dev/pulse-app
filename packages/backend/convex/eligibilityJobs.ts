import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

const DEFAULT_CONFIG = {
  minFollowers: 100,
  minLiveMinutesLast30d: 300,
  profileCompleteRequired: true,
  noActiveStrikesRequired: true,
  payoutSetupRequired: false,
  minAccountAgeDays: 7,
  minStreamsLast30d: 2,
  minStreamsEnabled: false,
};

// Batch evaluate all creators' eligibility
export const evaluateAllCreators = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const creators = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "creator"))
      .collect();

    const configs = await ctx.db.query("eligibilityConfig").collect();
    const config = configs.length > 0 ? configs[0] : DEFAULT_CONFIG;
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    for (const creator of creators) {
      // Skip suspended creators
      if (creator.brandEligibilityStatus === "SUSPENDED") continue;

      const followersOk = (creator.followersCount ?? 0) >= config.minFollowers;
      const hasAvatar = !!(creator.image);
      const hasBio = !!(creator.bio && creator.bio.length >= 10);
      const hasUsername = !!(creator.username);
      const profileOk = !config.profileCompleteRequired || (hasAvatar && hasBio && hasUsername);
      const strikesOk = !config.noActiveStrikesRequired || (creator.strikesActiveCount ?? 0) === 0;
      const payoutOk = !config.payoutSetupRequired || (creator.payoutSetupComplete === true);
      const createdAt = typeof creator.createdAt === "number" ? creator.createdAt : (creator._creationTime ?? Date.now());
      const ageDays = (Date.now() - createdAt) / (1000 * 60 * 60 * 24);
      const accountAgeOk = ageDays >= config.minAccountAgeDays;

      const recentStreams = await ctx.db
        .query("streams")
        .withIndex("by_creator", (q) => q.eq("creatorId", creator._id))
        .collect();

      const recentEnded = recentStreams.filter(
        (s) => s.status === "ended" && (s.startedAt ?? 0) > thirtyDaysAgo
      );
      const totalMinutes = recentEnded.reduce((sum, s) => {
        if (s.startedAt && s.endedAt) return sum + (s.endedAt - s.startedAt) / 60000;
        return sum + (s.durationMinutes ?? 0);
      }, 0);
      const liveMinutesOk = totalMinutes >= config.minLiveMinutesLast30d;
      const streamsCountOk = !config.minStreamsEnabled || recentEnded.length >= (config.minStreamsLast30d ?? 2);

      const allChecks = followersOk && liveMinutesOk && profileOk && strikesOk && payoutOk && accountAgeOk && streamsCountOk;
      const anyCheckPassed = followersOk || liveMinutesOk || profileOk || strikesOk || payoutOk || accountAgeOk;
      const status = allChecks ? "ELIGIBLE" : anyCheckPassed ? "IN_PROGRESS" : "NOT_ELIGIBLE";

      await ctx.db.patch(creator._id, {
        brandEligibilityStatus: status,
        brandEligibilityChecks: {
          followersOk,
          liveMinutesOk,
          profileOk,
          strikesOk,
          payoutOk,
          accountAgeOk,
          streamsCountOk,
        },
        brandEligibilityUpdatedAt: Date.now(),
        isBrandEligible: status === "ELIGIBLE",
        totalLiveMinutes30d: Math.round(totalMinutes),
        streamsCount30d: recentEnded.length,
      });
    }
    return null;
  },
});
