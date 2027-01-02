'use client';

import { useCallback, useRef, useState } from 'react';
import { Building2, FlaskConical, Globe2, Users } from 'lucide-react';
import Navigation from '@/components/Navigation';
import PageHeader from '@/components/layout/PageHeader';
import NetworkViewer from '@/components/NetworkViewer';
import { companyApi, handleApiError, CompanySearchResponse, CompanySearchRequest, type ExploreView } from '@/services/api';
import ErrorMessage from '@/components/ErrorMessage';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import SingletonFilterModal from '@/components/SingletonFilterModal';
import { extractCountFromString } from '@/utils/extractCount';
import { useConnectionThreshold } from '@/hooks/useConnectionThreshold';
import { useInitialExamples } from '@/hooks/useInitialExamples';
import FunderProfile, { TrackRecordNotReviewed, hasTrackRecordSection } from '@/components/FunderProfile';
import IndustryTies from '@/components/IndustryTies';
import StudyList from '@/components/StudyList';
import SearchBox from '@/components/search/SearchBox';
import { FilterChips, ViewSwitch, type ViewOption } from '@/components/search/SearchControls';
import ExploreSummary, { VIEW_NOUNS, linkForView } from '@/components/search/ExploreSummary';
import { exploreItemsToConnections, filtersFromUrl, filtersToUrl, useExplore, type ExploreFilters } from '@/hooks/useExplore';
import { displayName } from '@/utils/parseConnections';

const VIEWS: ViewOption[] = [
  { key: 'chemicals', label: 'Chemicals', icon: FlaskConical },
  { key: 'institutions', label: 'Institutions', icon: Building2 },
  { key: 'researchers', label: 'Researchers', icon: Users },
  { key: 'countries', label: 'Countries', icon: Globe2 },
];
const VIEW_KEYS = VIEWS.map((view) => view.key);
const DEFAULT_VIEW: ExploreView = 'chemicals';

/** The older search that draws the detailed graph for a view. */
const graphRequestFor = (view: ExploreView, chemicalGroup: string): Pick<CompanySearchRequest, 'category' | 'chemical_group' | 'sep_country'> => {
  switch (view) {
    case 'chemicals':
      return { category: 'Chemicals', chemical_group: chemicalGroup };
    case 'researchers':
      return { category: 'Researchers' };
    case 'countries':
      return { category: 'Affiliations', sep_country: true };
    default:
      return { category: 'Affiliations' };
  }
};

const defaultFilters = (): ExploreFilters => ({ view: DEFAULT_VIEW, industry: 'all', group: 'All', funderType: 'all' });

