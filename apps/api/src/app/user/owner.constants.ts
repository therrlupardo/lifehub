/**
 * Fixed id for the single owner `User` row (ADR 0001). Migrations that need
 * to seed per-user content ahead of app boot (e.g. `seed_training_content`)
 * insert the owner with this SAME id, so the runtime provisioning in
 * `OwnerService` and migration-time seeding always agree on one row.
 */
export const OWNER_ID = '00000000-0000-0000-0000-000000000001';
