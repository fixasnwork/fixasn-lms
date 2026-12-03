# Package access duration

## Participant groups (December 2026)

On mobile (below 768px), Gabung Grup is a compact icon-only circular button opening a scrollable bottom sheet. Desktop retains the labeled button and dropdown. Both use primary surfaces, social platform logos inside the group list, a three-second appearance delay and a short entrance animation; the floating control is hidden on the quiz-player route. Changing viewport presentation closes any open panel.

The user shell includes a fixed bottom-right **Gabung Grup** dropdown, positioned above the mobile bottom navigation. It uses the existing `react-social-icons` library for WhatsApp (`#25D366`) and Telegram (`#229ED9`) logos. Invitations are grouped by package name. `GET /api/users/me/groups` fetches only packages with configured groups and a verified/unexpired payment, direct enrollment grant, or currently available trial access. The endpoint preserves active-session checks and uses private/no-store responses; the menu fetches on opening and refreshes every 30 seconds while open. Packages with paid or enrollment access remain eligible after sales close. Card/detail group buttons use the same social logos.

Packages have optional `telegramGroupUrl` and `whatsappGroupUrl` fields, managed in the admin package form. Only HTTPS links on `t.me`/`telegram.me` and `chat.whatsapp.com`, respectively, are accepted; blank fields clear saved links. The public package list/detail responses omit invitation URLs, and the user layout omits them from hydrated package data.

`GET /api/packages/[packageId]/groups` preserves the active-session guard and returns links only to admins, users with verified/unexpired package payments, direct enrollment grants (`UserPurchase.paymentId = null`, not deleted), or logged-in users with an available trial package. Paid access remains valid after sales close. Pending/rejected/expired purchases do not unlock groups. Responses are private and not cached; client queries are scoped to the signed-in email and refresh every 30 seconds. The Beli Paket cards and detail dialogs display join buttons for eligible users; public landing cards do not fetch links. Joining occurs through the external group invitation.

Migration: `prisma/migrations/20261202000000_package_group_links/migration.sql`. It has **not been applied**; apply it before running this schema against an existing database. Prisma Client was generated locally. Tests have been added/updated but not run; build/dev server were not run. ESLint passed; repository TypeScript checking still reports the existing video-test fixture/mock errors.

## Access rules

Admin Settings offers 1, 3, 6, or 12 months per package. API and database validation accept any positive integer number of months, independently of dropdown choices. Adding a dropdown option does not require a schema migration. Existing packages receive 1 year during the initial migration; new packages default to 1 month.

- `Package.startDate/endDate` define the sales window. Closing sales does not end an existing purchase's access. Tryouts retain their own scheduling window.
- Free tryout access is also granted by membership in an available, non-deleted package with `isTrial: true`, even when the tryout itself is not a trial. Free packages require a start date at or before now and no end date or a future end date. Closing that free window ends this access path; a direct trial flag or another verified, unexpired purchase can still grant access. The user tryout list and dashboard follow the same rule, deduplicating shared tryouts by ID. This does not grant video access.
- Checkout snapshots duration into `Payment.accessDurationMonths`. Later package edits do not change that purchase.
- Pending payments do not grant access. First admin verification sets `verifiedAt` and `accessExpiresAt` in the same transaction as status and the purchase grant.
- Expiry uses calendar months in Asia/Makassar (WITA), with the last day clamped for shorter months. Access is denied at the expiry instant.
- Repeated verification never restarts the clock. A new payment is needed for a new access period; it starts when that payment is verified and does not stack on the previous period.
- Access checks evaluate all active verified payments. A pending renewal or revocation of one payment does not invalidate a different active payment.
- The migration copies the package's old end date into legacy verified payments; packages without an end date keep null expiry. Legacy pending payments receive the current package duration when verified. Legacy direct video grants without a payment remain valid.
- Tryout start/resume, attempt reads/writes, video catalog, PDF pages, and progress writes enforce access on the server. Admin question-bank reads are admin-only. Dashboard, profile and package ownership use the same verified/expiry rules.
- Client payment/video queries refresh on focus and every 30 seconds while mounted; server gates check expiry on every request.

Schema and SQL are prepared in `prisma/migrations/20261115000000_package_access_duration/migration.sql`. The follow-up migration `20261115000001_allow_positive_access_duration` replaces fixed option constraints with positive-integer checks, including on databases where the initial migration was already applied. Apply both pending migrations and generate the Prisma client before using this feature. These commands have not been run as part of this implementation. Tests were authored/updated but not executed; build and development server were not run.
