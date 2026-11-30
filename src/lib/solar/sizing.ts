export type Sizing = {
  total_kwc?: number;
  panel_count?: number;
  panel_unit_power_wc?: number;
  inverter_power_kw?: number;
  inverter_count?: number;
  storage_power_kw?: number;
  tilt_deg?: number;
};

// Puissance crête (kWc) = nombre de panneaux × puissance unitaire (Wc) / 1000.
export function computeKwc(panelCount?: number, unitPowerWc?: number): number | undefined {
  if (!panelCount || !unitPowerWc) return undefined;
  return Math.round(panelCount * unitPowerWc) / 1000;
}

// Seuil indicatif de cohérence onduleur/champ PV : à adapter à l'étude technique.
const INVERTER_RATIO_RANGE = [0.7, 1.3] as const;

export function validateSizing(s: Sizing, installationType?: string) {
  const errors: string[] = [];
  const warnings: string[] = [];

  const computed = computeKwc(s.panel_count, s.panel_unit_power_wc);
  if (computed !== undefined && s.total_kwc !== undefined && Math.abs(computed - s.total_kwc) > 0.001) {
    errors.push(`La puissance totale (${s.total_kwc} kWc) ne correspond pas au calcul panneaux × puissance unitaire (${computed} kWc).`);
  }
  const kwc = computed ?? s.total_kwc;
  if (kwc !== undefined && kwc <= 0) errors.push("La puissance totale doit être positive.");

  if (s.tilt_deg !== undefined && (s.tilt_deg < 0 || s.tilt_deg > 90)) {
    errors.push("L'inclinaison doit être comprise entre 0° et 90°.");
  }
  if (installationType === "battery" && !s.storage_power_kw) {
    errors.push("Une installation avec batteries nécessite une puissance de stockage.");
  }

  if (kwc && s.inverter_power_kw && s.inverter_count) {
    const ratio = (s.inverter_power_kw * s.inverter_count) / kwc;
    if (ratio < INVERTER_RATIO_RANGE[0] || ratio > INVERTER_RATIO_RANGE[1]) {
      warnings.push(
        `Puissance onduleurs / puissance crête = ${ratio.toFixed(2)} : hors de la plage indicative ${INVERTER_RATIO_RANGE[0]}–${INVERTER_RATIO_RANGE[1]}. À valider par l'étude technique.`,
      );
    }
  }
  return { errors, warnings, kwc };
}
