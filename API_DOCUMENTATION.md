# TripSync API Documentation

All authenticated endpoints require a valid Better Auth session cookie (`requireSession()`). Trip-scoped endpoints enforce membership and RBAC (`member`, `editor`, `admin`, `owner`) via `requireTripAccess()`.

## Authentication
- `ALL /api/auth/[...all]`: Better Auth handler (Sign Up, Sign In, Sign Out, Google OAuth, Email Verification, Password Reset, Session Management).

## User Profile & Notifications
- `GET /api/profile`: Fetch current user + `user_profiles`.
- `PATCH /api/profile`: Update name, username, phone, bio, avatar, preferred currency/timezone.
- `GET /api/notifications`: List user's notifications & unread count.
- `PATCH /api/notifications`: Mark all notifications as read.
- `PATCH /api/notifications/[id]`: Mark one notification as read.
- `DELETE /api/notifications/[id]`: Delete a notification.
- `GET / PATCH /api/notification-preferences`: Read or update notification preferences.

## Trips, Members & Invitations
- `GET /api/trips`: List user's trips with summary stats and net balances.
- `POST /api/trips`: Create a trip with destinations, auto-generated itinerary days, budget, and initial invitation code.
- `GET /api/trips/[tripId]`: Trip details, destinations, and members (`member`+).
- `PATCH /api/trips/[tripId]`: Update trip details or archive/restore (`admin`+).
- `DELETE /api/trips/[tripId]`: Delete trip (`owner` only).
- `GET / POST /api/trips/[tripId]/invitations`: List or create invitation codes (`admin`+).
- `DELETE /api/trips/[tripId]/invitations/[invitationId]`: Revoke invitation (`admin`+).
- `GET / PATCH / DELETE /api/trips/[tripId]/members`: List members with balances, update roles, transfer ownership, or remove members (`admin`+ / `owner`).
- `GET / PATCH /api/trips/[tripId]/join-requests`: List or approve/reject pending join requests (`admin`+).
- `GET /api/join?code=...`: Preview trip invitation.
- `POST /api/join`: Join a trip or submit a join request using an invitation code.

## Itinerary
- `GET /api/trips/[tripId]/itinerary`: List days and activities (`member`+).
- `POST /api/trips/[tripId]/itinerary`: Add day or activity (`editor`+).
- `PATCH /api/trips/[tripId]/itinerary`: Reorder / move activities across days (`editor`+).
- `PATCH / DELETE /api/trips/[tripId]/itinerary/[itemId]`: Update, toggle completion, or delete activity (`editor`+).

## Expenses & Settlements
- `GET /api/trips/[tripId]/expenses`: List expenses, participants, and member summary (`member`+).
- `POST /api/trips/[tripId]/expenses`: Create expense with 4 split methods (`equal`, `unequal`, `percentage`, `shares`) in a DB transaction + audit log (`member`+).
- `DELETE /api/trips/[tripId]/expenses/[expenseId]`: Soft-delete expense + audit log (creator or `admin`+).
- `GET /api/trips/[tripId]/balances`: Member balances, deterministic simplified debts, and settlement history (`member`+).
- `POST /api/trips/[tripId]/settlements`: Record a settlement payment (`member`+).
- `PATCH /api/trips/[tripId]/settlements/[settlementId]`: Confirm, reject, or dispute a settlement (receiver or `admin`+).

## Chat, Documents, Activity & Exports
- `GET / POST / PATCH /api/trips/[tripId]/chat`: Paginated messages, send text/location/reply, edit, soft-delete, toggle reactions (`member`+).
- `POST /api/pusher/auth`: Private channel authorization for `private-trip-{tripId}` (`member`+).
- `GET / POST /api/trips/[tripId]/documents`: List or upload validated documents (`member`+).
- `PATCH / DELETE /api/trips/[tripId]/documents/[docId]`: Rename or delete document.
- `GET /api/trips/[tripId]/documents/[docId]/download`: Authorized file download / signed S3 URL redirect.
- `GET /api/trips/[tripId]/activity`: Chronological trip activity feed (`member`+).
- `GET / PUT /api/trips/[tripId]/analytics`: Spending analytics & budget configuration.
- `GET /api/trips/[tripId]/export/csv`: Export expenses, members, or settlements CSV.
- `GET /api/trips/[tripId]/export/pdf`: Server-side PDF trip report.
