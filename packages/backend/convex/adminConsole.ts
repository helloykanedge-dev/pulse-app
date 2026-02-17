/**
 * ═══════════════════════════════════════════════════════════════
 * PULSE — Admin Console (Minimum Console)
 * ═══════════════════════════════════════════════════════════════
 * All admin mutations MUST:
 *  1. Verify caller has admin role
 *  2. Write to adminAudit before returning
 *
 * Queries:
 *  • adminDashboardStats()
 *  • searchUsers(query)
 *  • getUserDetail(userId)
 *  • listOffers(filters)
 *  • getOfferDetail(offerId)
 *  • listReports(status)
 *
 * Mutations:
 *  • banUser()
 *  • unbanUser()
 *  • suspendUser()
 *  • forceExpireOffer()
 *  • markOfferCompleted()
 */

import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { ADMIN_EMAILS } from "./planConfig";
import type { Id } from "./_generated/dataModel";

// ── Helper: Require admin ────────────────────────────────────
async function requireAdmin(ctx: any) {
  const identity = await auth.getAuthUser(ctx);
  if (!identity) throw new Error("Authentication required");

  const user = await ctx.db
    .query("users")
    .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
    .unique();

  if (!user) throw new Error("User profile not found");
  if (user.role !== "admin") throw new Error("Admin access required");

  return user;
}

// ── Helper: Write audit log ──────────────────────────────────
async function writeAudit(
  ctx: any,
  adminUserId: Id<"users">,
  action: string,
  targetType: string,
  targetId: string,
  opts?: { before?: any; after?: any; reason?: string }
) {
  await ctx.db.insert("adminAudit", {
    adminUserId,
    action,
    targetType,
    targetId,
    before: opts?.before ?? undefined,
    after: opts?.after ?? undefined,
    reason: opts?.reason ?? undefined,
    createdAt: Date.now(),
  });
}


// ═══════════════════════════════════════════════════════════════
// ADMIN QUERIES
// ═══════════════════════════════════════════════════════════════

export const adminDashboardStats = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    const admin = await requireAdmin(ctx);

    // Count users by role
    const allUsers = await ctx.db.query("users").collect();
    const totalUsers = allUsers.length;
    const totalCreators = allUsers.filter((u: any) => u.role === "creator").length;
    const totalBrands = allUsers.filter((u: any) => u.role === "brand").length;
    const totalAdmins = allUsers.filter((u: any) => u.role === "admin").length;
    const bannedUsers = allUsers.filter((u: any) => u.status === "banned").length;
    const suspendedUsers = allUsers.filter((u: any) => u.status === "suspended").length;

    // Count streams
    const allStreams = await ctx.db.query("streams").collect();
    const liveStreams = allStreams.filter((s: any) => s.status === "live").length;
    const totalStreams = allStreams.length;

    // Count offers
    const allOffers = await ctx.db.query("offers").collect();
    const pendingOffers = allOffers.filter((o: any) => o.status === "pending").length;
    const acceptedOffers = allOffers.filter((o: any) => o.status === "accepted").length;
    const completedOffers = allOffers.filter((o: any) => o.status === "completed").length;
    const totalOfferValue = allOffers.reduce((sum: number, o: any) => sum + (o.amount || 0), 0);

    // Count reports
    const allReports = await ctx.db.query("reports").collect();
    const openReports = allReports.filter((r: any) => r.status === "open").length;

    // Brands table
    const allBrandProfiles = await ctx.db.query("brands").collect();

    // Recent audit entries
    const recentAudit = await ctx.db
      .query("adminAudit")
      .order("desc")
      .take(10);

    return {
      users: {
        total: totalUsers,
        creators: totalCreators,
        brands: totalBrands,
        admins: totalAdmins,
        banned: bannedUsers,
        suspended: suspendedUsers,
      },
      streams: {
        total: totalStreams,
        live: liveStreams,
      },
      offers: {
        total: allOffers.length,
        pending: pendingOffers,
        accepted: acceptedOffers,
        completed: completedOffers,
        totalValue: totalOfferValue,
      },
      reports: {
        total: allReports.length,
        open: openReports,
      },
      brandProfiles: allBrandProfiles.length,
      recentAudit,
    };
  },
});

