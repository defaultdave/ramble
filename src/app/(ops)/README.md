# Ops area page map

`/ops`, `/ops/mailbox`, `/ops/mailbox/[id]`, `/ops/dev`, `/ops/hosts`, `/ops/hosts/new`, `/ops/hosts/[id]`, `/ops/experiences`, `/ops/experiences/new`, `/ops/experiences/[id]`, `/ops/experiences/[id]/availability`, `/ops/editorial`, `/ops/editorial/new`, `/ops/editorial/[id]`, `/ops/editorial/home`, `/ops/editorial/home/[position]`, `/ops/editorial/collections`, `/ops/editorial/collections/new`, `/ops/editorial/collections/[id]`, `/ops/editorial/pages`, `/ops/editorial/pages/[kind]/[id]`, `/ops/editorial/guides`, `/ops/editorial/guides/[id]`, `/ops/editorial/legal`, `/ops/editorial/legal/[doc]`, `/ops/editorial/legal/[doc]/[id]`, `/ops/editorial/taxonomy`, `/ops/editorial/taxonomy/[kind]/new`, `/ops/editorial/taxonomy/[kind]/[id]`, `/ops/review`, `/ops/review/[id]`, `/ops/reviews`, `/ops/sessions`, `/ops/sessions/[sessionId]`, `/ops/bookings`, `/ops/bookings/[id]`, `/ops/staff`, `/ops/support`, `/ops/requests`, `/ops/audit`, `/ops/settings`, and any other address under `/ops`

Read from main at cd8c855 (2026-12-26). A PR that changes this tree (a component, a Suspense or client boundary, a cache tag, an action) updates this file in the same PR.

## Legend

server = rendered on the server per request; cached = `'use cache'` read; streamed = inside a Suspense boundary; client = `'use client'` island; action = server action.

Ops pages read the signed-in caller, so none is cached or prerendered, and no node below is a cached read. They render per request. The nav in the shared layout streams, and the editorial routes have `loading.tsx` files, which put their pages inside Suspense; nothing else uses it. Forms post straight to server actions, and the result comes back as a `?notice=` code on a redirect, so the pages need no client state. A dotted edge is a data read or an action call. Server nodes marked DB read are Postgres reads in `src/server/db`, and pure lib nodes are plain functions in `src/lib`.

## Render tree

Every page is a server component. Apart from the catch-all, each awaits `readOpsCaller()` first, together with its search params, route params and cookies where it uses them, then runs the role gate, then its reads. The gate is shown only where it differs. Each diagram has one `Button` node standing for every submit button on the page.

### Shared layout

Used by every page below.
```mermaid
flowchart TD
    lay["OpsLayout<br/>own root, noindex"]:::server
    shell["SiteShell"]:::server
    nav["OpsAreaNav<br/>inside Suspense"]:::streamed
    caller["readOpsCaller"]:::server
    hold["holdsOpsRole and opsNavLinks"]:::server
    opsnav["OpsNav"]:::server
    page["Route page<br/>children of main"]:::server
    rpr["RenderPerRequest"]:::server
    gerr["GroupError"]:::client
    enot["ErrorNotice<br/>client code, no directive"]:::client
    nf["NotFound"]:::server
    nfn["NotFoundNotice"]:::server
    lay --> shell
    lay --> rpr
    shell --> nav
    nav -.-> caller
    nav --> hold
    shell --> opsnav
    shell --> page
    lay --> gerr
    gerr --> enot
    lay --> nf
    nf --> nfn
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| OpsLayout | server | [src/app/(ops)/layout.tsx](layout.tsx) | Its own root: html, fonts, base styles, `robots: noindex`. It is not the guest layout. `instant = false`. |
| SiteShell | server | [src/components/SiteShell.tsx](../../components/SiteShell.tsx) | Skip link, header (brand link and the word Operations), main, footer. No account control, no banner. |
| OpsAreaNav | streamed | [src/app/(ops)/OpsAreaNav.tsx](OpsAreaNav.tsx) | Inside `Suspense fallback={null}`. Reads the caller, so it streams. Renders nothing unless the caller holds `ops`. It is not a gate. |
| readOpsCaller | server (DB read) | [src/server/opsCaller.ts](../../server/opsCaller.ts) | Wraps `getCaller()`. A failure is logged and becomes the anonymous caller, never a role. |
| holdsOpsRole and opsNavLinks | server (pure lib) | [src/lib/opsNav.ts](../../lib/opsNav.ts) | Roles must include `ops`; `admin` is not enough. Twenty links: Dashboard, Mailbox, Hosts, Experiences, Editorial, Home page, Collections, Page copy, Guide entries, Legal documents, Categories and neighborhoods, Support, Private requests, Review queue, Guest reviews, Staff, Sessions, Audit log, Bookings, Settings. The test console is not listed. |
| OpsNav | server | [src/components/OpsShell/OpsShell.tsx](../../components/OpsShell/OpsShell.tsx) | A `nav` of plain links. |
| Route page | server |  | Every ops page below. The layout does not wrap it in Suspense. Only the editorial routes have a `loading.tsx` boundary around the page. |
| RenderPerRequest | server | [src/app/renderPerRequest.tsx](../renderPerRequest.tsx) | Sits beside the shell, awaits `connection()`, renders nothing. Pins the whole tree to per-request rendering so every script carries the CSP nonce. |
| GroupError | client | [src/app/(ops)/error.tsx](error.tsx) | The route group's error boundary, with a retry. |
| ErrorNotice | client | [src/components/ErrorNotice.tsx](../../components/ErrorNotice.tsx) | Message and retry button. It has no directive of its own, but it is client code because the boundary imports it. |
| NotFound | server | [src/app/(ops)/not-found.tsx](not-found.tsx) | Renders `NotFoundNotice`. |
| NotFoundNotice | server | [src/components/NotFoundNotice.tsx](../../components/NotFoundNotice.tsx) | The message shown for a missing page. |

### Parts every page reuses

Named once here. The page trees below list only what is particular to them.

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| PageHeading | server | [src/components/PageHeading.tsx](../../components/PageHeading.tsx) | Every page's `header` and `h1`; the page body is its children. |
| OpsAccessDenied | server | [src/components/OpsShell/OpsShell.tsx](../../components/OpsShell/OpsShell.tsx) | What every gated page returns for a non-ops caller: a short message and a Sign in `ButtonLink` that returns to the page. The status stays 200. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| DataTable, SearchField, StatusBadge, StatusFilterBar | server | [src/components/DataTable](../../components/DataTable), [SearchField](../../components/SearchField), [StatusBadge](../../components/StatusBadge) | Tables, search forms (a GET form, so the query lives in the address), status chips and filter links. All server components. |
| Input, Select, Textarea, CheckField, EmailField, HiddenFields | server | [src/components](../../components) | Form fields. Server components; forms are plain `<form action={serverAction}>`. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| ButtonLink | server | [src/components/Button/ButtonLink.tsx](../../components/Button/ButtonLink.tsx) | A link styled as a button. Server component; it imports only the types from `Button`. |

### The role gate

1. Page: `readOpsCaller()` then `holdsOpsRole(roles)`. Only the `ops` role passes; `admin` does not. A failure returns `OpsAccessDenied` with a Sign in link, status 200.
2. Read: the `src/server/db` functions that serve ops data check the role again and throw `ForbiddenError`. Most require `ops` (`requireOpsUserId` or `requireRole(Role.Ops)`). The editorial, settings, legal and taxonomy functions use `requireStaff`, which also admits `admin` (their settings, legal and taxonomy writes then require `ops`), and `readInvitableOrderRows` admits both. `readRecentJobs`, `listCancellationTiers` and the cookie read `readTestClock` check nothing. Nor do `listMailboxSummaries` and `findMailboxMessage`: their gate is in `loadMailbox` and `loadMailboxMessage` (`src/server/ports/email/mailbox.ts`). The page check is a courtesy; the one in the data layer is the gate.
3. Action: `opsCallerOrLeave(path)` runs first. A non-ops caller is redirected to the list page, where they see the refusal. The proxy does not gate `/ops`; it only writes the CSP.
4. Exceptions: the mailbox also admits a holder of the shared-secret cookie off production. The test console admits `ops` or `admin`, and shuts on a production deployment.

### Audit logging

- Writes: each change writes its audit row with `writeAudit(tx)` in the same transaction, so the row exists exactly when the change does. A change that differs by nothing writes neither.
- Reads: sensitive reads are recorded with `recordAudit` before they return. These are the ops home, hosts (list, one, new form), sessions (list, one), bookings (list, one), staff, support, private requests, audit view, and mailbox (list, message, unlock).
- Settings saves are writes: `updateSettings` writes one `settings.changed` row, with the old and new numbers and the new value of a switch, and only flags a changed banner. A save of the stored values writes none. Reading the settings page writes none. The form carries the version (the row's update stamp to the microsecond) it was opened at, so a save from a page opened before another save changes nothing.
- Not recorded: the landing's counts and its latest audit rows (the visit is), experiences, review, guest reviews (list), availability, editorial pages, host suspension state, and the whole test console, including the demo data reset.

### Tools

The area home, the dev mailbox, the test console and the catch-all.
```mermaid
flowchart TD
    home["OperationsPage<br/>/ops"]:::server
    rec["recordOpsAccess"]:::server
    links["opsLandingLinks"]:::server
    counts["Counts and recent audit rows<br/>five counts, one audit read"]:::server
    tiles["dashboardTiles"]:::server
    land["OpsLanding"]:::server
    dash["OpsDashboard"]:::server
    mb["MailboxPage<br/>/ops/mailbox"]:::server
    lm["loadMailbox"]:::server
    unl["MailboxUnlockForm"]:::server
    btn1["Button<br/>client submit buttons"]:::client
    unlact["unlockDevMailbox"]:::action
    mlist["MailboxList"]:::server
    mm["MailboxMessagePage<br/>/ops/mailbox/id"]:::server
    lmm["loadMailboxMessage"]:::server
    mmv["MailboxMessageView"]:::server
    dev["OpsDevPage<br/>/ops/dev"]:::server
    jobs["readRecentJobs"]:::server
    invitable["readInvitableOrderRows"]:::server
    clock["readTestClock"]:::server
    an2["ActionNotice"]:::server
    con["OpsDevConsole"]:::server
    dt2["DataTable"]:::server
    btn2["Button<br/>client submit buttons"]:::client
    runjob["runOpsJobAction"]:::action
    drain["drainOpsJobsAction and runOpsPulseAction"]:::action
    setclock["setOpsClockAction"]:::action
    reset["resetDemoDataAction"]:::action
    sendinvite["sendReviewInviteAction"]:::action
    unk["UnknownPage<br/>/ops/..."]:::server
    nfpr["notFoundPerRequest"]:::server
    home -.-> rec
    home -.-> links
    home -.-> counts
    home --> tiles
    home --> land
    land --> dash
    mb -.-> lm
    mb --> unl
    mb --> mlist
    unl --> btn1
    btn1 -.-> unlact
    mm -.-> lmm
    mm --> mmv
    dev -.-> jobs
    dev -.-> invitable
    dev -.-> clock
    dev --> an2
    dev --> con
    con --> dt2
    con --> btn2
    btn2 -.-> runjob
    btn2 -.-> drain
    btn2 -.-> setclock
    btn2 -.-> reset
    btn2 -.-> sendinvite
    unk -.-> nfpr
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| OperationsPage | server | [src/app/(ops)/ops/page.tsx](ops/page.tsx) | Gate, then records that ops opened the area, then reads the counts and the latest audit rows. |
| recordOpsAccess | server (DB read) | [src/server/db/audit.ts](../../server/db/audit.ts) | Audited: `ops.accessed`. Throws for a non-ops caller, as a second check. |
| opsLandingLinks | server (pure lib) | [src/lib/opsNav.ts](../../lib/opsNav.ts) | Every link but Dashboard. |
| Counts and recent audit rows | server (DB read) | [src/server/db/opsDashboard.ts](../../server/db/opsDashboard.ts) | Read in parallel after the visit is recorded, each for the ops caller: experiences in review, bookings with a failed refund, open support requests, sessions starting today in New York (`countOpsPrivateRequests` in [privateRequests.ts](../../server/db/privateRequests.ts) counts every private request received), and the newest five audit rows. Not audited one by one: the visit is. A failed read fails the page. |
| dashboardTiles | server (pure lib) | [src/lib/opsDashboard.ts](../../lib/opsDashboard.ts) | The five counts as tiles in a fixed order: label, queue link (filtered for refund-failed and open support), the count in words, and whether it needs attention. The sessions-today window is `zonedDayWindow` in [src/lib/zonedDay.ts](../../lib/zonedDay.ts). |
| OpsLanding | server | [src/components/OpsShell/OpsShell.tsx](../../components/OpsShell/OpsShell.tsx) | Heading, its children (the dashboard), and a list of areas with a summary each. |
| OpsDashboard | server | [src/components/OpsDashboard/OpsDashboard.tsx](../../components/OpsDashboard/OpsDashboard.tsx) | The tiles, each a link with its count and a needs-attention badge, then the recent audit rows with a link to the audit log. |
| MailboxPage | server | [src/app/(ops)/ops/mailbox/page.tsx](ops/mailbox/page.tsx) | No `holdsOpsRole` check of its own. Access is decided in `loadMailbox`: the ops role, or a cookie proving the shared secret, off production. |
| loadMailbox | server (DB read) | [src/server/ports/email/mailbox.ts](../../server/ports/email/mailbox.ts) | Audited: `mailbox listed`, with how access was gained. Status is disabled, locked or open. |
| MailboxUnlockForm | server | [src/components/DevMailbox/DevMailbox.tsx](../../components/DevMailbox/DevMailbox.tsx) | Locked state: a secret field and a message for a wrong or rate-limited try. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| unlockDevMailbox | action | [src/server/actions/mailbox.ts](../../server/actions/mailbox.ts) | No `opsCallerOrLeave`. A right secret writes an audit row and sets an httpOnly cookie (8 hours, path `/ops/mailbox`). A wrong one is counted per client address, then redirects with `?denied` or `?limited`. |
| MailboxList | server | [src/components/DevMailbox/DevMailbox.tsx](../../components/DevMailbox/DevMailbox.tsx) | Open state: the captured emails, newest first, with sign-in links. |
| MailboxMessagePage | server | [src/app/(ops)/ops/mailbox/[id]/page.tsx](ops/mailbox/%5Bid%5D/page.tsx) | Same access as the list. A locked, disabled or unknown message is a 404. |
| loadMailboxMessage | server (DB read) | [src/server/ports/email/mailbox.ts](../../server/ports/email/mailbox.ts) | Audited: `mailbox message read`, only for a message that exists. |
| MailboxMessageView | server | [src/components/DevMailbox/DevMailbox.tsx](../../components/DevMailbox/DevMailbox.tsx) | One message with its links. |
| OpsDevPage | server | [src/app/(ops)/ops/dev/page.tsx](ops/dev/page.tsx) | Gate is wider: `ops` or `admin`. Then a second check: not a production deployment. |
| readRecentJobs | server (DB read) | [src/server/db/opsJobs.ts](../../server/db/opsJobs.ts) | Not audited. |
| readInvitableOrderRows | server (DB read) | [src/server/db/reviews.ts](../../server/db/reviews.ts) | The newest 25 confirmed bookings whose session has ended inside the review window, with no review and nothing refunded, read as the caller (ops or admin). Not audited. |
| readTestClock | server (cookie read) | [src/server/testClock.ts](../../server/testClock.ts) | The tester's test time, from a cookie. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| OpsDevConsole | server | [src/components/OpsDev/OpsDevConsole.tsx](../../components/OpsDev/OpsDevConsole.tsx) | Recent jobs table with a run button each (named for its job and due time, so two of one kind can be told apart), drain, pulse, a review-invite form (a booking to choose and a send button, or a line saying none can be invited; its words are in [src/lib/copy/opsDev.ts](../../lib/copy/opsDev.ts)), clock controls and a reset form that needs a typed confirmation. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| runOpsJobAction | action | [src/server/actions/opsDev.ts](../../server/actions/opsDev.ts) | Every action here checks the production guard, then the role, then runs on the real or test clock. |
| drainOpsJobsAction and runOpsPulseAction | action | [src/server/actions/opsDev.ts](../../server/actions/opsDev.ts) | The same drain and pulse the schedule runs. A hand-run pulse sends no heartbeat. |
| sendReviewInviteAction | action | [src/server/actions/opsDev.ts](../../server/actions/opsDev.ts) | `queueReviewInviteNow` for the chosen booking: re-checks that it can be invited at the database's time (`reviewEligibility`, the rule the sweep and the form use), then queues the `review-invite` job to run at once under its own send id. The next drain sends it; a second send is a second email. |
| setOpsClockAction | action | [src/server/actions/opsDev.ts](../../server/actions/opsDev.ts) | Writes or clears the test-clock cookie. |
| resetDemoDataAction | action | [src/server/actions/opsDev.ts](../../server/actions/opsDev.ts) | `resetDemoData` after the confirmation text matches. It wipes tester orders and reviews, reruns the seed, and writes the seed's past bookings and reviews again. No audit row; only a log line on failure. |
| UnknownPage | server | [src/app/(ops)/ops/[...unknown]/page.tsx](ops/%5B...unknown%5D/page.tsx) | Any other address under `/ops`. |
| notFoundPerRequest | server (pure lib) | [src/app/renderPerRequest.tsx](../renderPerRequest.tsx) | Awaits `connection()` first, then `notFound()`, so the group's not-found page renders with the nonce. |

