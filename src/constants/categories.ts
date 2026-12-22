/**
 * Funder type colours. Public and academic money is cool (blue, purple, teal);
 * industry money is warm (brick red for corporate funders, amber for
 * industry-backed nonprofits). Unrecognised funders are grey.
 */
export const CATEGORY_COLORS: Record<string, string> = {
  Government: '#2F5D8C',
  University: '#6B4C9A',
  Foundation: '#3E8E7E',
  Company: '#C8553D',
  'Industry Nonprofit': '#E39B4B',
  Unknown: '#A0A4AB',
};

/** Text colour that stays readable on top of each category colour. */
export const CATEGORY_TEXT_COLORS: Record<string, string> = {
  Government: '#FFFFFF',
  University: '#FFFFFF',
  Foundation: '#FFFFFF',
  Company: '#FFFFFF',
  'Industry Nonprofit': '#14213D',
  Unknown: '#14213D',
};

export const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  Unknown: 'Not Recognized',
  // A company's own money.
  Company: 'Corporate',
  // Trade associations, industry research institutes and corporate
  // foundations, funded mainly by an industry.
  'Industry Nonprofit': 'Industry-backed',
};

export const getCategoryColor = (category: string): string => {
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Unknown;
};

export const getCategoryTextColor = (category: string): string => {
  return CATEGORY_TEXT_COLORS[category] ?? CATEGORY_TEXT_COLORS.Unknown;
};

export const formatCategoryDisplayName = (category: string): string => {
  return CATEGORY_DISPLAY_NAMES[category] ?? category;
};