export default function CompaniesPage() {
  const [searchResults, setSearchResults] = useState<CompanySearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGraphLoading, setIsGraphLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const examples = useInitialExamples(async () => {
    const data = await companyApi.getCompanyData();
    return data.example_companies || [];
  });
  const activeSearchRef = useRef(0);
  const graphKeyRef = useRef('');
  const {
    filterPromptVisible,
    filterInfo,
    askConnectionThreshold,
    handleFilterChoose,
    handleFilterCancel,
    setGraphVisible,
    waitForGraphVisible,
  } = useConnectionThreshold();

  const [company, setCompany] = useState('');
  const [searched, setSearched] = useState('');
  const [filters, setFilters] = useState<ExploreFilters>(defaultFilters);
  const explore = useExplore('funder', searched ? { name: searched } : null, filters);

  // ?q= is the search; ?company= is kept for older links from the funding table.
  const writeUrl = useUrlSearch((params) => {
    const name = params.get('q') || params.get('company') || '';
    // Older links: ?category=Researchers, ?by_country=1
    const legacy = params.get('category');
    if (!params.get('view') && legacy) {
      const mapped = { Chemicals: 'chemicals', Researchers: 'researchers', Universities: 'institutions', Affiliations: 'institutions' }[legacy];
      if (mapped) params.set('view', params.get('by_country') === '1' ? 'countries' : mapped);
    }
    const nextFilters = filtersFromUrl(params, VIEW_KEYS, DEFAULT_VIEW);
    setCompany(name);
    setFilters(nextFilters);
    if (name) {
      runSearch(name, nextFilters, false);
    } else {
      setSearched('');
      setSearchResults(null);
    }
  });

  const loadGraph = useCallback(async (name: string, view: ExploreView, chemicalGroup: string, searchId: number, loaded?: { key: string; result: CompanySearchResponse }) => {
    const payload: CompanySearchRequest = { company: name, ...graphRequestFor(view, chemicalGroup) };
    const key = JSON.stringify(payload);
    if (graphKeyRef.current === key) return;
    graphKeyRef.current = key;
    setIsGraphLoading(true);
    setSearchResults((previous) => (previous ? { ...previous, iframe_url: undefined, graph_html: undefined } : previous));
    try {
      // The search's first request already gave these when it asked for the same view.
      const connectionsResult = loaded && loaded.key === key ? loaded.result : await companyApi.searchCompanyConnections(payload);
      if (activeSearchRef.current !== searchId || graphKeyRef.current !== key || !connectionsResult.success) return;
      setSearchResults((previous) => ({ ...(previous || connectionsResult), connections: connectionsResult.connections }));
      const connectionMap = (connectionsResult.connections || {}) as Record<string, unknown>;
      const candidateKey = payload.sep_country ? 'Countries' : payload.category || 'Affiliations';
      const candidates = Array.isArray(connectionMap[candidateKey]) ? (connectionMap[candidateKey] as string[]) : [];
      const eligibleCount = candidates.filter((item) => {
        const count = extractCountFromString(item);
        return count !== null && count <= 3;
      }).length;
      // Draw the detailed graph only when its tab is opened.
      await waitForGraphVisible();
      if (activeSearchRef.current !== searchId || graphKeyRef.current !== key) return;
      let connectionThreshold: 0 | 1 | 2 | 3 = 0;
      if (candidates.length > 100 && eligibleCount > 0) {
        connectionThreshold = await askConnectionThreshold(candidates.length, eligibleCount);
      }
      const graphResult = await companyApi.searchCompanyGraph(payload, { connectionThreshold: connectionThreshold || undefined });
      if (activeSearchRef.current !== searchId || graphKeyRef.current !== key) return;
      setSearchResults((previous) => ({ ...(previous || graphResult), iframe_url: graphResult.iframe_url, graph_html: graphResult.graph_html }));
    } catch {
      // The charts above do not depend on the detailed graph; it shows "Graph not available".
    } finally {
      if (activeSearchRef.current === searchId && graphKeyRef.current === key) setIsGraphLoading(false);
    }
    // askConnectionThreshold is stable enough: it only sets state and returns a promise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runSearch = async (rawName: string, nextFilters: ExploreFilters, updateUrl = true) => {
    const name = rawName.trim();
    if (!name) return;
    setCompany(name);
    if (updateUrl) writeUrl({ q: name, ...filtersToUrl(nextFilters, DEFAULT_VIEW) });

    const searchId = Date.now();
    activeSearchRef.current = searchId;
    graphKeyRef.current = '';
    setIsLoading(true);
    setIsGraphLoading(false);
    setError('');
    setSearchResults(null);
    setSearched(name);

    const payload: CompanySearchRequest = { company: name, ...graphRequestFor(nextFilters.view, nextFilters.group) };
    try {
      const result = await companyApi.searchCompanyConnections(payload);
      if (activeSearchRef.current !== searchId) return;
      setSearchResults(result);
      if (!result.success) {
        setError(result.message || 'Funder not found');
        return;
      }
      setIsLoading(false);
      graphKeyRef.current = '';
      const resolved = result.company || name;
      const loadedKey = JSON.stringify({ company: resolved, ...graphRequestFor(nextFilters.view, nextFilters.group) });
      loadGraph(resolved, nextFilters.view, nextFilters.group, searchId, { key: loadedKey, result });
    } catch (err) {
      if (activeSearchRef.current !== searchId) return;
      setError(handleApiError(err).message || 'Failed to search funder');
    } finally {
      if (activeSearchRef.current === searchId) setIsLoading(false);
    }
  };

  /** Filters and views apply at once to the search on screen. */
  const changeFilters = (patch: Partial<ExploreFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (searchResults?.success && searched) {
      writeUrl({ q: searched, ...filtersToUrl(next, DEFAULT_VIEW) });
      loadGraph(searchResults.company || searched, next.view, next.group, activeSearchRef.current);
    }
  };

  const funderName = searchResults?.company || searched;
  const view = filters.view;
  const chartItems = exploreItemsToConnections(explore.data?.success ? explore.data.items : []);
  const noun = VIEW_NOUNS[view];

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
        <PageHeader kicker="Funding sources" title="What a funder pays to study" lede="Search a funder to see the chemicals, institutions, researchers and countries in the studies it funded." />

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 sm:p-6 mb-8 space-y-5">
          <SearchBox
            kind="funder"
            label="Funding source"
            value={company}
            onValueChange={setCompany}
            onSearch={(name) => runSearch(name, filters)}
            placeholder="Search a funder, e.g. Dow Chemical Company or US EPA"
            isLoading={isLoading}
          />
          <ViewSwitch options={VIEWS} value={view} onChange={(next) => changeFilters({ view: next })} />
          <FilterChips
            industry={filters.industry}
            onIndustryChange={(industry) => changeFilters({ industry })}
            yearRange={explore.data?.years}
            yearFrom={filters.yearFrom}
            yearTo={filters.yearTo}
            onYearsChange={(yearFrom, yearTo) => changeFilters({ yearFrom, yearTo })}
            chemicalGroup={view === 'chemicals' ? filters.group : undefined}
            onChemicalGroupChange={(group) => changeFilters({ group })}
          />

          {error && (
            <ErrorMessage message={error} onRetry={searched ? () => runSearch(searched, filters) : undefined} />
          )}

          {searchResults && !searchResults.success && searchResults.suggestions && searchResults.suggestions.length > 0 && (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h3 className="font-medium text-yellow-800 mb-2">Did you mean:</h3>
              <div className="flex flex-wrap gap-2">
                {searchResults.suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => runSearch(suggestion, filters)}
                    className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm hover:bg-yellow-200 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {/* 1. Short description */}
        {searchResults?.success && searchResults.profile && (
          <FunderProfile profile={searchResults.profile} part="summary" />
        )}
        {searchResults?.success && searchResults.company && (
          <IndustryTies kind="funder" name={searchResults.company} />
        )}
        {/* 2. Charts and graphs */}
        {searchResults && searchResults.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <NetworkViewer
              onDetailedVisibleChange={setGraphVisible}
              iframeUrl={searchResults.iframe_url}
              graphHtml={searchResults.graph_html}
              connections={searchResults.connections}
              isGraphLoading={isGraphLoading}
              title={searchResults.profile ? undefined : displayName(funderName)}
              kicker={searchResults.profile ? 'Chemicals, institutions and researchers' : undefined}
              summary={<ExploreSummary data={explore.data} isLoading={explore.isLoading} />}
              totalItems={explore.data?.success ? explore.data.total_items : undefined}
              chartItems={chartItems}
              centerLabel={funderName}
              itemNoun={noun}
              linkFor={linkForView(view)}
              highlightTies={filters.industry === 'highlight'}
              rankedTitle={`${noun.charAt(0).toUpperCase()}${noun.slice(1)} in studies funded by ${displayName(funderName)}`}
              rankedNote={`Each bar counts the studies that acknowledge ${displayName(funderName)} and name it.${filters.industry === 'highlight' ? ' Warm colors are studies with an industry funder or an industry-affiliated author.' : ''} The detailed graph shows all years and ignores the filters.`}
            />
          </div>
        )}
        {/* 3. More about the funder: track record, industry-affiliated authors, classification */}
        {searchResults?.success && searchResults.profile && (
          <FunderProfile profile={searchResults.profile} part="record" />
        )}
        {searchResults?.success && !searchResults.profile && searchResults.company &&
          hasTrackRecordSection(searchResults.classification?.category) && (
            <TrackRecordNotReviewed funder={searchResults.company} />
          )}
                {searchResults?.success && searchResults.company && (
          <StudyList kind="funder" name={searchResults.company} yearFrom={filters.yearFrom} yearTo={filters.yearTo} industryOnly={filters.industry === 'only'} />
        )}
        {searchResults?.success && searchResults.classification && (
          <section className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-900">
              Classification: {searchResults.classification.category}
            </h2>
            <details open className="mt-4">
            <summary className="cursor-pointer text-base font-semibold text-gray-900">Reported chemical relationships</summary>
            {searchResults.classification.chemical_relationships.length > 0 ? (
              <>
                <p className="text-sm text-gray-600 mt-1">
                  Downstream uses may describe customers rather than this funding source.
                </p>
                <div className="overflow-x-auto mt-3">
                  <table className="w-full text-left text-sm text-gray-700">
                    <thead className="border-b border-gray-200 text-gray-900">
                      <tr><th className="py-2 pr-4">Relationship</th><th className="py-2 pr-4">Source</th><th className="py-2">Relation rows</th></tr>
                    </thead>
                    <tbody>
                      {searchResults.classification.chemical_relationships.map((relationship, index) => (
                        <tr key={`${relationship.company_id}-${relationship.relation_type}-${relationship.data_source}-${index}`} className="border-b border-gray-100">
                          <td className="py-2 pr-4">{relationship.label}</td>
                          <td className="py-2 pr-4">{relationship.data_source}</td>
                          <td className="py-2">{relationship.record_count.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-600 mt-2">No reported chemical relationships available.</p>
            )}
            </details>
            {searchResults.relationship_key && searchResults.relationship_key.length > 0 && (
              <details className="mt-4 border-t border-gray-200 pt-3">
                <summary className="cursor-pointer text-sm font-semibold text-blue-900">Relationship key</summary>
                <dl className="mt-3 space-y-3 text-sm text-gray-700">
                  {searchResults.relationship_key.map((role) => (
                    <div key={role.relation_type}>
                      <dt className="font-semibold text-gray-900">{role.label}</dt>
                      <dd className="mt-1">{role.description}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
          </section>
        )}

        {/* Examples Section */}
        {examples.length > 0 && !searchResults?.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Try these funders:</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {examples.map((example, index) => (
                <button
                  key={index}
                  onClick={() => runSearch(example, filters)}
                  className="p-3 text-left bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
                >
                  <div className="font-medium text-gray-900">{example}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        <details className="bg-white border border-gray-200 rounded-lg p-6">
          <summary className="cursor-pointer font-medium text-ink">How funding source search works</summary>
          <ul className="text-gray-700 space-y-2 mt-3 list-disc pl-5">
            <li>Type a name and pick it from the list; each match shows its funder type and how many studies acknowledge it.</li>
            <li><strong>Show from its studies</strong> picks what the chart lists: the chemicals studied, the institutions and researchers who wrote the studies, or their countries.</li>
            <li><strong>Industry ties</strong> can highlight, or keep only, studies with an industry funder or an industry-affiliated author.</li>
            <li>Years and chemical group narrow the studies. Every change applies at once and is kept in the page address, so a view can be shared.</li>
            <li>Click a name in the chart to search for it.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