### Supply: hosts

Set up hosts and their owners.

```mermaid
flowchart TD
    hosts["HostsPage<br/>/ops/hosts"]:::server
    rhl["readHostsForOps"]:::server
    an1["ActionNotice"]:::server
    bl["ButtonLink<br/>Add a host"]:::server
    ht["HostsTable"]:::server
    dt1["DataTable"]:::server
    nh["NewHostPage<br/>/ops/hosts/new"]:::server
    rnh["readNewHostForm"]:::server
    an2["ActionNotice"]:::server
    hf["HostForm"]:::server
    hpf["HostProfileFields"]:::server
    btn2["Button<br/>client submit buttons"]:::client
    cha["createHostAction"]:::action
    hp["HostPage<br/>/ops/hosts/id"]:::server
    rh["readHostForOps"]:::server
    rhs["readHostSuspension"]:::server
    an3["ActionNotice"]:::server
    hdv["HostDetailView"]:::server
    hf3["HostForm"]:::server
    btn3["Button<br/>client submit buttons"]:::client
    uha["updateHostAction"]:::action
    aha["acceptHostAgreementAction"]:::action
    rha["resendHostInviteAction"]:::action
    hsus["HostSuspension"]:::server
    btn4["Button<br/>client submit buttons"]:::client
    sus["suspendHostAction and unsuspendHostAction"]:::action
    hosts -.-> rhl
    hosts --> an1
    hosts --> bl
    hosts --> ht
    ht --> dt1
    nh -.-> rnh
    nh --> an2
    nh --> hf
    hf --> hpf
    hf --> btn2
    btn2 -.-> cha
    hp -.-> rh
    hp -.-> rhs
    hp --> an3
    hp --> hdv
    hdv --> hf3
    hf3 --> btn3
    btn3 -.-> uha
    btn3 -.-> aha
    btn3 -.-> rha
    hdv --> hsus
    hsus --> btn4
    btn4 -.-> sus
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| HostsPage | server | [src/app/(ops)/ops/hosts/page.tsx](ops/hosts/page.tsx) | Gate, then reads the page of hosts. |
| readHostsForOps | server (DB read) | [src/server/db/hostSetup.ts](../../server/db/hostSetup.ts) | Audited: `host list`, with the row written before it returns. Reads through `dbRead`. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| ButtonLink | server | [src/components/Button/ButtonLink.tsx](../../components/Button/ButtonLink.tsx) | A link styled as a button. |
| HostsTable | server | [src/components/HostSetup/HostsTable.tsx](../../components/HostSetup/HostsTable.tsx) | Name, owner, agreement state; each row links to `/ops/hosts/<id>`. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| NewHostPage | server | [src/app/(ops)/ops/hosts/new/page.tsx](ops/hosts/new/page.tsx) | Gate, then reads the current agreement for the form. |
| readNewHostForm | server (DB read) | [src/server/db/hostSetup.ts](../../server/db/hostSetup.ts) | Audited: opening the empty form writes a row. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| HostForm | server | [src/components/HostSetup/HostForm.tsx](../../components/HostSetup/HostForm.tsx) | Name, slug, about, time zone, owner email, and an "agreement accepted" box. |
| HostProfileFields | server | [src/components/HostSetup/HostProfileFields.tsx](../../components/HostSetup/HostProfileFields.tsx) | Uses Input, Textarea, EmailField and CheckField. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| createHostAction | action | [src/server/actions/hosts.ts](../../server/actions/hosts.ts) | Gate, parse, `createHost` (host, owner account, role grant, optional acceptance, audit: one transaction), then `inviteHostOwner` emails a sign-in link. Redirects to the new host with a notice. |
| HostPage | server | [src/app/(ops)/ops/hosts/[id]/page.tsx](ops/hosts/%5Bid%5D/page.tsx) | Gate, then the host and its suspension state. A bad or unknown id is a 404. |
| readHostForOps | server (DB read) | [src/server/db/hostSetup.ts](../../server/db/hostSetup.ts) | Audited: `host viewed`. |
| readHostSuspension | server (DB read) | [src/server/db/experiencePause.ts](../../server/db/experiencePause.ts) | Not audited. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| HostDetailView | server | [src/components/HostSetup/HostDetailView.tsx](../../components/HostSetup/HostDetailView.tsx) | Profile form (HostForm fields), agreement state, the owner invite. Also uses StatusBadge and Alert. |
| HostForm | server | [src/components/HostSetup/HostForm.tsx](../../components/HostSetup/HostForm.tsx) | The same form as on the new-host page. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| updateHostAction | action | [src/server/actions/hosts.ts](../../server/actions/hosts.ts) | `updateHost` via `saveHostFields`. Writes nothing, audit row included, when nothing differs. A new name, slug, about text, or time zone clears `catalog` (`hostProfile`) and each of the host's experiences, after the commit (`hostProfileChanges`, applied by `withLockedHost`); a notice address alone clears nothing. |
| acceptHostAgreementAction | action | [src/server/actions/hosts.ts](../../server/actions/hosts.ts) | `recordHostAcceptance` for the chosen legal document. |
| resendHostInviteAction | action | [src/server/actions/hosts.ts](../../server/actions/hosts.ts) | `inviteHostOwner`: a fresh sign-in link by email. |
| HostSuspension | server | [src/components/HostSetup/HostSuspension.tsx](../../components/HostSetup/HostSuspension.tsx) | Suspend or unsuspend the whole host. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| suspendHostAction and unsuspendHostAction | action | [src/server/actions/experiencePause.ts](../../server/actions/experiencePause.ts) | `setHostSuspended`: every experience moves through the pause path, one audit row each, plus one for the host. Clears the guest listing tags. |

### Supply: experiences and review

Edit what guests can book, and approve what hosts submit.

```mermaid
flowchart TD
    exs["ExperiencesPage<br/>/ops/experiences"]:::server
    rec["readExperienceChoices"]:::server
    rel["readExperiencesForOps"]:::server
    an1["ActionNotice"]:::server
    bl["ButtonLink<br/>Add an experience"]:::server
    el["ExperiencesList"]:::server
    dt1["DataTable"]:::server
    btn1["Button<br/>client submit buttons"]:::client
    nex["NewExperiencePage<br/>/ops/experiences/new"]:::server
    an2["ActionNotice"]:::server
    ef2["ExperienceForm"]:::server
    btn2["Button<br/>client submit buttons"]:::client
    cea["createExperienceAction"]:::action
    ex["ExperiencePage (ops)<br/>/ops/experiences/id"]:::server
    rfe["readExperienceForOps"]:::server
    an3["ActionNotice"]:::server
    epf["ExperiencePauseForm"]:::server
    btn3["Button<br/>client submit buttons"]:::client
    pau["pauseExperienceAction and unpauseExperienceAction"]:::action
    eev["ExperienceEditView"]:::server
    ef3["ExperienceForm"]:::server
    btn4["Button<br/>client submit buttons"]:::client
    uea["updateExperienceAction"]:::action
    eph["ExperiencePhotos"]:::server
    btn5["Button<br/>client submit buttons"]:::client
    aph["addExperiencePhotoAction"]:::action
    exs -.-> rec
    exs -.-> rel
    exs --> an1
    exs --> bl
    exs --> el
    el --> dt1
    el --> btn1
    nex -.-> rec
    nex --> an2
    nex --> ef2
    ef2 --> btn2
    btn2 -.-> cea
    ex -.-> rfe
    ex -.-> rec
    ex --> an3
    ex --> epf
    epf --> btn3
    btn3 -.-> pau
    ex --> eev
    eev --> ef3
    ef3 --> btn4
    btn4 -.-> uea
    eev --> eph
    eph --> btn5
    btn5 -.-> aph
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| ExperiencesPage | server | [src/app/(ops)/ops/experiences/page.tsx](ops/experiences/page.tsx) | Gate, then the choices for the filters, then a filtered page. |
| readExperienceChoices | server (DB read) | [src/server/db/experienceEditor.ts](../../server/db/experienceEditor.ts) | Hosts, categories, neighborhoods, default cancellation tier. A retired category or neighborhood is left out, except the one the experience being edited already names. Not audited. |
| readExperiencesForOps | server (DB read) | [src/server/db/experienceEditor.ts](../../server/db/experienceEditor.ts) | Not audited. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| ButtonLink | server | [src/components/Button/ButtonLink.tsx](../../components/Button/ButtonLink.tsx) | A link styled as a button. |
| ExperiencesList | server | [src/components/ExperienceEditor/ExperiencesList.tsx](../../components/ExperienceEditor/ExperiencesList.tsx) | Filter bar (host, category, status) and the table; `experienceColumns()` is shared with the review queue. Also uses StatusFilterBar and Select. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| NewExperiencePage | server | [src/app/(ops)/ops/experiences/new/page.tsx](ops/experiences/new/page.tsx) | Gate, then the choices. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| ExperienceForm | server | [src/components/ExperienceEditor/ExperienceForm.tsx](../../components/ExperienceEditor/ExperienceForm.tsx) | Content, place, prices, cancellation tier, grouped in fieldsets. Uses Input, Select, Textarea and CheckField. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| createExperienceAction | action | [src/server/actions/experiences.ts](../../server/actions/experiences.ts) | `createExperience`: a draft, with an audit row. Nothing is guest-visible, so no cache is cleared. |
| ExperiencePage (ops) | server | [src/app/(ops)/ops/experiences/[id]/page.tsx](ops/experiences/%5Bid%5D/page.tsx) | Gate, then the experience and the choices in parallel. A bad or unknown id is a 404. |
| readExperienceForOps | server (DB read) | [src/server/db/experienceEditor.ts](../../server/db/experienceEditor.ts) | Not audited. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| ExperiencePauseForm | server | [src/components/ExperienceEditor/ExperiencePauseForm.tsx](../../components/ExperienceEditor/ExperiencePauseForm.tsx) | Pause or unpause this experience. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| pauseExperienceAction and unpauseExperienceAction | action | [src/server/actions/experiencePause.ts](../../server/actions/experiencePause.ts) | `setExperiencePaused`: one audit row, then the listing tags are cleared. |
| ExperienceEditView | server | [src/components/ExperienceEditor/ExperienceEditView.tsx](../../components/ExperienceEditor/ExperienceEditView.tsx) | Status badge, the edit form and the photos. |
| ExperienceForm | server | [src/components/ExperienceEditor/ExperienceForm.tsx](../../components/ExperienceEditor/ExperienceForm.tsx) | The same form as on the new-experience page. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| updateExperienceAction | action | [src/server/actions/experiences.ts](../../server/actions/experiences.ts) | `updateExperience` on a locked row: audit row naming the changed fields. Clears the listing tags for the old and new place, only if the experience is guest-visible. |
| ExperiencePhotos | server | [src/components/ExperienceEditor/ExperiencePhotos.tsx](../../components/ExperienceEditor/ExperiencePhotos.tsx) | Existing photos (`Photo`, server-rendered) and the add-photo form with alt text and rights. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| addExperiencePhotoAction | action | [src/server/actions/experiencePhotos.ts](../../server/actions/experiencePhotos.ts) | Reads the file only once its size is within the limit, then `addPhoto` writes storage, the row and an audit row. Clears `experience:<id>` if guest-visible. |

