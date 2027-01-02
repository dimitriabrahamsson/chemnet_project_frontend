'use client';

import { useState, useRef } from 'react';
import { Building2, Landmark, Users } from 'lucide-react';
import Navigation from '@/components/Navigation';
import PageHeader from '@/components/layout/PageHeader';
import ErrorMessage from '@/components/ErrorMessage';
import NetworkViewer from '@/components/NetworkViewer';
import IndustryTies from '@/components/IndustryTies';
import StudyList from '@/components/StudyList';
import ChemicalProfilePanel from '@/components/ChemicalProfilePanel';
import { chemicalApi, handleApiError, ChemicalSearchResponse, type ExploreView } from '@/services/api';
import SingletonFilterModal from '@/components/SingletonFilterModal';
import { extractCountFromString } from '@/utils/extractCount';
import { useConnectionThreshold } from '@/hooks/useConnectionThreshold';
import { useInitialExamples } from '@/hooks/useInitialExamples';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import { displayName } from '@/utils/parseConnections';
import SearchBox from '@/components/search/SearchBox';
import { FilterChips, ViewSwitch, type ViewOption } from '@/components/search/SearchControls';
import ExploreSummary, { VIEW_NOUNS, linkForView } from '@/components/search/ExploreSummary';
import { exploreItemsToConnections, filtersFromUrl, filtersToUrl, useExplore, type ExploreFilters } from '@/hooks/useExplore';
import { PRIMARY_BUTTON } from '@/constants/buttons';

