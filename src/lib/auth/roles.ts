export type Role = "admin" | "commercial" | "technician" | "accountant";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrateur",
  commercial: "Commercial",
  technician: "Technicien",
  accountant: "Comptable",
};

export const canInvoice = (role: Role) => role === "admin" || role === "commercial" || role === "accountant";
