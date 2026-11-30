// Postes de raccordement proposés : libellés uniquement, aucun montant n'est prérempli.
export const CONNECTION_ITEMS = {
  BT: [
    ["study", "Étude de raccordement"],
    ["protections", "Coffret et protections"],
    ["cabling", "Câblage"],
    ["works", "Travaux de raccordement"],
    ["labor", "Main-d'œuvre"],
    ["extras", "Prestations complémentaires"],
  ],
  MT_HTA: [
    ["studies", "Études techniques"],
    ["substation", "Poste de transformation"],
    ["transformer", "Transformateur"],
    ["hta_cells", "Cellules HTA"],
    ["protections", "Protections électriques"],
    ["hta_cables", "Câbles HTA"],
    ["civil_works", "Génie civil"],
    ["works", "Travaux de raccordement"],
    ["commissioning", "Essais et mise en service"],
    ["grid_operator", "Prestations du gestionnaire de réseau"],
  ],
} as const satisfies Record<string, readonly (readonly [string, string])[]>;

export const CONNECTION_SOURCES = {
  manual: "Saisie manuelle",
  study: "Étude technique",
  supplier: "Proposition fournisseur",
  grid_operator: "Gestionnaire de réseau",
} as const;

export type ConnectionSource = keyof typeof CONNECTION_SOURCES;