export const searchUsers = query({
  args: { searchQuery: v.string() },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    if (!args.searchQuery || args.searchQuery.trim().length === 0) {
      // Return first 50 users
      return await ctx.db.query("users").take(50);
    }

    // Search by name
    const byName = await ctx.db
      .query("users")
      .withSearchIndex("search_name", (q) => q.search("name", args.searchQuery))
      .take(50);

    // Search by email (exact match via index)
    const byEmail = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.searchQuery.toLowerCase()))
      .take(10);

    // Merge and deduplicate
    const seen = new Set<string>();
    const results: any[] = [];
    for (const user of [...byName, ...byEmail]) {
      if (!seen.has(user._id)) {
        seen.add(user._id);
        results.push(user);
      }
    }

    return results;
  },
});

export const getUserDetail = query({
  args: { userId: v.id("users") },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const user = await ctx.db.get(args.userId);
    if (!user) return null;

    // Get related data
    const creatorProfile = await ctx.db
      .query("creators")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();

    const brandProfile = await ctx.db
      .query("brands")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();

    const recentStreams = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.userId))
      .order("desc")
      .take(10);

    const recentOffers = await ctx.db
      .query("offers")
      .withIndex("by_creatorId", (q) => q.eq("creatorId", args.userId))
      .order("desc")
      .take(10);

    const brandOffers = await ctx.db
      .query("offers")
      .withIndex("by_brandId", (q) => q.eq("brandId", args.userId))
      .order("desc")
      .take(10);

    const auditHistory = await ctx.db
      .query("adminAudit")
      .withIndex("by_targetType_and_targetId", (q) =>
        q.eq("targetType", "user").eq("targetId", args.userId)
      )
      .order("desc")
      .take(20);

    return {
      user,
      creatorProfile,
      brandProfile,
      recentStreams,
      recentOffers,
      brandOffers,
      auditHistory,
    };
  },
});

export const listOffers = query({
  args: {
    status: v.optional(v.string()),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    let offers;
    if (args.status) {
      offers = await ctx.db
        .query("offers")
        .withIndex("by_status", (q) => q.eq("status", args.status!))
        .order("desc")
        .take(100);
    } else {
      offers = await ctx.db
        .query("offers")
        .order("desc")
        .take(100);
    }

    return Promise.all(
      offers.map(async (offer) => {
        const brand = offer.brandId ? await ctx.db.get(offer.brandId) : null;
        const creator = offer.creatorId ? await ctx.db.get(offer.creatorId) : null;
        return {
          ...offer,
          brandName: (brand as any)?.name ?? "Unknown Brand",
          creatorName: (creator as any)?.name ?? "Unknown Creator",
        };
      })
    );
  },
});

export const getOfferDetail = query({
  args: { offerId: v.id("offers") },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const offer = await ctx.db.get(args.offerId);
    if (!offer) return null;

    const brand = await ctx.db.get(offer.brandId);
    const creator = await ctx.db.get(offer.creatorId);

    const auditHistory = await ctx.db
      .query("adminAudit")
      .withIndex("by_targetType_and_targetId", (q) =>
        q.eq("targetType", "offer").eq("targetId", args.offerId)
      )
      .order("desc")
      .take(20);

    return {
      ...offer,
      brand,
      creator,
      auditHistory,
    };
  },
});

export const listReports = query({
  args: {
    status: v.optional(v.string()),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    let reports;
    if (args.status) {
      reports = await ctx.db
        .query("reports")
        .withIndex("by_status", (q) => q.eq("status", args.status!))
        .order("desc")
        .take(100);
    } else {
      reports = await ctx.db
        .query("reports")
        .order("desc")
        .take(100);
    }

    return Promise.all(
      reports.map(async (report: any) => {
        const reporter = report.reporterId ? await ctx.db.get(report.reporterId) : null;
        const reported = report.reportedUserId ? await ctx.db.get(report.reportedUserId) : null;
        return {
          ...report,
          reporterName: (reporter as any)?.name ?? "Unknown",
          reportedName: (reported as any)?.name ?? "Unknown",
        };
      })
    );
  },
});

export const listAuditLog = query({
  args: {
    limit: v.optional(v.number()),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const entries = await ctx.db
      .query("adminAudit")
      .order("desc")
      .take(args.limit ?? 50);

    return Promise.all(
      entries.map(async (entry) => {
        const admin = entry.adminUserId ? await ctx.db.get(entry.adminUserId) : null;
        return {
          ...entry,
          adminName: (admin as any)?.name ?? "Unknown Admin",
        };
      })
    );
  },
});