const VIEWS: ViewOption[] = [
  { key: 'funders', label: 'Funding sources', icon: Landmark },
  { key: 'institutions', label: 'Institutions', icon: Building2 },
  { key: 'researchers', label: 'Researchers', icon: Users },
];
const VIEW_KEYS = VIEWS.map((view) => view.key);
const DEFAULT_VIEW: ExploreView = 'funders';
const defaultFilters = (): ExploreFilters => ({ view: DEFAULT_VIEW, industry: 'all', group: 'All', funderType: 'all' });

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
  const [showInchikey, setShowInchikey] = useState(false);
  const [filters, setFilters] = useState<ExploreFilters>(defaultFilters);
  const explore = useExplore(
    'chemical',
    lastSearch ? { name: lastSearch.chemical, inchikey: lastSearch.inchikey || undefined } : null,
    filters,
  );
  const activeSearchRef = useRef(0);
  const {
    filterPromptVisible,
    filterInfo,
    askConnectionThreshold,
    handleFilterChoose,
    handleFilterCancel,
    setGraphVisible,
    waitForGraphVisible,
  } = useConnectionThreshold();

  const chemicalClass = searchResults?.chemical_class;

  const writeUrl = useUrlSearch((params) => {
    const q = params.get('q') || '';
    const key = params.get('inchikey') || '';
    const nextFilters = filtersFromUrl(params, VIEW_KEYS, DEFAULT_VIEW);
    setChemicalName(q);
    setInchikey(key);
    setShowInchikey(Boolean(key));
    setFilters(nextFilters);
    if (q) {
      runSearch(q, key, nextFilters, false);
    } else {
      setLastSearch(null);
      setSearchResults(null);
    }
  });

  const runSearch = async (rawChemical: string, inchikeyValue: string, nextFilters: ExploreFilters = filters, updateUrl = true) => {
    const chemical = rawChemical.trim();
    if (!chemical) return;
    setChemicalName(chemical);
    setLastSearch({ chemical, inchikey: inchikeyValue });
    if (updateUrl) {
      writeUrl({ q: chemical, inchikey: inchikeyValue || undefined, ...filtersToUrl(nextFilters, DEFAULT_VIEW) });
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

      // Draw the detailed graph only when its tab is opened.
      await waitForGraphVisible();
      if (activeSearchRef.current !== searchId) return;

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

  const changeFilters = (patch: Partial<ExploreFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (lastSearch) {
      writeUrl({ q: lastSearch.chemical, inchikey: lastSearch.inchikey || undefined, ...filtersToUrl(next, DEFAULT_VIEW) });
    }
  };

  const view = filters.view;
  const noun = VIEW_NOUNS[view];
  const shownName = searchResults?.chemical || lastSearch?.chemical || '';
  // The detailed graph exists only for funding sources.
  const graphForView = view === 'funders';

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
        <PageHeader kicker="Chemicals" title="Who funds the studies of a chemical" lede="Search a chemical or a class of chemicals to see who funded its studies, which have industry funding or industry-affiliated authors, and where the work was done." />

        {/* Search Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 sm:p-6 mb-8 space-y-5">
          <SearchBox
            kind="chemical"
            label="Chemical or class of chemicals"
            value={chemicalName}
            onValueChange={setChemicalName}
            onSearch={(name, suggestion) => runSearch(name, suggestion ? '' : inchikey)}
            placeholder="Search a chemical or a class, e.g. PFOA, benzene or PAHs"
            isLoading={isLoading}
          />
          <ViewSwitch options={VIEWS} value={filters.view} onChange={(view) => changeFilters({ view })} />
          <FilterChips
            industry={filters.industry}
            onIndustryChange={(industry) => changeFilters({ industry })}
            yearRange={explore.data?.years}
            yearFrom={filters.yearFrom}
            yearTo={filters.yearTo}
            onYearsChange={(yearFrom, yearTo) => changeFilters({ yearFrom, yearTo })}
          >
            <button
              type="button"
              aria-expanded={showInchikey}
              onClick={() => setShowInchikey((value) => !value)}
              className="ml-auto text-sm font-medium text-accent hover:underline"
            >
              Exact match by InChIKey
            </button>
          </FilterChips>
          {showInchikey && (
            <form
              className="flex flex-col sm:flex-row gap-2 sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                if (chemicalName.trim()) runSearch(chemicalName, inchikey.trim());
              }}
            >
              <label className="flex-1 text-sm text-gray-700">
                InChIKey of the chemical named above, for an exact match
                <input
                  type="text"
                  value={inchikey}
                  onChange={(e) => setInchikey(e.target.value)}
                  placeholder="e.g. IISBACLAFKSPIT-UHFFFAOYSA-N"
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md outline-none focus:border-accent font-mono text-sm text-ink"
                />
              </label>
              <button type="submit" disabled={!chemicalName.trim()} className={`${PRIMARY_BUTTON} h-10 px-4 text-sm`}>
                Match
              </button>
            </form>
          )}

          {error && (
            <ErrorMessage message={error} onRetry={lastSearch ? () => runSearch(lastSearch.chemical, lastSearch.inchikey) : undefined} />
          )}
          {searchResults && !searchResults.success && searchResults.suggestions && searchResults.suggestions.length > 0 && (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h3 className="font-medium text-yellow-800 mb-2">Did you mean:</h3>
              <div className="flex flex-wrap gap-2">
                {searchResults.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => runSearch(suggestion, '')}
                    className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm hover:bg-yellow-200 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {!searchResults?.success && examples.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Try these chemicals:</h3>
            <div className="flex flex-wrap gap-2">
              {examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => runSearch(example, '')}
                  className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-full text-sm text-ink"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}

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
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
              <NetworkViewer
                onDetailedVisibleChange={setGraphVisible}
                iframeUrl={graphForView ? searchResults.iframe_url : undefined}
                graphHtml={graphForView ? searchResults.graph_html : undefined}
                connections={searchResults.connections}
                isGraphLoading={graphForView && isGraphLoading}
                kicker="Funders, institutions and researchers"
                summary={<ExploreSummary data={explore.data} isLoading={explore.isLoading} />}
                totalItems={explore.data?.success ? explore.data.total_items : undefined}
                chartItems={exploreItemsToConnections(explore.data?.success ? explore.data.items : [])}
                centerLabel={shownName}
                itemNoun={noun}
                linkFor={linkForView(view)}
                highlightTies={filters.industry === 'highlight'}
                rankedTitle={view === 'funders' ? `Who funds the studies of ${displayName(shownName)}` : `${noun.charAt(0).toUpperCase()}${noun.slice(1)} that study ${displayName(shownName)}`}
                rankedNote={`Each bar counts the studies of ${displayName(shownName)} that name it.${filters.industry === 'highlight' ? ' Warm colors are studies with an industry funder or an industry-affiliated author.' : ''}${graphForView ? ' The detailed graph shows all years and ignores the filters.' : ' The detailed graph is drawn for funding sources only.'}`}
              />
            </div>

                        {(searchResults.chemical || searchResults.inchikey) && (
              <StudyList
                kind="chemical"
                name={searchResults.chemical || ''}
                inchikey={searchResults.inchikey && searchResults.inchikey !== 'Error' ? searchResults.inchikey : undefined}
                yearFrom={filters.yearFrom} yearTo={filters.yearTo} industryOnly={filters.industry === 'only'}
              />
            )}
          </>
        )}

        {/* Info Section */}
        <details className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-8">
          <summary className="cursor-pointer font-medium text-blue-800">How it works</summary>
          <ul className="text-blue-700 text-sm space-y-1 mt-2">
            <li>• Type a chemical or a class of chemicals and pick it from the list; each match shows how many studies name it</li>
            <li>• <strong>Show from its studies</strong> lists who funds them, the institutions or the researchers</li>
            <li>• <strong>Industry ties</strong> can highlight, or keep only, studies with an industry funder or an industry-affiliated author</li>
            <li>• Use <strong>Exact match by InChIKey</strong> when a name could mean more than one chemical</li>
            <li>• Every change applies at once; copy the page address to share the view</li>
          </ul>
        </details>

        
      </div>
    </div>
  );
}
