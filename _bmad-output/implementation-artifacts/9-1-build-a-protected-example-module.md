---
baseline_commit: 8caa0c8309207cdb634073bc8b1b8fd9e9dda449
---

# Story 9.1: Build a protected example module

Status: in-progress

## Story

As a starter kit developer,
I want a working protected page I can copy,
so that I can add my own module with the same access controls and layout.

## Acceptance Criteria

1. Given a seeded user signed in with a grant for the configured Example Module, when they open `/example-module` directly, then they see one read-only page with typed synthetic records in the themed `AppShell`.
2. Given a seeded user signed in without that grant, when they open `/example-module` directly, then the server redirects them to `/home` before rendering or returning any example records. A grant for another module or a child-only grant does not confer access to the example's top-level page.
3. Given a signed-out visitor, when they open `/example-module` directly, then the existing session guard redirects them to `/login` before resolving the module grant or returning any example records.

## Tasks / Subtasks

- [x] Add a concrete App Router page and check access on the server before rendering (AC 1–3).
  - [x] Create `apps/web/src/app/example-module/page.tsx` and obtain the server session and shell data through `getAuthenticatedShellData()`.
  - [x] Verify the exact configured module and the current session user's effective access against the existing group-to-role-to-module model. Use the authorization contract below.
  - [x] Terminate denied requests with the existing signed-out, password-change, or signed-in redirect as appropriate.
- [x] Render the protected example (AC 1).
  - [x] Keep a small collection of deterministic fictional records in `apps/web/src/app/example-module/records.ts`. Give the records a local TypeScript type with a stable ID and a few display fields.
  - [x] Render the records as a labeled, responsive read-only list or table in `AppShell`, using the existing theme styling. Identify the content as sample data.
- [x] Verify access and shell integration (AC 1–3).
  - [x] Add focused Vitest coverage for the page and authorization decision using the cases below.
  - [x] Exercise all three acceptance paths by direct URL against a local seeded database using a temporary module and grant.

## Dev Notes

### Authorization contract

- Use `/example-module` as the canonical route and `Example Module` as the unique label for its top-level `Module` record. Resolve that record by label, confirm its exact `href` and `parentModuleId: null`, and use its database ID for the grant. Keep the expected label and path together in the route code so a copied module can change both explicitly.
- `getAuthenticatedShellData()` calls `requireAuthenticatedSession()` before the role lookup. It preserves `/login` for a missing session and `/change-password` when the account requires a password change. Use the identity from `session.user.email`, normalized like the existing role resolver.
- Use a bounded, server-side Prisma lookup for the exact record and grant. A regular user qualifies when at least one of their `UserGroupMember` memberships leads through `GroupRole` to a `RoleModule` for that record with `subModuleId: null`. The existing Admin all-modules rule applies to the configured record using the case-insensitive Admin role in the resolved server roles. Missing session identity, missing or mismatched module configuration, no effective grant, and a failed authorization lookup all yield no example content. For signed-in denial use `redirect('/home')`, following `requireAdminSession()`'s page-level redirect convention. Keep the redirect outside any catch for the database lookup.
- `getAuthenticatedShellData()` builds the menu and returns roles, but does not verify a route grant. Both role resolvers can insert a parent into the menu projection for a child grant, so use the direct `RoleModule` relationship for this top-level page. Hardcoded account and role IDs, client state, and menu-link presence are unsuitable as authorization inputs. [Web resolver](../../apps/web/src/lib/role-menu.ts), [BFF resolver](../../apps/bff/src/routes/roles.ts), [Prisma models](../../apps/web/prisma/schema.prisma), [Admin page guard](../../apps/web/src/lib/admin-auth.ts)

### Project structure and UI

| Path | Implementation guidance |
| --- | --- |
| `apps/web/src/app/example-module/page.tsx` | Add an async Server Component. After access is confirmed, pass `session.user`, `menuSections`, `menuLayout`, and the page title to `AppShell`. A dedicated route takes precedence over the existing catch-all. |
| `apps/web/src/app/example-module/records.ts` | Keep the typed fixture within the server-rendered example. Use stable record keys and keep real customer or account data out of the fixture. |
| `apps/web/src/app/example-module/page.unit.test.tsx` | Exercise the actual page boundary with controlled session and authorization dependencies. |
| `apps/web/src/app/customers/page.tsx`, `apps/web/src/app/[...slug]/page.tsx` | Use these as examples of the shell contract and session guard. The example page owns its module-specific check. |
| `apps/web/src/app/layout.tsx`, `apps/web/src/components/AppShell.tsx` | Use the root layout's configured theme and `AppShell`'s supported left and top navigation layouts. Keep example data requests and rendering behind the server check and use the shared shell as designed. |

Use existing Tailwind classes that the theme stylesheets already support. Give table columns semantic headers if using a table, and keep the list or table readable on narrow screens. The fixture is local to the web workspace. `@saas/shared-types` is for contracts crossing workspace boundaries. This page has no example-data API, persistence, mutations, or additional infrastructure. [Project context](../../docs/project-context.md), [Theme guide](../../docs/theme-customization.md), [AppShell](../../apps/web/src/components/AppShell.tsx)

### Scope and local validation

