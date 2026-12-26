# Page maps

Each route tree under `src/app` has a README beside its code that maps how its pages are built: every component from the layouts down, marked as rendered on the server, a cached read, streamed behind a Suspense boundary, or a client island, with the server actions and reads each part uses and how its caches are cleared.

A PR that changes a page's tree (a component, a Suspense or client boundary, a cache tag, an action) updates that tree's README in the same PR. Each README names the commit it was last read from.

There is no `src/app/layout.tsx`. Each route group's own layout draws `<html>`.

| Tree | Routes | Map |
| --- | --- | --- |
| Guest area | `/`, `/help`, `/legal`, `/contact`, `/accessibility`, `/picks`, `/guide`, `/hosts`, `/gifts`, private sessions, not-found pages | [`(guest)/README.md`](<(guest)/README.md>) |
| Browse | `/new-york/browse`, `/new-york/neighborhoods/[neighborhood]`, `/new-york/things-to-do/[category]` | [`(guest)/new-york/README.md`](<(guest)/new-york/README.md>) |
| Experience page | `/experiences/[slugAndId]` | [`(guest)/experiences/[slugAndId]/README.md`](<(guest)/experiences/[slugAndId]/README.md>) |
| Sign-in and account | `/sign-in`, `/sign-in/confirm`, `/account` | [`(guest)/sign-in/README.md`](<(guest)/sign-in/README.md>) |
| Checkout | `/checkout/[holdId]` | [`(checkout)/checkout/README.md`](<(checkout)/checkout/README.md>) |
| Confirmation, manage and review | `/orders/[reference]`, `/manage/[token]`, `/review/[reference]/[token]` | [`(checkout)/(site)/README.md`](<(checkout)/(site)/README.md>) |
| Host area | `/host/*` | [`(host)/README.md`](<(host)/README.md>) |
| Ops area | `/ops/*` | [`(ops)/README.md`](<(ops)/README.md>) |

## Metadata routes

These two routes sit outside every group. Both render per request and pass through the proxy, which sends `X-Robots-Tag: noindex, nofollow` while the site is not indexable (`isSiteIndexable` in [`lib/seo.ts`](../lib/seo.ts): `SITE_INDEXING=on` and not a preview deployment). A token page keeps its own stronger value.

| Route | File | What it answers |
| --- | --- | --- |
| `/robots.txt` | [`robots.ts`](robots.ts) | Not indexable: everything disallowed, no sitemap. Indexable: the public pages, with the private paths disallowed and the three sitemaps listed. |
| `/sitemap/pages.xml`, `/sitemap/experiences.xml`, `/sitemap/guides.xml` | [`sitemap.ts`](sitemap.ts) over [`server/sitemap.ts`](../server/sitemap.ts) | The same in both modes, with addresses built from `APP_URL`. A failed read is an error answer. |

| Sitemap read | Profile and tags | Reaches |
| --- | --- | --- |
| Collections (Picks and the gift guide) | `editorial`, `home` and `giftGuide` | A Pick or gift guide publish or take-down. |
| Category and neighborhood names (`getFilterOptions`) | `editorial`, `taxonomy` | A taxonomy change. |
| Each term's copy (`getLandingData`) | `editorial`, `category:<slug>` or `neighborhood:<slug>`, and `taxonomy` | A copy publish or a taxonomy change. |
| Live and guide-only listings | `catalog`, `catalog` | A listing published, edited or taken down. |
| Gifts switch (`getCachedGuestSettings`) | `settings`, `settings` | The gift guide is listed only while gifts are on. |

`lastmod` is written only for Picks, the gift guide, and category or neighborhood pages with published copy, from that record's `updatedAt`.

Canonical addresses are relative paths resolved against `metadataBase` (`APP_URL`), which the guest layout sets. Each tree's map says which of its pages name one. Google reads a canonical only from `<head>`, so [`next.config.ts`](../../next.config.ts) adds Googlebot to `htmlLimitedBots`: its metadata is rendered in the head instead of streamed into the body.

## API routes

The route handlers under `api/` sit outside every group too. The proxy does not run on them.

| Route | Methods it answers | What it does | Mapped in |
| --- | --- | --- | --- |
| [`/api/auth/[...all]`](<api/auth/[...all]/route.ts>) | GET, POST | Better Auth: asks for a sign-in link and verifies it. | [sign-in](<(guest)/sign-in/README.md>) |
| [`/api/auth/confirm-sign-in`](api/auth/confirm-sign-in/route.ts) | POST | The sign-in confirm page's form. | [sign-in](<(guest)/sign-in/README.md>) |
| [`/api/auth/end-session`](api/auth/end-session/route.ts) | POST | Sign out. | [sign-in](<(guest)/sign-in/README.md>) |
| [`/api/pulse`](api/pulse/route.ts) | POST (other methods are refused) | Runs the background jobs and cleanup; needs `PULSE_SECRET`. | here only |
| [`/api/webhooks/payments`](api/webhooks/payments/route.ts) | POST | Signed payment provider events. | [checkout](<(checkout)/checkout/README.md>) |
| [`/api/webhooks/email`](api/webhooks/email/route.ts) | POST | Email delivery events. | here only |

Rendered views of the same maps: https://defaultdave.github.io/ramble-pm/maps/
