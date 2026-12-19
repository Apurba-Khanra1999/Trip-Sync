export type TripRole = "owner" | "admin" | "editor" | "member";

const ROLE_WEIGHT: Record<TripRole, number> = {
  member: 1,
  editor: 2,
  admin: 3,
  owner: 4,
};

export function hasMinRole(role: TripRole, minRole: TripRole): boolean {
  return ROLE_WEIGHT[role] >= ROLE_WEIGHT[minRole];
}
