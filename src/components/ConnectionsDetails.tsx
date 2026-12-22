import React from 'react';
import { Network, Circle } from 'lucide-react';
import { CATEGORY_COLORS, formatCategoryDisplayName } from '@/constants/categories';

interface ConnectionsDetailsProps {
  connections: Record<string, unknown>;
  title?: string;
}

const CONNECTION_DISPLAY_NAMES: Record<string, string> = {
  Inchikey: 'InChIKey',
  'Affiliation(s)': 'Affiliations',
  'Funding Sources': 'Funding Sources [Category]',
  Affiliations: 'Affiliations',
  Countries: 'Countries',
  Researchers: 'Researchers [Category]',
  Universities: 'Universities',
  Chemicals: 'Chemicals',
  Companies: 'Companies',
  Collaborators: 'Collaborators [Category]',
};

function renderCategoryText(text: string): React.ReactNode {
  const match = text.match(/^(.*?)(\[(Government|University|Foundation|Company|Industry Nonprofit|Unknown)\])(.*)$/);
  if (!match) {
    return text;
  }

  const prefix = match[1] || '';
  const category = match[3] || 'Unknown';
  const suffix = match[4] || '';
  const categoryDisplay = formatCategoryDisplayName(category);

  return (
    <>
      {prefix}
      <span style={{ color: CATEGORY_COLORS[category] || CATEGORY_COLORS.Unknown, fontWeight: 700 }}>
        [{categoryDisplay}]
      </span>
      {suffix}
    </>
  );
}

const ConnectionsDetails: React.FC<ConnectionsDetailsProps> = ({ connections, title = "Connections" }) => {
  if (!connections || Object.keys(connections).length === 0) {
    return null;
  }

  const renderConnectionValue = (key: string, value: unknown) => {
    // Handle special cases like in Django template
    if (typeof value === 'string') {
      return (
        <li className="text-white-700">
          {renderCategoryText(value)}
        </li>
      );
    }

    if (key === "Inchikey" || key === "Affiliation(s)") {
      return <li className="text-white-700">{String(value ?? '')}</li>;
    }
    
    // Handle arrays
    if (Array.isArray(value)) {
      return value.map((item, index) => (
        <li key={index} className="flex items-start gap-2 text-gray-800">
          <Circle
            size={8}
            className="mt-2 text-blue-900 fill-current flex-shrink-0"
          />

          <span>
            {typeof item === "string"
              ? renderCategoryText(item)
              : JSON.stringify(item)}
          </span>
        </li>
      ));
    }
    
    // Handle objects
    if (typeof value === 'object' && value !== null) {
      return <li className="text-white-700">{JSON.stringify(value)}</li>;
    }
    
    return <li className="text-white-700">{String(value)}</li>;
  };

  return (
    <div className="mt-6 bg-paper-dark border border-rule text-ink rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <Network size={24} className="text-accent" />
        <h3 className="text-xl font-semibold">{title}</h3>
      </div>
      
      <div className="space-y-4">
        {Object.entries(connections).map(([key, items]) => (
          <details
            key={key}
            className="bg-white border border-rule rounded-md px-4 py-2"
          >
            <summary className="cursor-pointer font-semibold text-ink select-none">
              {CONNECTION_DISPLAY_NAMES[key] ?? key}
            </summary>

            <ul className="space-y-1 ml-5 mt-2 text-gray-800">
              {renderConnectionValue(key, items)}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
};

export default ConnectionsDetails;