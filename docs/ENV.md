# Pulse — Environment Variables

## Convex (auto-provisioned by Bloom)
| Variable | Description | Required |
|----------|-------------|----------|
| `CONVEX_DEPLOYMENT` | Convex deployment URL | ✅ |

## Authentication (auto-provisioned by Bloom)
| Variable | Description | Required |
|----------|-------------|----------|
| `SITE_URL` | App URL for auth redirects | ✅ |
| `BETTER_AUTH_SECRET` | Secret for Better Auth sessions | ✅ |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | ✅ |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | ✅ |
| `GITHUB_CLIENT_ID` | GitHub OAuth client ID | Optional |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth client secret | Optional |
| `APPLE_CLIENT_ID` | Apple OAuth client ID | Optional |
| `APPLE_CLIENT_SECRET` | Apple OAuth client secret | Optional |

## Live Streaming
| Variable | Description | Required |
|----------|-------------|----------|
| `MUX_TOKEN_ID` | Mux API token ID | ✅ |
| `MUX_TOKEN_SECRET` | Mux API token secret | ✅ |

## Payments (Phase 2)
| Variable | Description | Required |
|----------|-------------|----------|
| `STRIPE_SECRET_KEY` | Stripe secret key (brand payments) | Phase 2 |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret | Phase 2 |
| `REVENUECAT_API_KEY` | RevenueCat API key (IAP) | Phase 2 |

## Notes
- **Never commit secrets** to the repo.
- All Bloom-provisioned variables are set automatically.
- For custom OAuth credentials, update in the Bloom app settings.
- For Mux/Stripe, set in the Convex Dashboard → Environment Variables.
