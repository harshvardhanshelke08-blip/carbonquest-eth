/**
 * CarbonQuest Activity Categories
 * Milestone 3 - The 7 Official Environmental Activity Categories
 */

import { Ionicons } from '@expo/vector-icons';
import { ActivityCategory } from '@/types/dashboard';

export interface CategoryDefinition {
  id: ActivityCategory;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  description: string;
  estimatedImpact: string;
  defaultPoints: number;
}

export const ACTIVITY_CATEGORIES: CategoryDefinition[] = [
  {
    id: 'tree_plantation',
    label: 'Tree Plantation',
    icon: 'leaf',
    description: 'Planting trees, native flora, and community greening',
    estimatedImpact: '-22.0 kg CO₂e',
    defaultPoints: 100,
  },
  {
    id: 'waste_recycling',
    label: 'Waste Recycling',
    icon: 'refresh-circle',
    description: 'Composting, e-waste, and material upcycling',
    estimatedImpact: '-8.5 kg CO₂e',
    defaultPoints: 50,
  },
  {
    id: 'plastic_cleanup',
    label: 'Plastic Cleanup',
    icon: 'trash-bin',
    description: 'Beach, river, park, and roadside plastic collection',
    estimatedImpact: '-14.0 kg Waste',
    defaultPoints: 80,
  },
  {
    id: 'renewable_energy',
    label: 'Renewable Energy',
    icon: 'sunny',
    description: 'Solar, wind adoption, energy audits, efficiency upgrades',
    estimatedImpact: '-32.0 kg CO₂e',
    defaultPoints: 120,
  },
  {
    id: 'water_conservation',
    label: 'Water Conservation',
    icon: 'water',
    description: 'Rainwater harvesting, greywater reuse, drip irrigation',
    estimatedImpact: '150L Conserved',
    defaultPoints: 60,
  },
  {
    id: 'public_transport',
    label: 'Public Transport',
    icon: 'bus',
    description: 'Bicycle, electric transit, bus, metro, carpooling',
    estimatedImpact: '-11.5 kg CO₂e',
    defaultPoints: 40,
  },
  {
    id: 'other_green',
    label: 'Other Green Activities',
    icon: 'planet',
    description: 'Environmental advocacy, eco-workshops, biodiversity support',
    estimatedImpact: '-5.0 kg CO₂e',
    defaultPoints: 30,
  },
];

export const getCategoryDefinition = (category: ActivityCategory): CategoryDefinition => {
  // Map legacy categories if present
  let normalizedKey: ActivityCategory = category;
  if (category === 'reforestation') normalizedKey = 'tree_plantation';
  if (category === 'clean_energy') normalizedKey = 'renewable_energy';
  if (category === 'recycling') normalizedKey = 'waste_recycling';
  if (category === 'mobility') normalizedKey = 'public_transport';
  if (category === 'conservation') normalizedKey = 'plastic_cleanup';

  const match = ACTIVITY_CATEGORIES.find((c) => c.id === normalizedKey);
  return (
    match ?? {
      id: category,
      label: 'Other Green Activities',
      icon: 'planet',
      description: 'Ecological contribution',
      estimatedImpact: '-5.0 kg CO₂e',
      defaultPoints: 30,
    }
  );
};
