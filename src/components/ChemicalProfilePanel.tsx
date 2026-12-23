'use client';

import { useCallback, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { ChemicalProfile } from '@/services/api';
import ChemicalStructure from '@/components/ChemicalStructure';

/**
 * PubChem writes carbon-free formulas in alphabetical (Hill) order: "O4S", "O2Si".
 * Simple inorganic formulas read better in the usual order: SO4, SiO2, NH3, HCl.
 */
function conventionalOrder(formula: string): string {
  const parts = formula.match(/[A-Z][a-z]?\d*/g) || [];
  if (parts.join('') !== formula || parts.length !== 2) return formula;
  const [first, second] = parts;
  if (/^O\d*$/.test(first) && !/^H\d*$/.test(second)) return second + first; // O4S -> SO4
  if (/^H\d*$/.test(first) && /^[NP]\d*$/.test(second)) return second + first; // H3N -> NH3
  if (/^(?:Cl|Br|F|I)$/.test(first) && second === 'H') return second + first; // ClH -> HCl
  return formula;
}

/** "C15H16O2" -> C<sub>15</sub>H<sub>16</sub>O<sub>2</sub>; "O4S-2" -> O<sub>4</sub>S<sup>2−</sup>. */
export function Formula({ formula }: { formula: string }) {
  const chargeMatch = formula.match(/([+-])(\d*)$/);
  const body = conventionalOrder(chargeMatch ? formula.slice(0, -chargeMatch[0].length) : formula);
  const parts = body.split(/(\d+)/).filter((part) => part.length > 0);
  return (
    <span className="tabular-nums">
      {parts.map((part, index) =>
        /^\d+$/.test(part) ? <sub key={index}>{part}</sub> : <span key={index}>{part}</span>
      )}
      {chargeMatch && (
        <sup>
          {chargeMatch[2] && chargeMatch[2] !== '1' ? chargeMatch[2] : ''}
          {chargeMatch[1] === '-' ? '\u2212' : '+'}
        </sup>
      )}
    </span>
  );
}

function SourceLinks({ links, className = '' }: { links: { label: string; url: string }[]; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm ${className}`}>
      {links.map((link) => (
        <li key={link.url}>
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-accent underline underline-offset-2 hover:text-accent-dark"
          >
            {link.label}
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  profile: ChemicalProfile;
  displayName: string;
  groups?: string[];
};

/** Summary, facts and structure for one chemical, all from the site's own data. */
export default function ChemicalProfilePanel({ profile, displayName, groups = [] }: Props) {
  const [drawFailed, setDrawFailed] = useState(false);
  const handleDrawError = useCallback(() => setDrawFailed(true), []);

  const facts: { label: string; value: React.ReactNode }[] = [];
  if (profile.cas) facts.push({ label: 'CAS number', value: <span className="font-mono">{profile.cas}</span> });
  if (profile.formula) facts.push({ label: 'Formula', value: <Formula formula={profile.formula} /> });
  if (profile.molecular_weight) {
    facts.push({
      label: 'Molecular weight',
      value: <span className="font-mono">{profile.molecular_weight.toLocaleString(undefined, { maximumFractionDigits: 2 })} g/mol</span>,
    });
  }
  if (profile.iupac_name) facts.push({ label: 'IUPAC name', value: <span className="break-words">{profile.iupac_name}</span> });
  if (profile.dtxsid) facts.push({ label: 'EPA DTXSID', value: <span className="font-mono">{profile.dtxsid}</span> });
  if (profile.inchikey) facts.push({ label: 'InChIKey', value: <span className="font-mono text-xs break-all">{profile.inchikey}</span> });

  const canDraw = profile.structure === 'molecule' && Boolean(profile.smiles) && !drawFailed;
  const links = profile.links || [];
  const sources = profile.summary_sources || [];

  return (
    <section className="bg-white border border-rule rounded-lg p-6 mb-6" aria-labelledby="chemical-about">
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 min-w-0">
          <h2 id="chemical-about" className="font-display text-2xl font-bold text-ink mb-2">{displayName}</h2>
          {groups.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-4" aria-label="Chemical groups">
              {groups.map((group) => (
                <span key={group} className="rounded-full border border-rule bg-paper px-2 py-0.5 text-xs font-medium text-ink-soft">
                  {group}
                </span>
              ))}
            </div>
          )}

          {profile.summary ? (
            <div className="mb-5">
              <p className="text-[15px] leading-relaxed text-ink">{profile.summary}</p>
              {sources.length > 0 && (
                <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Sources</span>
                  <SourceLinks links={sources} />
                </div>
              )}
            </div>
          ) : null}

          {facts.length > 0 && (
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm border-t border-rule pt-4">
              {facts.map((fact) => (
                <div key={fact.label} className="contents">
                  <dt className="text-ink-soft">{fact.label}</dt>
                  <dd className="text-ink min-w-0">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {links.length > 0 && (
            <div className="mt-4 flex flex-wrap items-baseline gap-x-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Records</span>
              <SourceLinks links={links} />
            </div>
          )}
          {!profile.summary && (
            <p className="mt-4 text-xs text-ink-soft">
              {facts.length > 0
                ? 'No summary written yet. Identifiers are from PubChem.'
                : 'No summary written yet.'}
            </p>
          )}
        </div>

        <div className="lg:w-80 shrink-0">
          <div className="bg-white rounded-lg border border-rule p-3 flex items-center justify-center min-h-48">
            {canDraw ? (
              <ChemicalStructure smiles={profile.smiles as string} name={displayName} onError={handleDrawError} />
            ) : profile.formula && profile.structure !== 'mixture' && profile.structure !== 'polymer' && profile.structure !== 'group' ? (
              <span className="text-4xl text-ink py-10">
                <Formula formula={profile.formula} />
              </span>
            ) : (
              <span className="text-sm text-ink-soft text-center px-4 py-10">
                {profile.structure_note || 'No structure available.'}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-soft text-center mt-2">
            {canDraw
              ? 'Structure drawn from PubChem SMILES'
              : profile.structure_note && profile.formula
                ? profile.structure_note
                : profile.formula
                  ? 'Formula from PubChem'
                  : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
