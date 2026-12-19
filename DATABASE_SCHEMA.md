# TripSync Database Schema

Database: **Neon Serverless PostgreSQL** with **Drizzle ORM** (`src/db/schema/`).

## Tables Overview (27 Tables)

### Authentication (Better Auth Managed)
- `user`: Core user identity (`id`, `name`, `email`, `email_verified`, `image`, `created_at`, `updated_at`)
- `session`: Active user sessions (`id`, `expires_at`, `token`, `ip_address`, `user_agent`, `user_id`)
- `account`: OAuth & credential accounts (`id`, `account_id`, `provider_id`, `user_id`, `password`, tokens)
- `verification`: Email verification & password reset tokens (`id`, `identifier`, `value`, `expires_at`)

### User Profiles
- `user_profiles`: Extended user metadata (`id`, `user_id` FK -> `user.id`, `username` unique, `phone`, `bio`, `preferred_currency`, `preferred_timezone`)

### Trips & Membership
- `trips`: Core trip record (`id`, `name`, `description`, `cover_image`, `visibility`, `status`, `start_date`, `end_date`, `primary_destination`, `timezone`, `currency`, `estimated_budget_minor`, `created_by_id`, `archived_at`)
- `trip_members`: Membership & RBAC (`id`, `trip_id`, `user_id`, `role`: `owner | admin | editor | member`, `joined_at`). Unique on `(trip_id, user_id)`.
- `trip_invitations`: Secure invitation records (`id`, `trip_id`, `code`, `token_hash` unique, `created_by_id`, `max_uses`, `uses_count`, `requires_approval`, `expires_at`, `revoked_at`).
- `trip_join_requests`: Pending/reviewed join requests (`id`, `trip_id`, `user_id`, `invitation_id`, `status`, `reviewed_by_id`, `reviewed_at`). Unique on `(trip_id, user_id)`.
- `trip_destinations`: Multi-destination support with coordinates (`id`, `trip_id`, `name`, `country`, `place_id`, `latitude`, `longitude`, `sort_order`).

### Itinerary
- `itinerary_days`: Day-wise structure (`id`, `trip_id`, `day_number`, `date`, `title`, `notes`). Unique on `(trip_id, day_number)`.
- `itinerary_items`: Activities (`id`, `trip_id`, `day_id`, `title`, `description`, `location`, `place_id`, `latitude`, `longitude`, `start_time`, `end_time`, `estimated_duration_minutes`, `estimated_cost_minor`, `category`, `notes`, `booking_confirmation`, `attachments_json`, `is_completed`, `sort_order`, `created_by_id`).

### Expenses & Financial Audit
- `expense_categories`: Default & trip-custom categories (`id`, `trip_id`, `name`, `icon`, `color`, `is_default`).
- `expenses`: Monetary expenses in integer minor units (`id`, `trip_id`, `title`, `description`, `amount_minor`, `currency`, `category_id`, `category_name`, `expense_date`, `paid_by_id`, `split_method`, `receipt_url`, `created_by_id`, `deleted_at`).
- `expense_participants`: Per-member split shares (`id`, `expense_id`, `user_id`, `share_amount_minor`, `share_percentage`, `share_units`). Unique on `(expense_id, user_id)`.
- `expense_audit_logs`: Immutable audit log of expense mutations (`id`, `expense_id`, `trip_id`, `actor_id`, `action`, `previous_data`, `new_data`).

### Settlements
- `settlements`: Recorded payment transfers (`id`, `trip_id`, `payer_id`, `receiver_id`, `amount_minor`, `currency`, `status`, `payment_method`, `reference_number`, `proof_url`, `notes`, `confirmed_by_id`, `confirmed_at`).
- `settlement_allocations`: Links settlements to specific expenses (`id`, `settlement_id`, `expense_id`, `amount_minor`).

### Group Chat
- `chat_messages`: Persisted group messages (`id`, `trip_id`, `sender_id`, `content`, `message_type`, `reply_to_id`, `location_json`, `read_by_json`, `edited_at`, `deleted_at`).
- `chat_attachments`: Files/images attached to messages (`id`, `message_id`, `file_name`, `file_url`, `file_type`, `file_size`).
- `message_reactions`: Emoji reactions (`id`, `message_id`, `user_id`, `emoji`). Unique on `(message_id, user_id, emoji)`.

### Documents, Notifications, Activity & Budget
- `trip_documents`: Uploaded tickets, bookings, receipts (`id`, `trip_id`, `uploaded_by_id`, `title`, `description`, `category`, `file_name`, `file_key`, `mime_type`, `file_size`, `itinerary_item_id`).
- `notifications`: In-app notifications with idempotency (`id`, `user_id`, `trip_id`, `type`, `title`, `body`, `link_url`, `idempotency_key` unique, `is_read`, `read_at`).
- `notification_preferences`: Per-user notification settings (`id`, `user_id` unique, email/in-app/push flags).
- `activity_logs`: Chronological trip activity feed (`id`, `trip_id`, `actor_id`, `action_type`, `entity_type`, `entity_id`, `summary`, `metadata`).
- `trip_budgets`: Overall trip budget & alert threshold (`id`, `trip_id` unique, `total_budget_minor`, `currency`, `alert_threshold_percent`).
- `category_budgets`: Category-level budget targets (`id`, `trip_budget_id`, `category_name`, `budget_minor`).