Availability and the review queue, as a second diagram so each stays small.

```mermaid
flowchart TD
    av["AvailabilityPage<br/>/ops/experiences/id/availability"]:::server
    rav["readAvailability"]:::server
    bav["buildAvailabilityView"]:::server
    an1["ActionNotice"]:::server
    avv["AvailabilityView"]:::server
    btn1["Button<br/>client submit buttons"]:::client
    aws["addWeeklySlotsAction"]:::action
    uss["updateSlotSeatsAction"]:::action
    rq["ReviewQueuePage<br/>/ops/review"]:::server
    rel["readExperiencesForOps"]:::server
    an2["ActionNotice"]:::server
    rqv["ReviewQueue"]:::server
    dt2["DataTable"]:::server
    rx["ReviewExperiencePage<br/>/ops/review/id"]:::server
    rfe["readExperienceForOps"]:::server
    an3["ActionNotice"]:::server
    erv["ExperienceReviewView"]:::server
    btn2["Button<br/>client submit buttons"]:::client
    apr["approveExperienceAction"]:::action
    rej["rejectExperienceAction"]:::action
    av -.-> rav
    av --> bav
    av --> an1
    av --> avv
    avv --> btn1
    btn1 -.-> aws
    btn1 -.-> uss
    rq -.-> rel
    rq --> an2
    rq --> rqv
    rqv --> dt2
    rx -.-> rfe
    rx --> an3
    rx --> erv
    erv --> btn2
    btn2 -.-> apr
    btn2 -.-> rej
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| AvailabilityPage | server | [src/app/(ops)/ops/experiences/[id]/availability/page.tsx](ops/experiences/%5Bid%5D/availability/page.tsx) | Gate, then the weekly slots and the upcoming sessions, read at the current time. |
| readAvailability | server (DB read) | [src/server/db/availability.ts](../../server/db/availability.ts) | Called as `readAvailability(caller, id, systemClock.now())`. Not audited. |
| buildAvailabilityView | server (pure lib) | [src/lib/availability.ts](../../lib/availability.ts) | Turns rows into slot groups for the experience's time zone. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| AvailabilityView | server | [src/components/Availability/AvailabilityView.tsx](../../components/Availability/AvailabilityView.tsx) | Add-slots form (weekday ticks, time, seats) and one seats form per slot. Uses Input, Select and CheckField. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| addWeeklySlotsAction | action | [src/server/actions/availability.ts](../../server/actions/availability.ts) | `addWeeklySlots`: slot row and its generated sessions, one audit row per slot. Clears `experience:<id>` if any session was made. |
| updateSlotSeatsAction | action | [src/server/actions/availability.ts](../../server/actions/availability.ts) | `updateSlotSeats`: never below sold plus held; audit row; clears `session:<id>` for each followed session. |
| ReviewQueuePage | server | [src/app/(ops)/ops/review/page.tsx](ops/review/page.tsx) | Gate, then the experiences in review. Reuses the experiences read with a fixed status filter. |
| readExperiencesForOps | server (DB read) | [src/server/db/experienceEditor.ts](../../server/db/experienceEditor.ts) | Called with the `in_review` status filter. Not audited. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| ReviewQueue | server | [src/components/ExperienceReview/ReviewQueue.tsx](../../components/ExperienceReview/ReviewQueue.tsx) | Rows link to the review page. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| ReviewExperiencePage | server | [src/app/(ops)/ops/review/[id]/page.tsx](ops/review/%5Bid%5D/page.tsx) | Gate, then the experience as the guest would see it. A bad or unknown id is a 404. |
| readExperienceForOps | server (DB read) | [src/server/db/experienceEditor.ts](../../server/db/experienceEditor.ts) | Not audited. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| ExperienceReviewView | server | [src/components/ExperienceReview/ExperienceReviewView.tsx](../../components/ExperienceReview/ExperienceReviewView.tsx) | Content, `ExperiencePhotoList` (shared with the editor), the approve button and a reject form with a reason. Also uses Alert, StatusBadge and Select. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| approveExperienceAction | action | [src/server/actions/experienceReview.ts](../../server/actions/experienceReview.ts) | `decideExperienceReview`: refuses without photo alt text or with a suspended host; otherwise audit row, then clears the listing tags. |
| rejectExperienceAction | action | [src/server/actions/experienceReview.ts](../../server/actions/experienceReview.ts) | Needs a reason. Audit row; clears nothing, because an experience in review was never visible. |

### Bookings

Sessions and the orders on them.

```mermaid
flowchart TD
    ss["SessionsPage<br/>/ops/sessions"]:::server
    ros["readOpsSessions"]:::server
    sl["SessionsList"]:::server
    dt1["DataTable"]:::server
    sp["SessionPage<br/>/ops/sessions/sessionId"]:::server
    ro["readOpsSession"]:::server
    an2["ActionNotice"]:::server
    sd["SessionDetail"]:::server
    btn2["Button<br/>client submit buttons"]:::client
    cso["cancelOpsSessionAction"]:::action
    coa["changeOpsAllocationAction"]:::action
    poe["pauseOpsExperienceAction"]:::action
    bk["OpsBookingsPage<br/>/ops/bookings"]:::server
    rob["readOpsBookings"]:::server
    pbs["parseBookingSearch and searchSummary"]:::server
    an3["ActionNotice"]:::server
    obl["OpsBookingsList"]:::server
    dt3["DataTable"]:::server
    btn3["Button<br/>client submit buttons"]:::client
    rra["retryRefundAction"]:::action
    bp["OpsBookingPage<br/>/ops/bookings/id"]:::server
    rb["readOpsBooking"]:::server
    an4["ActionNotice"]:::server
    obd["OpsBookingDetailView"]:::server
    btn4["Button<br/>client submit buttons"]:::client
    cba["cancelBookingAction"]:::action
    rba["refundBookingAction"]:::action
    rra2["retryRefundAction"]:::action
    rca["resendConfirmationAction"]:::action
    vla["voidLinksAction"]:::action
    ss -.-> ros
    ss --> sl
    sl --> dt1
    sp -.-> ro
    sp --> an2
    sp --> sd
    sd --> btn2
    btn2 -.-> cso
    btn2 -.-> coa
    btn2 -.-> poe
    bk -.-> rob
    bk -.-> pbs
    bk --> an3
    bk --> obl
    obl --> dt3
    obl --> btn3
    btn3 -.-> rra
    bp -.-> rb
    bp --> an4
    bp --> obd
    obd --> btn4
    btn4 -.-> cba
    btn4 -.-> rba
    btn4 -.-> rra2
    btn4 -.-> rca
    btn4 -.-> vla
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| SessionsPage | server | [src/app/(ops)/ops/sessions/page.tsx](ops/sessions/page.tsx) | Gate, then a searchable list; the status filter picks upcoming or past and the direction of the sort. |
| readOpsSessions | server (DB read) | [src/server/db/opsSessions.ts](../../server/db/opsSessions.ts) | Called with when, term and cursor. Audited: `sessions list`. |
| SessionsList | server | [src/components/OpsSessions/SessionsList.tsx](../../components/OpsSessions/SessionsList.tsx) | Search field, status filter bar, table. Also uses SearchField, StatusFilterBar and StatusBadge. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| SessionPage | server | [src/app/(ops)/ops/sessions/[sessionId]/page.tsx](ops/sessions/%5BsessionId%5D/page.tsx) | Gate, then the session with who it affects. A bad or unknown id is a 404. |
| readOpsSession | server (DB read) | [src/server/db/opsSessions.ts](../../server/db/opsSessions.ts) | Audited: `session viewed`. Returns the impact (bookings, holds, refunds) and a fingerprint of it. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| SessionDetail | server | [src/components/OpsSessions/SessionDetail.tsx](../../components/OpsSessions/SessionDetail.tsx) | Impact list, a cancel form, an allocation form, a pause-the-experience form. The fingerprint travels as a hidden field. Also uses Impact, HiddenFields, Alert, StatusBadge, Input, Select and CheckField. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| cancelOpsSessionAction | action | [src/server/actions/opsSessions.ts](../../server/actions/opsSessions.ts) | `cancelSessionAsOps`: refuses when the session ended, a booking cannot be refunded in full, or the impact changed since the page was read. Then `cancelSession`: releases holds, cancels and refunds every booking, queues the guest emails. |
| changeOpsAllocationAction | action | [src/server/actions/opsSessions.ts](../../server/actions/opsSessions.ts) | `updateSessionAllocation`: never below sold plus held; audit row; clears `session:<id>`. |
| pauseOpsExperienceAction | action | [src/server/actions/opsSessions.ts](../../server/actions/opsSessions.ts) | `pauseExperienceAndCancel`: pause first (one transaction), then one `cancelSession` per future session that guests have a claim on. A failure part-way reports how far it got; repeating the action finishes the rest. |
| OpsBookingsPage | server | [src/app/(ops)/ops/bookings/page.tsx](ops/bookings/page.tsx) | Gate, then a search by reference or guest email, with a refund-failed filter. |
| readOpsBookings | server (DB read) | [src/server/db/opsBookings.ts](../../server/db/opsBookings.ts) | Called with search, filter and cursor. Audited: `bookings list`. |
| parseBookingSearch and searchSummary | server (pure lib) | [src/lib/opsBookings.ts](../../lib/opsBookings.ts) | Parse the search box and describe it back to the user. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| OpsBookingsList | server | [src/components/OpsBookings/OpsBookingsList.tsx](../../components/OpsBookings/OpsBookingsList.tsx) | Search field, status filter, table. A row with a failed refund carries its own retry form. Also uses SearchField, StatusFilterBar and StatusBadge. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| retryRefundAction | action | [src/server/actions/opsBookings.ts](../../server/actions/opsBookings.ts) | `retryFailedRefund`: a new refund request, ledger postings, job and audit row in one transaction. |
| OpsBookingPage | server | [src/app/(ops)/ops/bookings/[id]/page.tsx](ops/bookings/%5Bid%5D/page.tsx) | Gate, then one booking with its refunds and ops history. A bad or unknown id is a 404. |
| readOpsBooking | server (DB read) | [src/server/db/opsBookings.ts](../../server/db/opsBookings.ts) | The audit row `booking viewed` and the read share one transaction, so a read that is returned is a read that is recorded. Also hands the form a one-time `resendId`. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| OpsBookingDetailView | server | [src/components/OpsBookings/OpsBookingDetailView.tsx](../../components/OpsBookings/OpsBookingDetailView.tsx) | Order, tickets, refunds list, and five small forms built by one local `ActionForm`. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| cancelBookingAction | action | [src/server/actions/opsBookings.ts](../../server/actions/opsBookings.ts) | `cancelBookingAsOps`: the guest cancel with ops as the actor, for the refund ops was shown. Returns the session's seats to sale. |
| refundBookingAction | action | [src/server/actions/opsBookings.ts](../../server/actions/opsBookings.ts) | `refundBookingAsOps`: refunds the rest of a cancelled booking once, if it matches the amount shown. |
| retryRefundAction | action | [src/server/actions/opsBookings.ts](../../server/actions/opsBookings.ts) | As on the list. |
| resendConfirmationAction | action | [src/server/actions/opsBookings.ts](../../server/actions/opsBookings.ts) | Queues the confirmation email; the form's `resendId` keys the job, so a double post sends one. |
| voidLinksAction | action | [src/server/actions/opsBookings.ts](../../server/actions/opsBookings.ts) | Bumps the manage-link version, so the guest's old links stop working. |

