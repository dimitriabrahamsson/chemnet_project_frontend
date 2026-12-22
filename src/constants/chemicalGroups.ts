/**
 * Chemical groups the API can filter a funder's or university's chemicals by.
 * Names match the backend (networkviewer/utils/chemical_groups.py).
 */
export const ALL_CHEMICALS = 'All';

export const BROAD_CHEMICAL_GROUPS = ['Organic', 'Inorganic'];

export const CHEMICAL_CLASS_GROUPS = [
  'Metals and metalloids',
  'PFAS',
  'Halogenated organics',
  'Flame retardants and plasticizers',
  'Petroleum hydrocarbons and PAHs',
  'Pesticides',
  'Pharmaceuticals and hormones',
  'Plastics and polymers',
  'Air pollutants and greenhouse gases',
  'Nutrients (nitrogen and phosphorus)',
  'Disinfection byproducts',
];

export const CHEMICAL_GROUP_OPTIONS = [ALL_CHEMICALS, ...BROAD_CHEMICAL_GROUPS, ...CHEMICAL_CLASS_GROUPS];

/** The group a URL or form value names (any case), or "All". */
export function resolveChemicalGroup(value: string | null | undefined): string {
  const wanted = (value || '').trim().toLowerCase();
  return CHEMICAL_GROUP_OPTIONS.find((option) => option.toLowerCase() === wanted) ?? ALL_CHEMICALS;
}
