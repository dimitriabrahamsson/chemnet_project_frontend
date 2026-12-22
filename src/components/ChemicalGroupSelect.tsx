import React from 'react';
import {
  ALL_CHEMICALS,
  BROAD_CHEMICAL_GROUPS,
  CHEMICAL_CLASS_GROUPS,
} from '@/constants/chemicalGroups';

interface ChemicalGroupSelectProps {
  value: string;
  onChange: (value: string) => void;
}

/** Picks which chemicals a funder or university search shows. */
export default function ChemicalGroupSelect({ value, onChange }: ChemicalGroupSelectProps) {
  return (
    <div>
      <label htmlFor="chemical-group" className="block text-sm font-medium text-gray-700 mb-2">
        Chemical group
      </label>
      <select
        id="chemical-group"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-ink focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
      >
        <option value={ALL_CHEMICALS}>All chemicals</option>
        <optgroup label="Broad type">
          {BROAD_CHEMICAL_GROUPS.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </optgroup>
        <optgroup label="Chemical class">
          {CHEMICAL_CLASS_GROUPS.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </optgroup>
      </select>
      <p className="mt-1 text-xs text-ink-soft">
        Groups are assigned from chemical names. Names that fit no group appear only under All chemicals.
      </p>
    </div>
  );
}
