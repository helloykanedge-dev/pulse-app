# Pulse — Backend Rules (Server-Side Enforcement)

> These rules are **non-negotiable** and enforced server-side in Convex mutations.
> The frontend MUST NOT bypass these; the backend is the source of truth.

---

## 1. Plan Pricing (Source of Truth: `planConfig.ts`)

| Plan | Price | Key Limits |
|------|-------|-----------|
| Creator Free | $0/mo | 4h daily streaming, no analytics |
| Creator Pro | $29/mo | Unlimited streaming, full analytics |
| Brand Free | $0/mo | 3 offers/month |
| Brand Pro | $299/mo | Unlimited offers, full creator access |
| Brand Premium | $999/mo | Unlimited offers, campaign analytics |
| Core Subscription (Viewer) | $4.99/mo | Sub badge, clips, members-only |
| Pulse Pro (Viewer) | $9.99/mo | All Core + Pro badge, priority chat |

---

## 2. Offer Rules (`offers.ts`)

### `createOffer()`
- ❗ Brand must be **active** (not banned/suspended)
- ❗ Monthly quota enforced:
  - **Free:** max 3 offers/month
  - **Pro/Premium:** unlimited (9999)
- ❗ `ctaUrl` must be `https://` and a valid URL
- ❗ `scheduledFor` must be **in the future**
- ❗ `amount` must be positive
- ❗ `durationMins` must be positive

### `acceptOffer()` / `declineOffer()` / `counterOffer()`
- ❗ Only the **creator** owning `creatorId` can act
- ❗ Only allowed status transitions (see below)

### Status Transitions
```
draft → sent
sent → pending
pending → accepted | declined | countered | expired
accepted → completed | expired
countered → accepted | declined | expired
declined → (terminal)
expired → (terminal)
completed → (terminal)
```

---

## 3. Admin Rules (`adminConsole.ts`)

### ALL admin mutations require:
1. ✅ Caller has `role === "admin"`
2. ✅ Write to `adminAudit` table with:
   - `adminUserId` — who did it
   - `action` — what was done
   - `targetType` — user / offer / stream / report
   - `targetId` — ID of target document
   - `before` — snapshot before change
   - `after` — snapshot after change
   - `reason` — why it was done
   - `createdAt` — timestamp

### Admin Mutations
| Mutation | What it does |
|----------|-------------|
| `banUser()` | Set status=banned, writes audit |
| `unbanUser()` | Set status=active, removes ban, writes audit |
| `suspendUser()` | Set status=suspended, writes audit |
| `forceExpireOffer()` | Force offer to expired status, writes audit |
| `markOfferCompleted()` | Mark accepted offer as completed, writes audit |
| `closeReport()` | Close a report, writes audit |
| `changeUserRole()` | Change user role, writes audit |

### Admin Queries
| Query | What it returns |
|-------|----------------|
| `adminDashboardStats()` | User/stream/offer/report counts |
| `searchUsers(query)` | Search users by name or email |
| `getUserDetail(userId)` | Full user profile + related data |
| `listOffers(filters)` | All offers with optional status filter |
| `getOfferDetail(offerId)` | Full offer detail + audit history |
| `listReports(status)` | All reports with optional status filter |
| `listAuditLog(limit)` | Recent audit entries |

---

## 4. Authentication
- **Better Auth** handles all auth (email/password, Google OAuth, anonymous)
- Auth user ID is mapped to `users.userId` in the main schema
- Admin emails defined in `planConfig.ts` → `ADMIN_EMAILS`
- Protected functions use `authQuery`, `authMutation`, `authAction` from `functions.ts`

---

## 5. Data Model (Key Tables)

### Production Tables (v2)
| Table | Purpose |
|-------|---------|
| `users` | All user profiles (user/creator/brand/admin) |
| `creators` | Creator-specific data (tier, verification, categories) |
| `brands` | Brand-specific data (tier, offer quota, monthly reset) |
| `streams` | Live stream records |
| `offers` | Brand→Creator deal offers with enforcement |
| `platformSubscriptions` | Unified subscription records |
| `adminAudit` | Admin action audit trail |
| `reports` | User/stream/message reports |

---

## 6. Testing
Run `backendTests:runAllTests` from the Convex Dashboard to validate:
1. ✅ Free brand blocked from 4th offer
2. ✅ Invalid ctaUrl rejected
3. ✅ scheduledFor in past rejected
4. ✅ Non-admin blocked from admin mutations
5. ✅ Admin actions write audit log
6. ✅ Only creator can accept/decline offers
7. ✅ Status transitions enforced

---

## 7. GitHub Issues (Create These)
1. Convex init + env setup
2. Data model tables + indexes
3. Offer creation rules + quota enforcement
4. Offer status transitions + permissions
5. Admin mutations + audit log
6. Admin queries + dashboard stats
7. Basic test scripts for rule checks
8. TestFlight readiness checklist doc
