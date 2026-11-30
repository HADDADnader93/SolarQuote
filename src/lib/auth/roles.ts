export type Role = "admin" | "commercial" | "technician" | "accountant";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrateur",
  commercial: "Commercial",
  technician: "Technicien",
  accountant: "Comptable",
};
