import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // ═══════════════════════════════════════════════════════════
  // PRODUCTION TABLES (v2 — strict validators, proper indexes)
  // ═══════════════════════════════════════════════════════════

  // ── Users (extended profile synced from Better Auth) ───────
  users: defineTable({
    // Auth link
    userId: v.optional(v.string()), // Better Auth user ID
    // Profile
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    image: v.optional(v.string()),
    username: v.optional(v.union(v.string(), v.null())),
    bio: v.optional(v.string()),
    // Role & Status
    role: v.optional(v.string()), // "user" | "creator" | "brand" | "admin"
    status: v.optional(v.string()), // "active" | "suspended" | "banned"
    // Flags
    isVerified: v.optional(v.boolean()),
    isBrandEligible: v.optional(v.boolean()),
    isFeatured: v.optional(v.boolean()),
    // Counts
    followersCount: v.optional(v.number()),
    followingCount: v.optional(v.number()),
    // Misc
    pushToken: v.optional(v.string()),
    socialLinks: v.optional(v.any()),
    acceptedTermsAt: v.optional(v.number()),
    acceptedGuidelinesAt: v.optional(v.number()),
    onboardingComplete: v.optional(v.boolean()),
    // Creator-specific fields (inline for simplicity)
    subscriberGoal: v.optional(v.number()),
    tipGoal: v.optional(v.number()),
    minBrandOffer: v.optional(v.number()),
    acceptsBrandPlacements: v.optional(v.boolean()),
    subscriptionPrice: v.optional(v.number()),
    // Creator application
    isCreatorRequestPending: v.optional(v.boolean()),
    creatorApplicationStatus: v.optional(v.string()),
    creatorApplicationNote: v.optional(v.string()),
    creatorApplicationDate: v.optional(v.number()),
    creatorApplicationSocials: v.optional(v.object({
      instagram: v.optional(v.string()),
      tiktok: v.optional(v.string()),
      twitter: v.optional(v.string()),
      youtube: v.optional(v.string()),
    })),
    isCreatorApproved: v.optional(v.boolean()),
    // Creator tiers & limits
    creatorTier: v.optional(v.string()), // "free" | "pro"
    isCreatorPro: v.optional(v.boolean()),
    creatorProExpiresAt: v.optional(v.number()),
    dailyStreamMinutesUsed: v.optional(v.number()),
    dailyStreamMinutesDate: v.optional(v.string()),
    maxDailyStreamMinutes: v.optional(v.number()),
    totalLifetimeStreamMinutes: v.optional(v.number()),
    // Brand eligibility
    brandEligibilityStatus: v.optional(v.string()),
    brandEligibilityChecks: v.optional(v.object({
      followersOk: v.optional(v.boolean()),
      liveMinutesOk: v.optional(v.boolean()),
      profileOk: v.optional(v.boolean()),
      strikesOk: v.optional(v.boolean()),
      payoutOk: v.optional(v.boolean()),
      accountAgeOk: v.optional(v.boolean()),
      streamsCountOk: v.optional(v.boolean()),
    })),
    brandEligibilityUpdatedAt: v.optional(v.number()),
    allowBrandContact: v.optional(v.boolean()),
    // Moderation
    suspendedReason: v.optional(v.string()),
    strikesActiveCount: v.optional(v.number()),
    banned: v.optional(v.boolean()),
    banReason: v.optional(v.string()),
    banExpires: v.optional(v.union(v.number(), v.string())),
    // Metrics snapshots
    payoutSetupComplete: v.optional(v.boolean()),
    totalLiveMinutes30d: v.optional(v.number()),
    streamsCount30d: v.optional(v.number()),
    avgConcurrentViewers30d: v.optional(v.number()),
    hdSubsOnly: v.optional(v.boolean()),
    onboardingChecklist: v.optional(v.object({
      profileSetup: v.optional(v.boolean()),
      firstStream: v.optional(v.boolean()),
      addedSocials: v.optional(v.boolean()),
      firstFollower: v.optional(v.boolean()),
      firstSubscriber: v.optional(v.boolean()),
    })),
    // Timestamps
    createdAt: v.optional(v.union(v.number(), v.string())),
    updatedAt: v.optional(v.union(v.number(), v.string())),
    // Legacy compat
    id: v.optional(v.string()),
    emailVerified: v.optional(v.union(v.boolean(), v.number(), v.string(), v.null())),
    twoFactorEnabled: v.optional(v.boolean()),
  })
  .index("by_userId", ["userId"])
  .index("by_username", ["username"])
  .index("by_role", ["role"])
  .index("by_status", ["status"])
  .index("by_role_and_status", ["role", "status"])
  .index("by_isVerified", ["isVerified"])
  .index("by_isBrandEligible", ["isBrandEligible"])
  .index("by_isFeatured", ["isFeatured"])
  .index("by_brandEligibilityStatus", ["brandEligibilityStatus"])
  .index("by_isCreatorRequestPending", ["isCreatorRequestPending"])
  .index("by_creatorApplicationStatus", ["creatorApplicationStatus"])
  .index("email", ["email"])
  .searchIndex("search_name", { searchField: "name" }),

  // ── Creators (separate table for creator-specific data) ────
  creators: defineTable({
    userId: v.id("users"),
    tier: v.string(), // "free" | "pro"
    verification: v.string(), // "pending" | "approved" | "rejected"
    categories: v.array(v.string()),
    region: v.optional(v.string()),
    metricsSnapshot: v.optional(v.object({
      totalStreams: v.optional(v.number()),
      totalLiveMinutes: v.optional(v.number()),
      avgViewers: v.optional(v.number()),
      followersCount: v.optional(v.number()),
      subscriberCount: v.optional(v.number()),
    })),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_tier", ["tier"])
  .index("by_verification", ["verification"])
  .index("by_tier_and_verification", ["tier", "verification"]),

  // ── Brands (separate table for brand-specific data) ────────
  brands: defineTable({
    userId: v.id("users"),
    tier: v.string(), // "free" | "pro" | "premium"
    offerLimitMonthly: v.number(),
    offersUsedThisMonth: v.number(),
    offersResetAt: v.number(), // timestamp for monthly reset
    companyName: v.optional(v.string()),
    website: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_tier", ["tier"]),

  // ── Live Streams ───────────────────────────────────────────
  streams: defineTable({
    creatorId: v.optional(v.id("users")),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    category: v.optional(v.string()),
    thumbnailUrl: v.optional(v.string()),
    status: v.optional(v.string()), // "starting" | "live" | "offline" | "ended"
    type: v.optional(v.string()), // "public" | "members_only"
    viewerCount: v.optional(v.number()),
    viewerCountSnapshot: v.optional(v.number()),
    startedAt: v.optional(v.union(v.number(), v.null())),
    endedAt: v.optional(v.number()),
    scheduledFor: v.optional(v.union(v.number(), v.null())),
    pinnedSponsorshipId: v.optional(v.id("sponsorships")),
    overlaySponsorshipId: v.optional(v.id("sponsorships")),
    playbackId: v.optional(v.string()),
    rtmpUrl: v.optional(v.string()),
    streamKey: v.optional(v.string()),
    muxLiveStreamId: v.optional(v.string()),
    scheduledStart: v.optional(v.number()),
    chatMode: v.optional(v.string()),
    slowMode: v.optional(v.boolean()),
    slowModeInterval: v.optional(v.number()),
    hdSubsOnly: v.optional(v.boolean()),
    tipGoal: v.optional(v.number()),
    isTrending: v.optional(v.boolean()),
    durationMinutes: v.optional(v.number()),
    supportGoal: v.optional(v.number()),
  })
  .index("by_creator", ["creatorId"])
  .index("by_status", ["status"])
  .index("by_status_startedAt", ["status", "startedAt"])
  .index("by_muxLiveStreamId", ["muxLiveStreamId"])
  .index("by_category", ["category"])
  .index("by_category_status_startedAt", ["category", "status", "startedAt"])
  .index("by_scheduled", ["scheduledFor"])
  .searchIndex("search_title", { searchField: "title" }),

  // ── Offers (Brand → Creator deals) ─────────────────────────
  offers: defineTable({
    brandId: v.id("users"),
    creatorId: v.id("users"),
    amount: v.number(), // cents
    currency: v.string(), // "USD"
    placementType: v.string(), // "overlay" | "pinned_chat" | "shoutout" | "custom"
    durationMins: v.number(),
    scheduledFor: v.number(), // timestamp — must be in the future
    ctaUrl: v.string(), // must be https://
    message: v.optional(v.string()),
    status: v.string(), // "draft" | "sent" | "pending" | "accepted" | "declined" | "countered" | "expired" | "completed"
    counterAmount: v.optional(v.number()),
    counterMessage: v.optional(v.string()),
    declineReason: v.optional(v.string()),
    completedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_brandId", ["brandId"])
  .index("by_creatorId", ["creatorId"])
  .index("by_status", ["status"])
  .index("by_brandId_and_status", ["brandId", "status"])
  .index("by_creatorId_and_status", ["creatorId", "status"])
  .index("by_brandId_and_createdAt", ["brandId", "createdAt"]),

  // ── Platform Subscriptions (unified) ───────────────────────
  platformSubscriptions: defineTable({
    userId: v.id("users"),
    product: v.string(), // "creator_pro" | "brand_pro" | "brand_premium"
    status: v.string(), // "active" | "canceled" | "past_due" | "expired"
    provider: v.string(), // "stripe" | "apple" | "google"
    priceMonthly: v.number(), // cents
    startedAt: v.number(),
    endsAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
  .index("by_userId", ["userId"])
  .index("by_userId_and_product", ["userId", "product"])
  .index("by_status", ["status"]),

  // ── Admin Audit Log ────────────────────────────────────────
  adminAudit: defineTable({
    adminUserId: v.id("users"),
    action: v.string(), // "ban_user" | "unban_user" | "suspend_user" | "force_expire_offer" | "mark_offer_completed" | etc.
    targetType: v.string(), // "user" | "offer" | "stream" | "report"
    targetId: v.string(), // ID of the target document
    before: v.optional(v.any()), // snapshot before change
    after: v.optional(v.any()), // snapshot after change
    reason: v.optional(v.string()),
    createdAt: v.number(),
  })
  .index("by_adminUserId", ["adminUserId"])
  .index("by_action", ["action"])
  .index("by_targetType_and_targetId", ["targetType", "targetId"]),

  // ── Reports (user/stream/message) ──────────────────────────
  reports: defineTable({
    reporterId: v.optional(v.id("users")),
    reportedUserId: v.optional(v.id("users")),
    targetType: v.optional(v.string()), // "user" | "stream" | "message"
    targetId: v.optional(v.string()),
    reason: v.optional(v.string()),
    description: v.optional(v.string()),
    status: v.optional(v.union(v.string(), v.null())), // "open" | "closed"
    createdAt: v.optional(v.number()),
  })
  .index("by_reporter", ["reporterId"])
  .index("by_reported", ["reportedUserId"])
  .index("by_status", ["status"])
  .index("by_targetType_and_status", ["targetType", "status"]),


  // ═══════════════════════════════════════════════════════════
  // EXISTING TABLES (preserved for frontend compatibility)
  // ═══════════════════════════════════════════════════════════

  streamViewers: defineTable({
    streamId: v.id("streams"),
    visitorId: v.string(),
    userId: v.optional(v.string()),
    joinedAt: v.number(),
    lastHeartbeat: v.number(),
  })
  .index("by_stream", ["streamId"])
  .index("by_stream_and_visitor", ["streamId", "visitorId"]),

  promotionRequests: defineTable({
    brandId: v.optional(v.id("users")),
    creatorId: v.optional(v.id("users")),
    campaignName: v.optional(v.string()),
    budgetMin: v.optional(v.number()),
    budgetMax: v.optional(v.number()),
    deliverables: v.optional(v.array(v.string())),
    scheduleStart: v.optional(v.number()),
    scheduleEnd: v.optional(v.number()),
    message: v.optional(v.string()),
    status: v.optional(v.string()),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
  .index("by_creator", ["creatorId"])
  .index("by_brand", ["brandId"])
  .index("by_status", ["status"])
  .index("by_creator_and_status", ["creatorId", "status"]),

  emotes: defineTable({
    name: v.string(),
    shortcode: v.string(),
    keywords: v.array(v.string()),
    type: v.string(),
    emoji: v.optional(v.string()),
    url: v.optional(v.string()),
    tierRequired: v.string(),
    packName: v.string(),
    sortOrder: v.optional(v.number()),
  })
  .index("by_pack", ["packName"])
  .index("by_tier", ["tierRequired"]),

  eligibilityConfig: defineTable({
    minFollowers: v.number(),
    minLiveMinutesLast30d: v.number(),
    profileCompleteRequired: v.boolean(),
    noActiveStrikesRequired: v.boolean(),
    payoutSetupRequired: v.boolean(),
    minAccountAgeDays: v.number(),
    minStreamsLast30d: v.optional(v.number()),
    minStreamsEnabled: v.optional(v.boolean()),
  }),

  brandShortlists: defineTable({
    brandId: v.id("users"),
    creatorId: v.id("users"),
    createdAt: v.number(),
  })
  .index("by_brand", ["brandId"])
  .index("by_brand_and_creator", ["brandId", "creatorId"]),

  follows: defineTable({
    followerId: v.optional(v.id("users")),
    creatorId: v.optional(v.id("users")),
    streak: v.optional(v.number()),
    longestStreak: v.optional(v.number()),
    lastWatchedAt: v.optional(v.number()),
  })
  .index("by_follower", ["followerId"])
  .index("by_creator", ["creatorId"])
  .index("by_follower_and_creator", ["followerId", "creatorId"]),

  subscriptions: defineTable({
    subscriberId: v.optional(v.id("users")),
    creatorId: v.optional(v.id("users")),
    status: v.optional(v.string()),
    tier: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    founderBadgeNumber: v.optional(v.number()),
  })
  .index("by_subscriber", ["subscriberId"])
  .index("by_creator", ["creatorId"])
  .index("by_subscriber_and_creator", ["subscriberId", "creatorId"]),

  brandSubscriptions: defineTable({
    brandId: v.id("users"),
    plan: v.string(),
    status: v.string(),
    priceMonthly: v.number(),
    startedAt: v.number(),
    expiresAt: v.number(),
    maxOffersPerMonth: v.number(),
    offersUsedThisMonth: v.number(),
    offersResetAt: v.number(),
    fullCreatorAccess: v.boolean(),
    advancedFilters: v.boolean(),
    campaignAnalytics: v.boolean(),
  })
  .index("by_brandId", ["brandId"])
  .index("by_status", ["status"]),

  creatorSubscriptions: defineTable({
    creatorId: v.id("users"),
    plan: v.string(),
    status: v.string(),
    priceMonthly: v.number(),
    startedAt: v.number(),
    expiresAt: v.number(),
  })
  .index("by_creatorId", ["creatorId"])
  .index("by_status", ["status"]),

  escrowTransactions: defineTable({
    sponsorshipId: v.id("sponsorships"),
    brandId: v.id("users"),
    creatorId: v.id("users"),
    amount: v.number(),
    platformCommission: v.number(),
    creatorPayout: v.number(),
    commissionRate: v.number(),
    status: v.string(),
    heldAt: v.number(),
    releasedAt: v.optional(v.number()),
    note: v.optional(v.string()),
  })
  .index("by_sponsorshipId", ["sponsorshipId"])
  .index("by_brandId", ["brandId"])
  .index("by_creatorId", ["creatorId"])
  .index("by_status", ["status"]),

  commissionConfig: defineTable({
    defaultRate: v.number(),
    minRate: v.number(),
    maxRate: v.number(),
    updatedAt: v.number(),
    updatedBy: v.optional(v.id("users")),
  }),

  campaignAnalytics: defineTable({
    sponsorshipId: v.id("sponsorships"),
    streamId: v.optional(v.id("streams")),
    brandId: v.id("users"),
    creatorId: v.id("users"),
    impressions: v.number(),
    clicks: v.optional(v.number()),
    durationMinutes: v.number(),
    totalSpend: v.number(),
    platformRevenue: v.number(),
    creatorRevenue: v.number(),
    completedAt: v.number(),
  })
  .index("by_sponsorshipId", ["sponsorshipId"])
  .index("by_brandId", ["brandId"])
  .index("by_creatorId", ["creatorId"]),

  analyticsEvents: defineTable({
    event: v.string(),
    userId: v.optional(v.id("users")),
    data: v.optional(v.any()),
    createdAt: v.number(),
  })
  .index("by_event", ["event"])
  .index("by_userId", ["userId"]),

  messages: defineTable({
    streamId: v.optional(v.id("streams")),
    userId: v.optional(v.id("users")),
    content: v.optional(v.string()),
    type: v.optional(v.string()),
    isSubscriber: v.optional(v.boolean()),
    isMuted: v.optional(v.boolean()),
    tier: v.optional(v.string()),
    createdAt: v.optional(v.number()),
  })
  .index("by_stream", ["streamId"]),

  clips: defineTable({
    streamId: v.optional(v.id("streams")),
    creatorId: v.optional(v.id("users")),
    clipperId: v.optional(v.union(v.id("users"), v.null())),
    title: v.optional(v.string()),
    url: v.optional(v.string()),
    thumbnailUrl: v.optional(v.string()),
    views: v.optional(v.number()),
    createdAt: v.optional(v.number()),
  })
  .index("by_stream", ["streamId"])
  .index("by_creator", ["creatorId"])
  .index("by_clipper", ["clipperId"]),

  sponsorships: defineTable({
    brandId: v.optional(v.id("users")),
    creatorId: v.optional(v.id("users")),
    status: v.optional(v.string()),
    requestMessage: v.optional(v.string()),
    promotionMessage: v.optional(v.string()),
    brandName: v.optional(v.string()),
    link: v.optional(v.string()),
    offerAmount: v.optional(v.number()),
    promotionType: v.optional(v.string()),
    scheduledTime: v.optional(v.number()),
    imageStorageId: v.optional(v.string()),
    counterOfferAmount: v.optional(v.number()),
    counterOfferDuration: v.optional(v.number()),
    counterOfferMessage: v.optional(v.string()),
    durationMinutes: v.optional(v.number()),
    activatedAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    platformFee: v.optional(v.number()),
    creatorPayout: v.optional(v.number()),
    paymentStatus: v.optional(v.string()),
    streamId: v.optional(v.id("streams")),
    kpiGoal: v.optional(v.string()),
    kpiTarget: v.optional(v.number()),
    commissionRate: v.optional(v.number()),
    escrowTransactionId: v.optional(v.id("escrowTransactions")),
    campaignAnalyticsId: v.optional(v.id("campaignAnalytics")),
    createdAt: v.optional(v.number()),
  })
  .index("by_brand", ["brandId"])
  .index("by_creator", ["creatorId"])
  .index("by_status", ["status"]),

  activePromotions: defineTable({
    streamId: v.optional(v.id("streams")),
    sponsorshipId: v.optional(v.id("sponsorships")),
    promotionType: v.optional(v.string()),
    brandName: v.optional(v.string()),
    promotionMessage: v.optional(v.string()),
    link: v.optional(v.string()),
    activatedAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
  })
  .index("by_stream", ["streamId"])
  .index("by_stream_and_type", ["streamId", "promotionType"])
  .index("by_stream_and_active", ["streamId", "isActive"]),

  tips: defineTable({
    tipperId: v.optional(v.id("users")),
    creatorId: v.optional(v.id("users")),
    streamId: v.optional(v.id("streams")),
    amount: v.optional(v.number()),
    message: v.optional(v.string()),
    createdAt: v.optional(v.number()),
  })
  .index("by_creator", ["creatorId"])
  .index("by_stream", ["streamId"]),

  blocks: defineTable({
    blockerId: v.optional(v.id("users")),
    blockedUserId: v.optional(v.id("users")),
    createdAt: v.optional(v.number()),
  })
  .index("by_blocker", ["blockerId"])
  .index("by_blocker_and_blocked", ["blockerId", "blockedUserId"]),

  streamReminders: defineTable({
    userId: v.optional(v.id("users")),
    creatorId: v.optional(v.id("users")),
    createdAt: v.optional(v.number()),
  })
  .index("by_user", ["userId"])
  .index("by_creator", ["creatorId"])
  .index("by_user_and_creator", ["userId", "creatorId"]),

  notifications: defineTable({
    userId: v.optional(v.id("users")),
    type: v.optional(v.string()),
    title: v.optional(v.string()),
    body: v.optional(v.string()),
    data: v.optional(v.any()),
    isRead: v.optional(v.boolean()),
    createdAt: v.optional(v.number()),
  })
  .index("by_user", ["userId"])
  .index("by_user_unread", ["userId", "isRead"]),

  memeWords: defineTable({
    streamId: v.optional(v.id("streams")),
    creatorId: v.id("users"),
    word: v.string(),
    submittedBy: v.id("users"),
    approved: v.boolean(),
    createdAt: v.number(),
  })
  .index("by_creator", ["creatorId"])
  .index("by_creator_and_approved", ["creatorId", "approved"]),

  communityPosts: defineTable({
    creatorId: v.id("users"),
    authorId: v.optional(v.string()),
    type: v.string(),
    content: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    imageUrl: v.optional(v.string()),
    clipId: v.optional(v.id("clips")),
    isPinned: v.optional(v.boolean()),
    likesCount: v.optional(v.number()),
    commentsCount: v.optional(v.number()),
    pollQuestion: v.optional(v.string()),
    pollOptions: v.optional(v.array(v.string())),
    pollVotes: v.optional(v.array(v.number())),
    pollVoteCounts: v.optional(v.array(v.number())),
    pollTotalVotes: v.optional(v.number()),
    brandName: v.optional(v.string()),
    discountCode: v.optional(v.string()),
    brandLink: v.optional(v.string()),
    createdAt: v.number(),
  })
  .index("by_creator", ["creatorId"])
  .index("by_creator_and_pinned", ["creatorId", "isPinned"]),

  communityLikes: defineTable({
    postId: v.id("communityPosts"),
    userId: v.id("users"),
    createdAt: v.number(),
  })
  .index("by_post", ["postId"])
  .index("by_post_and_user", ["postId", "userId"]),

  communityComments: defineTable({
    postId: v.id("communityPosts"),
    userId: v.id("users"),
    content: v.string(),
    createdAt: v.number(),
  })
  .index("by_post", ["postId"]),

  communityPollVotes: defineTable({
    postId: v.id("communityPosts"),
    userId: v.id("users"),
    optionIndex: v.number(),
    createdAt: v.number(),
  })
  .index("by_post", ["postId"])
  .index("by_post_and_user", ["postId", "userId"]),

  supportGoals: defineTable({
    creatorId: v.id("users"),
    goalAmount: v.number(),
    currentAmount: v.number(),
    label: v.optional(v.string()),
    resetDate: v.optional(v.number()),
  })
  .index("by_creator", ["creatorId"]),

  supporterRankings: defineTable({
    creatorId: v.id("users"),
    userId: v.string(),
    totalAmount: v.number(),
    tipsCount: v.optional(v.number()),
    subsCount: v.optional(v.number()),
    lastSupportedAt: v.optional(v.number()),
    period: v.optional(v.string()),
  })
  .index("by_creator_amount", ["creatorId", "totalAmount"])
  .index("by_creator_user", ["creatorId", "userId"]),

  infraWarnings: defineTable({
    streamId: v.id("streams"),
    creatorId: v.id("users"),
    type: v.string(),
    message: v.string(),
    severity: v.optional(v.string()),
    acknowledged: v.optional(v.boolean()),
    createdAt: v.number(),
  })
  .index("by_stream", ["streamId"])
  .index("by_creator", ["creatorId"]),

  creatorMemes: defineTable({
    creatorId: v.id("users"),
    text: v.string(),
    sortOrder: v.optional(v.number()),
    createdAt: v.number(),
  })
  .index("by_creator", ["creatorId"]),

  stickerPacks: defineTable({
    name: v.string(),
    type: v.string(),
    creatorId: v.optional(v.id("users")),
    brandId: v.optional(v.id("users")),
    brandName: v.optional(v.string()),
    brandLogoUrl: v.optional(v.string()),
    description: v.optional(v.string()),
    tierRequired: v.string(),
    isAnimated: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
    createdAt: v.number(),
  })
  .index("by_type", ["type"])
  .index("by_creator", ["creatorId"])
  .index("by_brand", ["brandId"])
  .index("by_type_and_active", ["type", "isActive"]),

  stickers: defineTable({
    packId: v.id("stickerPacks"),
    label: v.string(),
    code: v.string(),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    isAnimated: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
    createdAt: v.number(),
  })
  .index("by_pack", ["packId"]),
}, { schemaValidation: false });
