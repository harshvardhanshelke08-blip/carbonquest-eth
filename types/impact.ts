/**
 * CarbonQuest Domain Model Types
 * Defines data structures for environmental tracking, carbon offsets,
 * and future on-chain verification without mock API logic.
 */

export type ImpactCategory =
  | 'reforestation'
  | 'renewable_energy'
  | 'ocean_cleanup'
  | 'methane_capture'
  | 'soil_carbon';

export type VerificationStatus =
  | 'pending'
  | 'verified'
  | 'retired'
  | 'audited';

export interface EnvironmentalMetric {
  id: string;
  label: string;
  value: number;
  unit: string;
  changePercentage?: number;
  description?: string;
}

export interface ImpactProjectSummary {
  id: string;
  name: string;
  category: ImpactCategory;
  location: string;
  carbonOffsetTons: number;
  status: VerificationStatus;
  registryStandard?: string; // e.g. Gold Standard, Verra
}

export interface UserImpactOverview {
  totalOffsetKg: number;
  treesPlanted: number;
  activeProjectsCount: number;
  ecoScore: number;
}