- Story 9.2 owns the persistent example registration and seeded group-to-role grant, plus verification of the menu link. Story 9.3 owns the copy and removal walkthrough. Stories 9.1 and 9.2 share the `Example Module` label and `/example-module` destination. Epics 7 and 8 are deferred for this local starter release.
- To validate 9.1 independently, use a disposable local database with the standard seed data. In Admin → Modules, temporarily create a top-level `Example Module` with `/example-module` as its destination. In Admin → Role-Module, add the module to the existing `Sales` role while keeping its current selections. The seed already links `sales@example.com` through `Sales Group` to `Sales`, and `user@example.com` through `General` to `User`. Open the URL as Sales, as User, and in a signed-out browser context. Remove the temporary module after verification. [Local setup](../../README.md#getting-started), [Seed definitions](../../apps/web/prisma/seed.js), [Admin Modules](../../apps/web/src/app/admin/modules/page.tsx), [Admin Role-Module](../../apps/web/src/app/admin/role-module/page.tsx)

### Testing requirements

| Case | Expected outcome |
| --- | --- |
| Seeded Sales user with the exact module grant | The normal direct route renders typed sample rows inside `AppShell`. |
| Seeded User with no grant | The same URL redirects to `/home` without the example title or records. |
| Signed-out visitor | The same URL redirects to `/login` without looking up a grant or returning example records. |
| Password-change-required session | The existing guard redirects to `/change-password` before example content. |
| Only a child or unrelated module is granted | The top-level example route denies access. |
| Configured module missing or destination changed, missing session email, or lookup error | Access is denied without rendering example records. |
| Seeded Admin | The configured example is allowed under the Admin rule. An unconfigured example is denied. |

In page tests, model `redirect()` as thrown control flow and assert that denied branches cannot reach rendering. For the seeded browser check, start with isolated sessions, open the exact URL in each session, and verify both the final destination and the absence of example content on denied paths. On the allowed path verify the theme and shared shell, with a narrow viewport to check readability. [Page test pattern](../../apps/web/src/app/%5B...slug%5D/page.unit.test.tsx), [Session guard test](../../apps/web/src/lib/auth.unit.test.ts), [Web Vitest config](../../apps/web/vitest.config.ts)

Run `npm exec --workspace=apps/web -- vitest run src/app/example-module/page.unit.test.tsx`, `npm run test:unit --workspace=apps/web`, and `npm run type-check --workspace=apps/web`. Record the seeded local verification in the Dev Agent Record.

### Framework versions

The root lockfile resolves Next.js 16.1.6, NextAuth 4.24.13, React 18.3.1, Tailwind 3.4.19, TypeScript 5.9.3, and Vitest 4.0.18. Use the repository's installed APIs for this story. Next.js documents server-side checks close to the protected data and `redirect()` as terminating Server Component rendering. NextAuth v4 documents `getServerSession()` in Server Components, which the existing `auth.ts` wrapper already provides. [Lockfile](../../package-lock.json), [Next.js authentication](https://nextjs.org/docs/app/guides/authentication), [Next.js redirect](https://nextjs.org/docs/app/api-reference/functions/redirect), [NextAuth v4](https://next-auth.js.org/configuration/nextjs)

### Planning references

- [Epic 9 and Stories 9.1–9.3](../planning-artifacts/epics/epics-saas_monorepo-2026-07-09/EPICS-AND-STORIES.md#epic-9-protected-module-starter)
- [PRD authentication and protected-route requirement](../planning-artifacts/prds/prd-saas_monorepo-2026-07-09/prd.md#frx01-multi-provider-authentication), [module access and menu requirements](../planning-artifacts/prds/prd-saas_monorepo-2026-07-09/prd.md#frx03-configuration-driven-menu-system), [AppShell consistency](../planning-artifacts/prds/prd-saas_monorepo-2026-07-09/prd.md#frx06-dashboard--settings-scaffolds)
- [Architecture decisions AD-02 and AD-06–09](../planning-artifacts/architecture/architecture-saas_monorepo-2026-07-09/ARCHITECTURE-SPINE.md#architecture-decisions). The current Prisma schema shows the group-based access chain used by the implementation.

## Dev Agent Record

### Agent Model Used

### Debug Log References

- Focused Vitest run passed all 8 tests with full statement and branch coverage for the new page. The web TypeScript check passed. The web and BFF integration suites passed all 16 tests.
- The web unit suite passed 180 of 200 tests. Excluding the example module reproduced the same 20 failures. The BFF unit suite passed 11 of 13 tests, with two failures in Dockerfile assertions for the existing Prisma build commands.
- The existing Playwright suite passed the seeded login-to-home test. The login and registration tests failed on selectors for the previous login heading and registration name field. The configured lint script invokes `next lint`, which the installed Next.js CLI treats as a project path.

### Completion Notes List

- The page uses the existing session guard and checks the exact top-level module and its group-to-role grant in one Prisma query. The Admin role bypasses the grant requirement after the module configuration matches. Denials redirect before rendering the three typed sample records.
- In Chromium with a disposable SQLite database, Admin → Modules and Admin → Role-Module were used to register the example and grant it to Sales. Sales opened the URL directly and saw the table in the configured Nation theme at 360 px with no horizontal overflow. The ungranted User and signed-out visitor received server redirects to `/home` and `/login`, respectively, with no sample records in the response or destination page.
- Chromium also verified that Admin could open the configured example, both child-only grant representations were denied, and a mismatched destination denied Sales and Admin. The temporary grant and module were removed and the original effective Sales grants were preserved.
- Story-specific checks passed. The story remains `in-progress` because the BMAD review gate requires the full suite to pass.

### File List

- `apps/web/src/app/example-module/page.tsx`
- `apps/web/src/app/example-module/records.ts`
- `apps/web/src/app/example-module/page.unit.test.tsx`
- `_bmad-output/implementation-artifacts/9-1-build-a-protected-example-module.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

## Change Log

- 2026-12-11. Implemented and verified the protected example route with typed sample data and direct-URL access checks.
