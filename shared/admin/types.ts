/** A row of D1 `admin_users`, as GET /api/admin/organizers returns it. */
export interface AdminUserRow {
  clerk_user_id: string
  email: string
  name: string | null
  organizer: boolean
  requested_at: string
  decided_at: string | null
  decided_by: string | null
  /** The bootstrap owner's row: always an organizer, cannot be changed. */
  owner: boolean
}
