'use client';

import { useState, useRef } from 'react';
import Navigation from '@/components/Navigation';
import SearchForm from '@/components/SearchForm';
import NetworkViewer from '@/components/NetworkViewer';
import IndustryTies from '@/components/IndustryTies';
import ChemicalProfilePanel from '@/components/ChemicalProfilePanel';
import { chemicalApi, handleApiError, ChemicalSearchResponse } from '@/services/api';
import SingletonFilterModal from '@/components/SingletonFilterModal';
import { extractCountFromString } from '@/utils/extractCount';
import { useConnectionThreshold } from '@/hooks/useConnectionThreshold';
import { useInitialExamples } from '@/hooks/useInitialExamples';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import { parseConnectionItems } from '@/utils/parseConnections';
import { linkForConnection, nounForConnection } from '@/utils/searchLinks';

export default function ChemicalsPage() {
  const [searchResults, setSearchResults] = useState<ChemicalSearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGraphLoading, setIsGraphLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const examples = useInitialExamples(async () => {
    const data = await chemicalApi.getChemicalData();
    return data.example_chemicals ? data.example_chemicals.map((chem) => chem.name) : [];
  });
  const [chemicalName, setChemicalName] = useState('');
  const [inchikey, setInchikey] = useState('');
  const [lastSearch, setLastSearch] = useState<{ chemical: string; inchikey: string } | null>(null);
  const activeSearchRef = useRef(0);
  const {
    filterPromptVisible,
    filterInfo,
    askConnectionThreshold,
    handleFilterChoose,
    handleFilterCancel,
    setGraphVisible,
  } = useConnectionThreshold();

  const chemicalClass = searchResults?.chemical_class;

  const writeUrl = useUrlSearch((params) => {
    const q = params.get('q') || '';
    const key = params.get('inchikey') || '';
    setChemicalName(q);
    setInchikey(key);
    if (q) {
      runSearch(q, key, false);
    }
  });

  const handleSearch = (chemical: string) => runSearch(chemical, inchikey);

  const runSearch = async (chemical: string, inchikeyValue: string, updateUrl = true) => {
    setChemicalName(chemical);
    setLastSearch({ chemical, inchikey: inchikeyValue });
    if (updateUrl) {
      writeUrl({ q: chemical, inchikey: inchikeyValue || undefined });
    }
    const searchId = Date.now();
    activeSearchRef.current = searchId;

    setIsLoading(true);
    setIsGraphLoading(false);
    setError('');
    setSearchResults(null);

    const payload = {
      chemical,
      inchikey: inchikeyValue || undefined,
    };

    try {
      const connectionsResult = await chemicalApi.searchChemicalConnections(payload);
      if (activeSearchRef.current !== searchId) return;

      setSearchResults(connectionsResult);

      if (!connectionsResult.success) {
        setError(connectionsResult.message || 'Chemical not found');
        return;
      }

      setIsLoading(false);
      setIsGraphLoading(true);

      const fundingSources = Array.isArray(connectionsResult.connections?.['Funding Sources'])
        ? connectionsResult.connections?.['Funding Sources'] as string[]
        : [];
      const eligibleCount = fundingSources.filter((item) => {
        const count = extractCountFromString(item);
        return count !== null && count <= 3;
      }).length;

      let connectionThreshold: 0 | 1 | 2 | 3 = 0;
      if (fundingSources.length > 100 && eligibleCount > 0) {
        connectionThreshold = await askConnectionThreshold(fundingSources.length, eligibleCount);
      }

      const graphResult = await chemicalApi.searchChemicalGraph(payload, {
        connectionThreshold: connectionThreshold || undefined,
      });
      if (activeSearchRef.current !== searchId) return;

      setSearchResults((previous) => ({ ...(previous || connectionsResult), ...graphResult }));
    } catch (err) {
      if (activeSearchRef.current !== searchId) return;
      const errorResult = handleApiError(err);
      setError(errorResult.message || 'Failed to search chemical');
    } finally {
      if (activeSearchRef.current === searchId) {
        setIsLoading(false);
        setIsGraphLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <SingletonFilterModal
        visible={filterPromptVisible}
        connectionCount={filterInfo.count}
        eligibleCount={filterInfo.eligibleCount}
        onChoose={handleFilterChoose}
        onCancel={handleFilterCancel}
      />
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-ink mb-3">Chemical Network Search</h1>
          <p className="text-lg text-gray-600">
            Explore chemical networks and connections in research data
          </p>
        </div>

        {/* Search Section */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <SearchForm
            onSearch={handleSearch}
            placeholder="Enter chemical name (e.g., Benzene, PFOA, Trichloroethene)..."
            examples={searchResults?.success ? [] : examples}
            suggestions={searchResults && !searchResults.success ? searchResults.suggestions : []}
            isLoading={isLoading}
            error={error}
            onRetry={lastSearch ? () => runSearch(lastSearch.chemical, lastSearch.inchikey) : undefined}
            value={chemicalName}
            onValueChange={setChemicalName}
          />
          <details className="w-full max-w-2xl mx-auto mt-4" open={Boolean(inchikey) || undefined}>
            <summary className="cursor-pointer text-sm font-medium text-gray-600 hover:text-gray-900">
              Advanced: search by InChIKey
            </summary>
            <div className="mt-2">
              <label htmlFor="inchikey" className="block text-sm text-gray-600 mb-1">
                InChIKey (optional, for a more precise match)
              </label>
              <input
                id="inchikey"
                type="text"
                value={inchikey}
                onChange={(e) => setInchikey(e.target.value)}
                placeholder="e.g. IISBACLAFKSPIT-UHFFFAOYSA-N"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-blue-600 font-mono text-sm"
              />
            </div>
          </details>
        </div>

        {/* Results Section */}
        {searchResults && searchResults.success && (
          <>
            {chemicalClass ? (
              <div className="bg-white border border-rule rounded-lg p-6 mb-6">
                <div className="flex flex-col lg:flex-row gap-8">
                  <div className="flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft mb-1">Class of chemicals</p>
                    <h2 className="font-display text-2xl font-bold text-ink mb-2">{searchResults.chemical}</h2>
                    {searchResults.chemical_groups && searchResults.chemical_groups.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-4" aria-label="Chemical groups">
                        {searchResults.chemical_groups.map((group) => (
                          <span key={group} className="rounded-full border border-rule bg-paper px-2 py-0.5 text-xs font-medium text-ink-soft">
                            {group}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-[15px] leading-relaxed text-ink">{searchResults.description}</p>
                  </div>
                  <div className="lg:w-80">
                    <p className="text-sm font-semibold text-ink mb-2">Common examples</p>
                    <ul className="bg-paper rounded-lg border border-rule px-4 py-2 text-sm text-ink">
                      {chemicalClass.examples.map((example) => (
                        <li key={example} className="py-1.5 border-b border-rule/60 last:border-b-0">{example}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-ink-soft mt-2">
                      This search covers every study that names the class or one of its{' '}
                      {chemicalClass.member_count.toLocaleString()} members found in the data.
                      They are listed under &ldquo;Chemicals in this class&rdquo; below.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <ChemicalProfilePanel
                profile={searchResults.profile || { name: searchResults.chemical || '', inchikey: searchResults.inchikey }}
                displayName={searchResults.chemical || searchResults.profile?.name || ''}
                groups={searchResults.chemical_groups || []}
              />
            )}

            {(searchResults.chemical || searchResults.inchikey) && (
              <IndustryTies
                kind="chemical"
                name={searchResults.chemical || ''}
                inchikey={searchResults.inchikey && searchResults.inchikey !== 'Error' ? searchResults.inchikey : undefined}
              />
            )}

            {/* Network Visualization */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <NetworkViewer
                onDetailedVisibleChange={setGraphVisible}
                iframeUrl={searchResults.iframe_url}
                graphHtml={searchResults.graph_html}
                connections={searchResults.connections}
                isGraphLoading={isGraphLoading}
                title={`Chemical Network: ${searchResults.chemical}`}
                chartItems={parseConnectionItems(searchResults.connections?.['Funding Sources'])}
                centerLabel={searchResults.chemical || ''}
                itemNoun={nounForConnection('Funding Sources')}
                linkFor={linkForConnection('Funding Sources')}
              />
            </div>
          </>
        )}

        {/* Info Section */}
        <details className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-8">
          <summary className="cursor-pointer font-medium text-blue-800">How it works</summary>
          <ul className="text-blue-700 text-sm space-y-1 mt-2">
            <li>• Enter a chemical name to explore its network connections</li>
            <li>• Add an InChIKey under Advanced for more precise identification</li>
            <li>• View interactive network visualizations showing chemical relationships</li>
            <li>• Click on nodes to find exact studies</li>
            <li>• Click suggestions if your search term is not found</li>
            <li>• Copy the page address to share a search</li>
          </ul>
        </details>

        
      </div>
    </div>
  );
}