### People and records

Who has access, what guests asked, what was done.

```mermaid
flowchart TD
    st["StaffPage<br/>/ops/staff"]:::server
    rs["readStaffForOps"]:::server
    an1["ActionNotice"]:::server
    sv["StaffView"]:::server
    dt1["DataTable"]:::server
    btn1["Button<br/>client submit buttons"]:::client
    isa["inviteStaffAction"]:::action
    rsl["resendStaffLinkAction"]:::action
    rvs["revokeStaffAction"]:::action
    su["SupportPage<br/>/ops/support"]:::server
    rsq["readSupportQueue"]:::server
    an2["ActionNotice"]:::server
    sq["SupportQueue"]:::server
    dt2["DataTable"]:::server
    btn2["Button<br/>client submit buttons"]:::client
    rsr["resolveSupportRequestAction"]:::action
    gr["ReviewModerationPage<br/>/ops/reviews"]:::server
    rrm["readReviewsForModeration"]:::server
    an5["ActionNotice"]:::server
    rm["ReviewModeration"]:::server
    dt5["DataTable"]:::server
    btn4["Button<br/>client submit buttons"]:::client
    hra["hideReviewAction and unhideReviewAction"]:::action
    rq["PrivateRequestsPage<br/>/ops/requests"]:::server
    rrq["readOpsPrivateRequests"]:::server
    pq["PrivateRequestsQueue"]:::server
    dt4["DataTable"]:::server
    au["AuditPage<br/>/ops/audit"]:::server
    pad["parseAuditDay and parseAuditCursor"]:::server
    rau["readAuditForOps"]:::server
    av["AuditView"]:::server
    dt3["DataTable"]:::server
    btn3["Button<br/>client submit buttons"]:::client
    st -.-> rs
    st --> an1
    st --> sv
    sv --> dt1
    sv --> btn1
    btn1 -.-> isa
    btn1 -.-> rsl
    btn1 -.-> rvs
    su -.-> rsq
    su --> an2
    su --> sq
    sq --> dt2
    sq --> btn2
    btn2 -.-> rsr
    gr -.-> rrm
    gr --> an5
    gr --> rm
    rm --> dt5
    rm --> btn4
    btn4 -.-> hra
    rq -.-> rrq
    rq --> pq
    pq --> dt4
    au --> pad
    au -.-> rau
    au --> av
    av --> dt3
    av --> btn3
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| StaffPage | server | [src/app/(ops)/ops/staff/page.tsx](ops/staff/page.tsx) | Gate, then everyone who holds the ops role. |
| readStaffForOps | server (DB read) | [src/server/db/staffRoles.ts](../../server/db/staffRoles.ts) | Audited: `staff listed`. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| StaffView | server | [src/components/StaffAdmin/StaffView.tsx](../../components/StaffAdmin/StaffView.tsx) | Invite form and a table with resend and revoke per row. Uses EmailField and StaffActions. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| inviteStaffAction | action | [src/server/actions/opsStaff.ts](../../server/actions/opsStaff.ts) | `inviteStaff`: grants `ops` (making the account if needed), audit row, emails a sign-in link. |
| resendStaffLinkAction | action | [src/server/actions/opsStaff.ts](../../server/actions/opsStaff.ts) | A fresh link for an existing holder. |
| revokeStaffAction | action | [src/server/actions/opsStaff.ts](../../server/actions/opsStaff.ts) | `revokeRole` with an audit row; refuses some revokes (`revokeRefusal`). |
| SupportPage | server | [src/app/(ops)/ops/support/page.tsx](ops/support/page.tsx) | Gate, then guests' messages by status. |
| readSupportQueue | server (DB read) | [src/server/db/supportQueue.ts](../../server/db/supportQueue.ts) | Called with status and cursor. Audited: `support list`. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| SupportQueue | server | [src/components/SupportQueue/SupportQueue.tsx](../../components/SupportQueue/SupportQueue.tsx) | Status filter, table, and a resolve form with a note per open row. Uses StatusFilterBar, StatusBadge and Input. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| resolveSupportRequestAction | action | [src/server/actions/opsSupport.ts](../../server/actions/opsSupport.ts) | `resolveSupportRequest`: marks it resolved with the note, audit row in the same transaction. |
| ReviewModerationPage | server | [src/app/(ops)/ops/reviews/page.tsx](ops/reviews/page.tsx) | Gate, then guests' reviews, newest first, by status. Not the review queue at `/ops/review`, which is experiences. |
| readReviewsForModeration | server (DB read) | [src/server/db/reviewModeration.ts](../../server/db/reviewModeration.ts) | Called with status and cursor; joins the experience's name and the order's lead guest name. Not audited: it shows a first name and no address. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect, as an Alert. |
| ReviewModeration | server | [src/components/ReviewModeration/ReviewModeration.tsx](../../components/ReviewModeration/ReviewModeration.tsx) | Status filter and table: experience, rating, body, first name, status. A visible row has a reason choice and Hide; a hidden row has Show again. Uses StatusFilterBar, StatusBadge and Select. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |
| hideReviewAction and unhideReviewAction | action | [src/server/actions/opsReviews.ts](../../server/actions/opsReviews.ts) | `setReviewVisibility`: sets the status under the row's lock, audit row in the same transaction (the reason is a code); a review already in that state is left as it was. After a change, `updateTag` clears `experience:id`. |
| PrivateRequestsPage | server | [src/app/(ops)/ops/requests/page.tsx](ops/requests/page.tsx) | Gate, then guests' private session requests, newest first. Read-only: a request has no status, so there is no filter. |
| readOpsPrivateRequests | server (DB read) | [src/server/db/privateRequests.ts](../../server/db/privateRequests.ts) | Called with the cursor; joins the experience's name. Audited: `requests list`. |
| PrivateRequestsQueue | server | [src/components/PrivateRequestsQueue/PrivateRequestsQueue.tsx](../../components/PrivateRequestsQueue/PrivateRequestsQueue.tsx) | The table: experience, requested day, group, budget, sender, message (cut to a line, the whole text behind a disclosure), received time. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| AuditPage | server | [src/app/(ops)/ops/audit/page.tsx](ops/audit/page.tsx) | Gate, then one day of the log, paged by id. |
| parseAuditDay and parseAuditCursor | server (pure lib) | [src/lib/staffAdmin.ts](../../lib/staffAdmin.ts) | The day defaults to today by `systemClock`. |
| readAuditForOps | server (DB read) | [src/server/db/auditView.ts](../../server/db/auditView.ts) | Audited: reading the log writes `audit viewed` for that day. |
| AuditView | server | [src/components/StaffAdmin/AuditView.tsx](../../components/StaffAdmin/AuditView.tsx) | Day picker form and the rows. Uses Input. |
| DataTable | server | [src/components/DataTable/DataTable.tsx](../../components/DataTable/DataTable.tsx) | Sort links and a Next link; the cursor is in the address. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. The file is `'use client'`, but the forms post to the action without it. |

### Settings

The banner, the switches, and the hold, grace and tax numbers, as one plain form. Below it, a read-only list of the experiences paused one by one and of the cancellation tiers. The gift settings are not on the page.

```mermaid
flowchart TD
    se["SettingsPage<br/>/ops/settings"]:::server
    rst["readSettings"]:::server
    rpe["readExperiencesForOps<br/>status paused"]:::server
    lct["listCancellationTiers"]:::server
    an5["ActionNotice"]:::server
    os["OpsSettings"]:::server
    btn4["Button<br/>client submit button"]:::client
    usa["updateSettingsAction"]:::action
    se -.-> rst
    se -.-> rpe
    se -.-> lct
    se --> an5
    se --> os
    os --> btn4
    btn4 -.-> usa
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| SettingsPage | server | [src/app/(ops)/ops/settings/page.tsx](ops/settings/page.tsx) | Gate, then the settings, the first page of paused experiences and the tiers, read in parallel. The form is filled from the stored values and the version it was loaded at, `?fields=` names the inputs the last try refused. |
| readSettings | server (DB read) | [src/server/db/settings.ts](../../server/db/settings.ts) | Ops or admin, from the primary so a save shows at once. Returns the version (the row's update stamp to the microsecond) the form posts back. Not audited. |
| readExperiencesForOps | server (DB read) | [src/server/db/experienceEditor.ts](../../server/db/experienceEditor.ts) | The experiences list read with the paused status and no cursor: the first 25 by name. |
| listCancellationTiers | server (DB read) | [src/server/db/policies.ts](../../server/db/policies.ts) | Shortest notice first. Reference data, read and never edited here. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect: `saved`, `unchanged`, `invalid` or `stale`. |
| OpsSettings | server | [src/components/OpsSettings/OpsSettings.tsx](../../components/OpsSettings/OpsSettings.tsx) | The form (a hidden `version` field, banner, two switches, hold, grace, tax percent), then the paused list with a link to each experience's ops page and to the filtered experiences list when there are more than one page, then the tier list. Uses Input and CheckField. Rules and labels come from [src/lib/opsSettings.ts](../../lib/opsSettings.ts). |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | The submit button. The file is `'use client'`, but the form posts to the action without it. |
| updateSettingsAction | action | [src/server/actions/settings.ts](../../server/actions/settings.ts) | `updateSettings`: parses the form with `parseSettingsForm` and `parseSettingsVersion`, locks and reads the row, refuses with the `stale` notice (writing nothing) when the form's version is missing or is not the stored one, writes only what differs, one audit row in the same transaction, then clears the `settings` tag after the commit. |

### Editorial

Help articles are the first editorial entries: a title, an address, a summary and a rich-text body, saved as a draft, published, or taken down. The body editor is the only client island here, and it loads only on these two pages.

```mermaid
flowchart TD
    ed["EditorialPage<br/>/ops/editorial"]:::server
    lhe["listHelpArticlesForEditing"]:::server
    ent["EntriesList"]:::server
    dt3["DataTable"]:::server
    ld["EditorialLoading<br/>loading.tsx"]:::server
    ne["NewEntryPage<br/>/ops/editorial/new"]:::server
    ee["EditEntryPage<br/>/ops/editorial/id"]:::server
    ghe["getHelpArticleForEditing"]:::server
    an4["ActionNotice"]:::server
    ef["EntryForm"]:::server
    rte["RichTextEditor<br/>Tiptap"]:::client
    btn3["Button<br/>client submit buttons"]:::client
    sea["saveEntryAction"]:::action
    ed -.-> lhe
    ed --> an4
    ed --> ent
    ent --> dt3
    ne --> an4
    ne --> ef
    ee -.-> ghe
    ee --> an4
    ee --> ef
    ef --> rte
    ef --> btn3
    btn3 -.-> sea
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| EditorialPage | server | [src/app/(ops)/ops/editorial/page.tsx](ops/editorial/page.tsx) | Gate, then every help article, drafts included. A failed read is logged and shows the table's retry, not the group error. |
| EditorialLoading | server | [src/app/(ops)/ops/editorial/loading.tsx](ops/editorial/loading.tsx) | The Suspense fallback (`loading.tsx`) for the three help article pages. |
| listHelpArticlesForEditing | server (DB read) | [src/server/db/editorial.ts](../../server/db/editorial.ts) | Staff only, up to 200 rows. Not audited. |
| EntriesList | server | [src/components/EditorialAdmin/EntriesList.tsx](../../components/EditorialAdmin/EntriesList.tsx) | A new-article link and a table with an empty state. |
| NewEntryPage | server | [src/app/(ops)/ops/editorial/new/page.tsx](ops/editorial/new/page.tsx) | Gate, then an empty form. |
| EditEntryPage | server | [src/app/(ops)/ops/editorial/[id]/page.tsx](ops/editorial/%5Bid%5D/page.tsx) | Gate, then the article. A bad or unknown id is a 404. |
| getHelpArticleForEditing | server (DB read) | [src/server/db/editorial.ts](../../server/db/editorial.ts) | Staff only. Not audited. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect. |
| EntryForm | server | [src/components/EditorialAdmin/EntryForm.tsx](../../components/EditorialAdmin/EntryForm.tsx) | Title, address, summary, body. Save and publish, or save and unpublish, are two submit buttons on one form. |
| RichTextEditor | client | [src/components/RichTextEditor/RichTextEditor.tsx](../../components/RichTextEditor/RichTextEditor.tsx) | Tiptap on the format in `src/lib/richText`. Writes the sanitized document into a hidden field. Imported only by the ops editorial forms, so no guest page loads Tiptap. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. |
| saveEntryAction | action | [src/server/actions/editorial.ts](../../server/actions/editorial.ts) | `saveHelpArticle`: one audit row in the same transaction (created, saved, published or unpublished; ids only), then `updateTag` for what guests could see before and after. A save keeps the stored status and position (a stale tab cannot unpublish), and a missing article returns to the list with a notice. |

### Home page modules and collections

Staff arrange the home page and write Ramble Picks. Home modules are the six kinds the guest home page reads; the list reorders them and switches them on and off, and each module's editor shows only the settings its kind reads (heading, text, Pick). The gift guide module is listed and can be moved, but it has no switch and no editor here. A Pick is a title, address, summary and introduction, saved as a draft, published, or taken down, with an ordered list of experiences (add, remove, move). A Pick with no experiences cannot be published, and the last experience of a published Pick cannot be removed. Every button posts to a server action that reads the stored rows, applies the click with a plain `src/lib` function, and saves the whole list; the result comes back as a `?notice=` code. Apart from the submit buttons, the introduction and text editors are the only client islands, and they load only on the module editor and the new and edit Pick pages.

```mermaid
flowchart TD
    hp["HomeModulesPage<br/>/ops/editorial/home"]:::server
    hl["HomeModulesList"]:::server
    hep["EditHomeModulePage<br/>/ops/editorial/home/position"]:::server
    hf["HomeModuleForm"]:::server
    cp["CollectionsPage<br/>/ops/editorial/collections"]:::server
    cl["CollectionsList"]:::server
    dt4["DataTable"]:::server
    cn["NewCollectionPage<br/>/ops/editorial/collections/new"]:::server
    ce["EditCollectionPage<br/>/ops/editorial/collections/id"]:::server
    cf["CollectionForm"]:::server
    ci["CollectionItems"]:::server
    lhm["listHomeModulesForEditing"]:::server
    lce["listCollectionsForEditing"]:::server
    lxc["listExperienceChoicesForEditing"]:::server
    an5["ActionNotice"]:::server
    rte2["RichTextEditor<br/>Tiptap"]:::client
    btn4["Button<br/>client submit buttons"]:::client
    hoa["homeModuleOpAction"]:::action
    shm["saveHomeModuleAction"]:::action
    sca["saveCollectionAction"]:::action
    cia["collectionItemsAction"]:::action
    hp -.-> lhm
    hp -.-> lce
    hp --> an5
    hp --> hl
    hep -.-> lhm
    hep -.-> lce
    hep --> an5
    hep --> hf
    cp -.-> lce
    cp --> an5
    cp --> cl
    cl --> dt4
    cn --> an5
    cn --> cf
    ce -.-> lce
    ce -.-> lxc
    ce --> an5
    ce --> cf
    ce --> ci
    hf --> rte2
    cf --> rte2
    hl --> btn4
    hf --> btn4
    cf --> btn4
    ci --> btn4
    btn4 -.-> hoa
    btn4 -.-> shm
    btn4 -.-> sca
    btn4 -.-> cia
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| HomeModulesPage | server | [src/app/(ops)/ops/editorial/home/page.tsx](ops/editorial/home/page.tsx) | Gate, then the modules and the collections (for the Pick names). A failed read is logged and shows the list's retry, not the group error. |
| HomeModulesLoading | server | [src/app/(ops)/ops/editorial/home/loading.tsx](ops/editorial/home/loading.tsx) | The loading state for the two home pages. |
| EditHomeModulePage | server | [src/app/(ops)/ops/editorial/home/[position]/page.tsx](ops/editorial/home/%5Bposition%5D/page.tsx) | Gate, then the module at that place. A bad place, an empty one, the gift guide module, and a module with no settings are a 404. |
| listHomeModulesForEditing | server (DB read) | [src/server/db/editorial.ts](../../server/db/editorial.ts) | Staff only; every module, on or off. Not audited. |
| HomeModulesList | server | [src/components/EditorialAdmin/HomeModulesList.tsx](../../components/EditorialAdmin/HomeModulesList.tsx) | One form around the ordered list; each row has move up, move down, turn on or off, and an edit link. Each button posts the module's place and kind, so a stale page cannot change a different module, and each button and link names its module for a screen reader. |
| HomeModuleForm | server | [src/components/EditorialAdmin/HomeModuleForm.tsx](../../components/EditorialAdmin/HomeModuleForm.tsx) | The state box and the settings the module's kind reads: heading, Pick list, text editor. |
| CollectionsPage | server | [src/app/(ops)/ops/editorial/collections/page.tsx](ops/editorial/collections/page.tsx) | Gate, then every Pick, drafts included. A failed read is logged and shows the table's retry. |
| CollectionsLoading | server | [src/app/(ops)/ops/editorial/collections/loading.tsx](ops/editorial/collections/loading.tsx) | The loading state for the three collection pages. |
| NewCollectionPage | server | [src/app/(ops)/ops/editorial/collections/new/page.tsx](ops/editorial/collections/new/page.tsx) | Gate, then an empty form that saves a draft. |
| EditCollectionPage | server | [src/app/(ops)/ops/editorial/collections/[id]/page.tsx](ops/editorial/collections/%5Bid%5D/page.tsx) | Gate, then the Pick, its form, and its experience list. A bad id, an unknown id, and the gift guide are a 404. |
| listCollectionsForEditing | server (DB read) | [src/server/db/editorial.ts](../../server/db/editorial.ts) | Staff only; every collection with its entries, up to 200. The pages and actions keep the Picks. Not audited. |
| listExperienceChoicesForEditing | server (DB read) | [src/server/db/editorial.ts](../../server/db/editorial.ts) | Staff only; experience names and statuses for the entry picker, up to 500 (`experienceChoiceLimits.experiences`). |
| CollectionsList | server | [src/components/EditorialAdmin/CollectionsList.tsx](../../components/EditorialAdmin/CollectionsList.tsx) | A new-collection link and a table with an empty state. |
| CollectionForm | server | [src/components/EditorialAdmin/CollectionForm.tsx](../../components/EditorialAdmin/CollectionForm.tsx) | Title, address, summary, introduction. A new Pick can only be saved as a draft; an existing one saves and publishes, or saves and unpublishes. |
| CollectionItems | server | [src/components/EditorialAdmin/CollectionItems.tsx](../../components/EditorialAdmin/CollectionItems.tsx) | The experiences in order with move up, move down and remove, in one form; the add form is a second form, so Enter in the note adds. |
| ActionNotice | server | [src/components/ActionNotice/ActionNotice.tsx](../../components/ActionNotice/ActionNotice.tsx) | Shows the `?notice=` code from the last redirect. |
| RichTextEditor | client | [src/components/RichTextEditor/RichTextEditor.tsx](../../components/RichTextEditor/RichTextEditor.tsx) | The text of a hero module and a Pick's introduction. Imported only by the ops editorial forms. |
| Button | client | [src/components/Button/Button.tsx](../../components/Button/Button.tsx) | Every submit button. |
| homeModuleOpAction | action | [src/server/actions/editorial.ts](../../server/actions/editorial.ts) | Reads the stored list, applies a move or a switch, and saves the whole list with `saveHomeModules`, which clears the home tag. A click for a module no longer at that place saves nothing. |
| saveHomeModuleAction | action | [src/server/actions/editorial.ts](../../server/actions/editorial.ts) | Applies the edit to the settings the kind reads and saves the whole list; a refused field returns to the form. |
| saveCollectionAction | action | [src/server/actions/editorial.ts](../../server/actions/editorial.ts) | Reads the stored Pick, takes its status and entries from it, and saves with `saveCollection`, which clears the tags of what guests could see before and after. A Pick with no entries is not published, and a form that names a Pick by a bad id is a missing Pick. |
| collectionItemsAction | action | [src/server/actions/editorial.ts](../../server/actions/editorial.ts) | Reads the stored Pick, applies an add, remove or move, and saves the Pick with its entries changed; removing the last entry of a published Pick saves nothing. |

### Page copy, guide entries, legal documents, categories and neighborhoods

Four more editorial areas. **Page copy** is the heading, search description, introduction and text of each category and neighborhood page, saved as a draft, published, or taken down like a help article; a term has no copy until its first save. **Guide entries** are experiences with the guide-only status: the list is the experiences list filtered to that status, and the form sets only the link-out address (required) and the affiliate address. The save reads the stored experience, replaces those two fields in its content, and goes through the experience editor's own `updateExperience`, so it has that save's rules, audit row and cache clearing. **Legal documents** list each document key with what is live and what is waiting; a document's versions are a table, a new draft starts from the newest version's words, a draft can be edited, and publishing, after a confirm step, makes it the current version and final. **Categories and neighborhoods** are two ordered lists with move up, move down, retire and bring back, a rename form (the address never changes) and an add form. A retired term stays on the experiences that already name it and cannot be newly named: the experience save reads the term with a shared lock and refuses a retired one it does not already hold, and the last term of a kind that is not retired cannot be retired. A change clears the `taxonomy` tag, which the guest filter options carry. The text editors are the only client islands, and they load only on the editor pages.

```mermaid
flowchart TD
    pp["PageCopyPage<br/>/ops/editorial/pages"]:::server
    pf["EditPageCopyPage<br/>/ops/editorial/pages/kind/id"]:::server
    gp["GuideEntriesPage<br/>/ops/editorial/guides"]:::server
    gf["EditGuideEntryPage<br/>/ops/editorial/guides/id"]:::server
    lp["LegalDocumentsPage<br/>/ops/editorial/legal"]:::server
    lv["LegalVersionsPage<br/>/ops/editorial/legal/doc"]:::server
    le["EditLegalDraftPage<br/>/ops/editorial/legal/doc/id"]:::server
    ldf["LegalDraftForm"]:::server
    lpcf["LegalPublishConfirm<br/>?confirm=1"]:::server
    tp["TaxonomyPage<br/>/ops/editorial/taxonomy"]:::server
    tn["NewTermPage<br/>/ops/editorial/taxonomy/kind/new"]:::server
    tr["RenameTermPage<br/>/ops/editorial/taxonomy/kind/id"]:::server
    lt["listTaxonomyForEditing"]:::server
    lpc["listPageCopyForEditing"]:::server
    rxs["readExperiencesForOps"]:::server
    rxo["readExperienceForOps"]:::server
    llv["listLegalVersions"]:::server
    lls["listLegalDocSummaries"]:::server
    an6["ActionNotice"]:::server
    rte3["RichTextEditor<br/>Tiptap"]:::client
    btn5["Button<br/>client submit buttons"]:::client
    spc["savePageCopyAction"]:::action
    sgl["saveGuideLinksAction"]:::action
    sld["startLegalDraftAction"]:::action
    sle["saveLegalDraftAction"]:::action
    ata["addTaxonomyAction"]:::action
    rta["renameTaxonomyAction"]:::action
    tca["taxonomyClickAction"]:::action
    pp -.-> lt
    pp -.-> lpc
    pf -.-> lt
    pf -.-> lpc
    gp -.-> rxs
    gf -.-> rxo
    lp -.-> lls
    lv -.-> llv
    le -.-> llv
    tp -.-> lt
    tr -.-> lt
    pp --> an6
    gp --> an6
    lp --> an6
    tn --> an6
    tr --> an6
    pf --> an6
    gf --> an6
    lv --> an6
    le --> an6
    le --> ldf
    le --> lpcf
    tp --> an6
    pf --> rte3
    lv --> ldf
    ldf --> rte3
    pf --> btn5
    gf --> btn5
    lv --> btn5
    le --> btn5
    lpcf --> btn5
    tp --> btn5
    tn --> btn5
    tr --> btn5
    btn5 -.-> spc
    btn5 -.-> sgl
    btn5 -.-> sld
    btn5 -.-> sle
    btn5 -.-> ata
    btn5 -.-> rta
    btn5 -.-> tca
    classDef server fill:#e8edf8,stroke:#3b5bab,color:#1b1f27
    classDef cached fill:#e2f3f0,stroke:#0f7a6c,color:#1b1f27
    classDef streamed fill:#fbefdc,stroke:#a3610a,color:#1b1f27
    classDef client fill:#f5e6f8,stroke:#8a2f9c,color:#1b1f27
    classDef action fill:#fbe6e4,stroke:#b3261e,color:#1b1f27
```

| Component | Kind | File | Notes |
| --- | --- | --- | --- |
| PageCopyLoading, GuideEntriesLoading, LegalDocumentsLoading, TaxonomyLoading | server | [pages](ops/editorial/pages/loading.tsx), [guides](ops/editorial/guides/loading.tsx), [legal](ops/editorial/legal/loading.tsx), [taxonomy](ops/editorial/taxonomy/loading.tsx) `loading.tsx` | The Suspense fallback for each of these four areas and the pages under it. |
| PageCopyPage | server | [src/app/(ops)/ops/editorial/pages/page.tsx](ops/editorial/pages/page.tsx) | Gate, then both term lists and the copy there is. A table per kind, each name opening its copy. A failed read is logged and shows the tables' retry. |
| EditPageCopyPage | server | [src/app/(ops)/ops/editorial/pages/[kind]/[id]/page.tsx](ops/editorial/pages/%5Bkind%5D/%5Bid%5D/page.tsx) | Gate, then the term and its copy, or none yet. A bad kind, a bad id and an id that is no term of that kind are a 404. |
| listPageCopyForEditing | server (DB read) | [src/server/db/editorial.ts](../../server/db/editorial.ts) | Staff only; the copy that exists for both kinds, up to 200 each. Not audited. |
| savePageCopy | server (DB write) | [src/server/db/editorial.ts](../../server/db/editorial.ts) | Creates or replaces the copy under a lock; with an intent the status comes from the locked row. One audit row in the same transaction (`page_copy.created`, saved, published, unpublished; ids only), then `updateTag` for what guests could see before and after. |
| PageCopyList, PageCopyForm | server | [src/components/EditorialAdmin/PageCopyList.tsx](../../components/EditorialAdmin/PageCopyList.tsx), [PageCopyForm.tsx](../../components/EditorialAdmin/PageCopyForm.tsx) | Two tables; the form with heading, description, two text editors, and save and publish or unpublish buttons. |
| savePageCopyAction | action | [src/server/actions/editorialContent.ts](../../server/actions/editorialContent.ts) | Parses the form, passes the button's intent to `savePageCopy`, and returns to the page with the result. |
| GuideEntriesPage | server | [src/app/(ops)/ops/editorial/guides/page.tsx](ops/editorial/guides/page.tsx) | Gate, then `readExperiencesForOps` filtered to guide-only, 25 a page with the cursor in the address. |
| EditGuideEntryPage | server | [src/app/(ops)/ops/editorial/guides/[id]/page.tsx](ops/editorial/guides/%5Bid%5D/page.tsx) | Gate, then `readExperienceForOps`. A bad id, an unknown id and an experience that is not guide-only are a 404. |
| GuidesList, GuideLinksForm | server | [src/components/EditorialAdmin/GuidesList.tsx](../../components/EditorialAdmin/GuidesList.tsx), [GuideLinksForm.tsx](../../components/EditorialAdmin/GuideLinksForm.tsx) | The experience columns and a form of two address fields; no client island. |
| updateGuideLinks | server (DB write) | [src/server/db/experienceEditor.ts](../../server/db/experienceEditor.ts) | Locks the experience, merges the two links into the content of the locked row (so a concurrent edit of another field is kept), and saves through the same step as `updateExperience`: same rules, one audit row naming the links, same cache clearing. Not guide-only is `not_a_guide`. |
| saveGuideLinksAction | action | [src/server/actions/editorialContent.ts](../../server/actions/editorialContent.ts) | Parses the two addresses and calls `updateGuideLinks`. |
| LegalDocumentsPage | server | [src/app/(ops)/ops/editorial/legal/page.tsx](ops/editorial/legal/page.tsx) | Gate, then the three fixed document keys and each stored one with what is live and waiting. |
| LegalVersionsPage | server | [src/app/(ops)/ops/editorial/legal/[doc]/page.tsx](ops/editorial/legal/%5Bdoc%5D/page.tsx) | Gate, then the versions newest first and the form that starts the next one from the newest. A key that is no document key is a 404. |
| EditLegalDraftPage | server | [src/app/(ops)/ops/editorial/legal/[doc]/[id]/page.tsx](ops/editorial/legal/%5Bdoc%5D/%5Bid%5D/page.tsx) | Gate, then the draft: its edit form, or with `?confirm=1` on a draft that has text the publish confirm step (`showsPublishConfirm`). An unknown id is a 404 and a version that is final returns to the versions with a notice. |
| listLegalDocSummaries, startLegalDraft, saveLegalDraft, publishLegalDraft | server (DB) | [src/server/db/legalAdmin.ts](../../server/db/legalAdmin.ts) | Staff only. They call `legal.ts`, passing each write the builder for its audit row (`legal_document.drafted`, edited, published; the key and version, never the text), which the write puts in its own transaction, so the row exists exactly when the change does. `startLegalDraft` answers `unknown_document` and writes nothing for a key that is not a fixed document and has no version. |
| LegalDocsList, LegalVersions, LegalDraftForm | server | [src/components/EditorialAdmin/LegalDocsList.tsx](../../components/EditorialAdmin/LegalDocsList.tsx), [LegalVersions.tsx](../../components/EditorialAdmin/LegalVersions.tsx), [LegalDraftForm.tsx](../../components/EditorialAdmin/LegalDraftForm.tsx) | The document list, the versions table, and the title and text form with save and publish. |
| LegalPublishConfirm | server | [src/components/EditorialAdmin/LegalPublishConfirm.tsx](../../components/EditorialAdmin/LegalPublishConfirm.tsx) | Replaces the edit form: the document, version and saved title, that publishing is final, a form posting the saved title and text to `saveLegalDraftAction` with the publish intent, and a Keep editing link. |
| startLegalDraftAction, saveLegalDraftAction | action | [src/server/actions/editorialContent.ts](../../server/actions/editorialContent.ts) | Start a draft (only for a fixed document or a key that already has a version); save a draft; the edit form's Publish button saves and goes to `?confirm=1`, and the confirm step's button publishes after a save that came through. A final version or a draft below a published one is a notice. |
| TaxonomyPage | server | [src/app/(ops)/ops/editorial/taxonomy/page.tsx](ops/editorial/taxonomy/page.tsx) | Gate, then both lists, retired terms included. A failed read is logged and shows the lists' retry. |
| NewTermPage, RenameTermPage | server | [src/app/(ops)/ops/editorial/taxonomy/[kind]/new/page.tsx](ops/editorial/taxonomy/%5Bkind%5D/new/page.tsx), [[kind]/[id]/page.tsx](ops/editorial/taxonomy/%5Bkind%5D/%5Bid%5D/page.tsx) | The add form and the rename form. A bad kind, and an id that is no term of the kind, are a 404. |
| listTaxonomyForEditing | server (DB read) | [src/server/db/taxonomy.ts](../../server/db/taxonomy.ts) | Staff only; every term of a kind in list order with its state, retired ones too, up to 100, read through `listCategories` and `listNeighborhoods` with `withState`. Not audited. |
| addTaxonomyTerm, renameTaxonomyTerm, clickTaxonomyTerm | server (DB write) | [src/server/db/taxonomy.ts](../../server/db/taxonomy.ts) | One transaction: the kind's lock, the list read under row locks, the `src/lib/taxonomy.ts` decision, the write, one audit row (`category.retired` and the like; ids only), then `updateTag` for `taxonomy`. A refusal writes nothing. |
| lockReferencedTerm | server (DB read) | [src/server/db/taxonomy.ts](../../server/db/taxonomy.ts) | The experience save's read of its category and neighborhood, with a shared row lock, so a retire waits for the save or is seen by it. |
| TaxonomyLists, TaxonomyTermForm | server | [src/components/EditorialAdmin/TaxonomyLists.tsx](../../components/EditorialAdmin/TaxonomyLists.tsx), [TaxonomyTermForm.tsx](../../components/EditorialAdmin/TaxonomyTermForm.tsx) | One form per list with move up, move down, retire or bring back, and a rename link on each row, each naming its term for a screen reader. A disabled button is described by the sentence that says why (already first, already last, the last one in use). |
| addTaxonomyAction, renameTaxonomyAction, taxonomyClickAction | action | [src/server/actions/editorialContent.ts](../../server/actions/editorialContent.ts) | Parse the form or the click, call the one data-layer function, and return with a `?notice=` code; a taken address or name returns to the form with the field. |

## Arrival order

Nothing on an ops page is cached. The order below is for every page outside `/ops/editorial`. Editorial pages also have a `loading.tsx` boundary, so the shell can arrive with a Loading line before the page body.

1. The server renders `OpsLayout`, `SiteShell`, the route page and `RenderPerRequest` for the request. The page awaits `readOpsCaller()`, runs the gate, then awaits its reads. The shell and the page body ship together in one response.
2. `OpsAreaNav` is the one streamed part outside the editorial routes. Its fallback is `null`, so the nav links appear after the caller read finishes, and only for a holder of `ops`.
3. The client hydrates the submit buttons and the group error boundary. Forms work without script, because they post to the server action directly.

## Key user paths

### Approving an experience

1. The review queue lists `in_review` experiences. A row opens `/ops/review/<id>`.
2. Approve posts `approveExperienceAction`. It checks the role, then `decideExperienceReview` locks the experience and refuses without photo alt text or with a suspended host.
3. One audit row is written. After the commit, the listing tags clear with `updateTag`.
4. The redirect goes to the queue with `?notice=approved`.

### Cancelling a session

1. The session page reads the impact with `readOpsSession` and hands the form a fingerprint of it in a hidden field.
2. `cancelOpsSessionAction` refuses if the session ended, a booking cannot be refunded in full, or the fingerprint no longer matches what is true now.
3. `cancelSession` releases holds, cancels and refunds each booking, and queues emails.
4. Then `revalidateTag(..., 'max')` runs for the session and experience, so the first guest request after may still see the old page.

### Adding a host

1. `/ops/hosts/new` shows the form and records that it was opened, through `readNewHostForm`.
2. `createHostAction` parses the form, then `createHost` makes the host, the owner account (marked verified), the owner grant, the optional agreement acceptance and the audit rows in one transaction.
3. `inviteHostOwner` emails a sign-in link.
4. The redirect lands on the host's page. No guest cache is touched.

## What an ops change clears in the guest caches

Ops pages hold no cache of their own. Their changes reach the guest side through `tagsForChanges()` in [src/lib/cacheTags.ts](../../lib/cacheTags.ts), applied by [src/server/cache/invalidate.ts](../../server/cache/invalidate.ts). The experience page's shell and its upcoming dates carry `experience:id`. Spaces left carries `session:id`. Browse, the home cards and the host page carry `catalog` and the experience tags. `updateTag` makes the next request fresh. `revalidateTag(tag, 'max')` serves one stale response first.

| Change | What clears | When the guest sees it |
| --- | --- | --- |
| Edit an experience or a guide entry's links (`updateExperienceAction`, `saveGuideLinksAction`) | The listing, for the old and the new place, only if guest-visible: `experience:id`, `guide-entry:id`, `catalog`, `neighborhood:slug`, `category:slug` | At once, through `updateTag` |
| Approve, pause, unpause (`approveExperienceAction`, `pauseExperienceAction`, `unpauseExperienceAction`) | The listing tags, as above | At once, through `updateTag` |
| Suspend or unsuspend a host (`suspendHostAction`, `unsuspendHostAction`) | The listing tags for each of the host's experiences | At once, through `updateTag` |
| Add a photo (`addExperiencePhotoAction`) | `experience:id`, only if guest-visible | At once, through `updateTag` |
| Add weekly slots (`addWeeklySlotsAction`) | `experience:id`, only if sessions were made | At once, through `updateTag` |
| Change seats on a slot or a session (`updateSlotSeatsAction`, `changeOpsAllocationAction`) | `session:id`, per session | At once, through `updateTag` |
| Cancel a session (`cancelOpsSessionAction`, and each step of `pauseOpsExperienceAction`) | `session:id` and `experience:id` | After one stale response, through `revalidateTag` with `max` |
| Pause from the session page (`pauseOpsExperienceAction`, the pause itself) | The listing tags, as the pause above | At once, through `updateTag` |
| Cancel a booking (`cancelBookingAction`) | `session:id`, only if it was cancelled | After one stale response, through `revalidateTag` with `max` |
| Save, publish or unpublish a help article (`saveEntryAction`) | Only when guests could see the article before or after: `help-articles` only (there is no per-article tag). Saving a draft that stays a draft clears nothing | At once, through `updateTag` |
| Hide or show a guest review (`hideReviewAction`, `unhideReviewAction`) | `experience:id`, only if the review changed | At once, through `updateTag` |
| Reject a review, create an experience (`rejectExperienceAction`, `createExperienceAction`) | Nothing, because the experience is never guest-visible | Not applicable |
| Edit a host (`updateHostAction`) | A new name, slug, about text, or time zone: `catalog` and the host's experiences. A notice address alone: nothing | At once, through `updateTag` |
| Accept the agreement, invites (`acceptHostAgreementAction`, `resendHostInviteAction`, `createHostAction`) | Nothing | Not applicable |
| Refund, retry, resend, void links (`refundBookingAction`, `retryRefundAction`, `resendConfirmationAction`, `voidLinksAction`) | Nothing | Not applicable |
| Save settings (`updateSettingsAction`) | The `settings` tag, only when a setting changed: the banner and switches `getGuestSettings` serves | At once, through `updateTag` |
| Save, publish or unpublish page copy (`savePageCopyAction`) | `category:slug` or `neighborhood:slug`, only when guests could see the copy before or after | At once, through `updateTag` |
| Move, switch or edit a home module (`homeModuleOpAction`, `saveHomeModuleAction`) | `home`, after a save | At once, through `updateTag` |
| Save a Pick or change its experiences (`saveCollectionAction`, `collectionItemsAction`) | `pick:slug` and `home`, only when guests could see the Pick before or after | At once, through `updateTag` |
| Publish a legal document (`saveLegalDraftAction`; starting or saving a draft clears nothing) | `legal:doc` | At once, through `updateTag` |
| Add, rename, move, retire or bring back a category or neighborhood (`addTaxonomyAction`, `renameTaxonomyAction`, `taxonomyClickAction`) | `taxonomy`, only if something was saved | At once, through `updateTag` |
| Run the pulse from the test console (`runOpsPulseAction`) | `session:id` where lapsed holds were released or a queued job confirmed a payment, `experience:id` where sessions were generated | After one stale response, through `revalidateTag` with `max` |
| Run one job or drain the queue from the test console (`runOpsJobAction`, `drainOpsJobsAction`) | `session:id`, when a job confirms a payment | After one stale response, through `revalidateTag` with `max` |
| Staff, support, audit, mailbox, and the other test console actions | Nothing | Not applicable; the demo reset clears no tag either |

## Worth knowing

- Session and booking cancels clear caches more weakly than edits. Edits, pauses, approvals and seat changes use `updateTag`. Both cancels use `revalidateTag(..., 'max')`, so one guest response afterwards can still show the cancelled session as bookable. The `cancelSession` comment says it runs in a Server Action only, which would allow the stronger call.
- A non-ops visitor gets a 200 sign-in page, and an unknown address is a 200 too. `OpsAccessDenied` is returned, not thrown. The catch-all calls `notFound()` after `connection()`, and the comment in [renderPerRequest.tsx](../renderPerRequest.tsx) admits the status stays 200 and the page appears only once script runs.
- Reading the audit log writes to it. Opening `/ops/audit`, a blank new-host form, or the ops home each add a row. Experience, review, guest reviews and availability reads, and the entire test console including the demo data reset, write none.
- The test console is not in the nav. `opsNavLinks` lists twenty entries and no `/ops/dev`. It is the only page open to `admin`, and a production deployment (`VERCEL_ENV`) shuts its actions. The mailbox's shared-secret unlock is the other place the environment decides what an ops action does.
- The mailbox has no ops check of its own. Its page skips `holdsOpsRole`; `loadMailbox` decides, and `unlockDevMailbox` is the one ops action that does not call `opsCallerOrLeave`.
- Forms work without script, yet every submit button hydrates. `Button` is a `'use client'` file, so each form's button is a client component. The pages and views around it are server components, and `ButtonLink` deliberately is not.
- The layout has its own root. [layout.tsx](layout.tsx) renders `html` and `body`. Nothing is shared with the guest layout, and `RenderPerRequest` sits beside the shell so no shell is prerendered.

Read from main at cd8c855. Role names and gate helpers: [src/server/auth/caller.ts](../../server/auth/caller.ts), [src/server/opsAccess.ts](../../server/opsAccess.ts), [src/lib/opsNav.ts](../../lib/opsNav.ts). Audit helpers: [src/server/db/audit.ts](../../server/db/audit.ts). Cache tags: [src/lib/cacheTags.ts](../../lib/cacheTags.ts), [src/server/cache/invalidate.ts](../../server/cache/invalidate.ts).

Rendered view: https://defaultdave.github.io/ramble-pm/maps/ops.html