// ═══════════════════════════════════════════════════════════════
// ADMIN MUTATIONS (all write to adminAudit)
// ═══════════════════════════════════════════════════════════════

export const banUser = mutation({
  args: {
    targetUserId: v.id("users"),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new Error("User not found");

    const before = { status: target.status, banned: target.banned };

    await ctx.db.patch(args.targetUserId, {
      status: "banned",
      banned: true,
      banReason: args.reason,
      updatedAt: Date.now(),
    });

    await writeAudit(ctx, admin._id, "ban_user", "user", args.targetUserId, {
      before,
      after: { status: "banned", banned: true, banReason: args.reason },
      reason: args.reason,
    });

    return null;
  },
});

export const unbanUser = mutation({
  args: {
    targetUserId: v.id("users"),
    reason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new Error("User not found");

    const before = { status: target.status, banned: target.banned };

    await ctx.db.patch(args.targetUserId, {
      status: "active",
      banned: false,
      banReason: undefined,
      updatedAt: Date.now(),
    });

    await writeAudit(ctx, admin._id, "unban_user", "user", args.targetUserId, {
      before,
      after: { status: "active", banned: false },
      reason: args.reason ?? "Unbanned by admin",
    });

    return null;
  },
});

export const suspendUser = mutation({
  args: {
    targetUserId: v.id("users"),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new Error("User not found");

    const before = { status: target.status, suspendedReason: target.suspendedReason };

    await ctx.db.patch(args.targetUserId, {
      status: "suspended",
      suspendedReason: args.reason,
      updatedAt: Date.now(),
    });

    await writeAudit(ctx, admin._id, "suspend_user", "user", args.targetUserId, {
      before,
      after: { status: "suspended", suspendedReason: args.reason },
      reason: args.reason,
    });

    return null;
  },
});

export const forceExpireOffer = mutation({
  args: {
    offerId: v.id("offers"),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const offer = await ctx.db.get(args.offerId);
    if (!offer) throw new Error("Offer not found");

    const before = { status: offer.status };

    await ctx.db.patch(args.offerId, {
      status: "expired",
      updatedAt: Date.now(),
    });

    await writeAudit(ctx, admin._id, "force_expire_offer", "offer", args.offerId, {
      before,
      after: { status: "expired" },
      reason: args.reason,
    });

    return null;
  },
});

export const markOfferCompleted = mutation({
  args: {
    offerId: v.id("offers"),
    reason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const offer = await ctx.db.get(args.offerId);
    if (!offer) throw new Error("Offer not found");

    if (offer.status !== "accepted") {
      throw new Error("Only accepted offers can be marked as completed");
    }

    const before = { status: offer.status };

    await ctx.db.patch(args.offerId, {
      status: "completed",
      completedAt: Date.now(),
      updatedAt: Date.now(),
    });

    await writeAudit(ctx, admin._id, "mark_offer_completed", "offer", args.offerId, {
      before,
      after: { status: "completed" },
      reason: args.reason ?? "Marked completed by admin",
    });

    return null;
  },
});

export const closeReport = mutation({
  args: {
    reportId: v.id("reports"),
    reason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const report = await ctx.db.get(args.reportId);
    if (!report) throw new Error("Report not found");

    const before = { status: report.status };

    await ctx.db.patch(args.reportId, {
      status: "closed",
    });

    await writeAudit(ctx, admin._id, "close_report", "report", args.reportId, {
      before,
      after: { status: "closed" },
      reason: args.reason ?? "Closed by admin",
    });

    return null;
  },
});

// ── Admin: Change user role ──
export const changeUserRole = mutation({
  args: {
    targetUserId: v.id("users"),
    newRole: v.string(),
    reason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new Error("User not found");

    const validRoles = ["user", "creator", "brand", "admin"];
    if (!validRoles.includes(args.newRole)) {
      throw new Error(`Invalid role: ${args.newRole}`);
    }

    const before = { role: target.role };

    await ctx.db.patch(args.targetUserId, {
      role: args.newRole,
      updatedAt: Date.now(),
    });

    await writeAudit(ctx, admin._id, "change_role", "user", args.targetUserId, {
      before,
      after: { role: args.newRole },
      reason: args.reason ?? `Role changed to ${args.newRole}`,
    });

    return null;
  },
});
