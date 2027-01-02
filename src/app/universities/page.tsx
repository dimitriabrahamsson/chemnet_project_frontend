'use client';

import { useCallback, useRef, useState } from 'react';
import { FlaskConical, Landmark, Users } from 'lucide-react';
import Navigation from '@/components/Navigation';
import PageHeader from '@/components/layout/PageHeader';
import NetworkViewer from '@/components/NetworkViewer';
import IndustryTies from '@/components/IndustryTies';
import StudyList from '@/components/StudyList';
import { universityApi, handleApiError, UniversitySearchRequest, UniversitySearchResponse, type ExploreView } from '@/services/api';
import ErrorMessage from '@/components/ErrorMessage';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import SingletonFilterModal from '@/components/SingletonFilterModal';
import { extractCountFromString } from '@/utils/extractCount';
import { useConnectionThreshold } from '@/hooks/useConnectionThreshold';
import { useInitialExamples } from '@/hooks/useInitialExamples';
import SearchBox from '@/components/search/SearchBox';
import { FilterChips, ViewSwitch, type ViewOption } from '@/components/search/SearchControls';
import ExploreSummary, { VIEW_NOUNS, linkForView } from '@/components/search/ExploreSummary';
import { exploreItemsToConnections, filtersFromUrl, filtersToUrl, useExplore, type ExploreFilters } from '@/hooks/useExplore';
import { displayName } from '@/utils/parseConnections';

const VIEWS: ViewOption[] = [
  { key: 'funders', label: 'Funding sources', icon: Landmark },
  { key: 'chemicals', label: 'Chemicals', icon: FlaskConical },
  { key: 'researchers', label: 'Researchers', icon: Users },
];
const VIEW_KEYS = VIEWS.map((view) => view.key);
const DEFAULT_VIEW: ExploreView = 'funders';
const defaultFilters = (): ExploreFilters => ({ view: DEFAULT_VIEW, industry: 'all', group: 'All', funderType: 'all' });

/** The older search that draws the detailed graph, for the views that have one. */
const graphRequestFor = (view: ExploreView, chemicalGroup: string): Pick<UniversitySearchRequest, 'category' | 'chemical_group'> | null => {
  if (view === 'funders') return { category: 'Funding Sources' };
  if (view === 'chemicals') return { category: 'Chemicals', chemical_group: chemicalGroup };
  return null;
};

export default function UniversitiesPage() {
  const [searchResults, setSearchResults] = useState<UniversitySearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGraphLoading, setIsGraphLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const examples = useInitialExamples(async () => {
    const data = await universityApi.getUniversityData();
    return data.example_universities || [];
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

  const [university, setUniversity] = useState('');
  const [searched, setSearched] = useState('');
  const [filters, setFilters] = useState<ExploreFilters>(defaultFilters);
  const explore = useExplore('university', searched ? { name: searched } : null, filters);

  const writeUrl = useUrlSearch((params) => {
    const name = params.get('q') || '';
    // Older links: ?category=Chemicals
    if (!params.get('view') && params.get('category') === 'Chemicals') params.set('view', 'chemicals');
    const nextFilters = filtersFromUrl(params, VIEW_KEYS, DEFAULT_VIEW);
    setUniversity(name);
    setFilters(nextFilters);
    if (name) {
      runSearch(name, nextFilters, false);
    } else {
      setSearched('');
      setSearchResults(null);
    }
  });

  const loadGraph = useCallback(async (name: string, view: ExploreView, chemicalGroup: string, searchId: number, loaded?: { key: string; result: UniversitySearchResponse }) => {
    const request = graphRequestFor(view, chemicalGroup);
    const payload: UniversitySearchRequest | null = request ? { university: name, ...request } : null;
    const key = JSON.stringify(payload);
    if (graphKeyRef.current === key) return;
    graphKeyRef.current = key;
    setSearchResults((previous) => (previous ? { ...previous, iframe_url: undefined, graph_html: undefined } : previous));
    if (!payload) {
      setIsGraphLoading(false);
      return;
    }
    setIsGraphLoading(true);
    try {
      // The search's first request already gave these when it asked for the same view.
      const connectionsResult = loaded && loaded.key === key ? loaded.result : await universityApi.searchUniversityConnections(payload);
      if (activeSearchRef.current !== searchId || graphKeyRef.current !== key || !connectionsResult.success) return;
      setSearchResults((previous) => ({ ...(previous || connectionsResult), connections: connectionsResult.connections }));
      const graphKey = payload.category === 'Chemicals' ? 'Chemicals' : 'Funding Sources';
      const connectionMap = (connectionsResult.connections || {}) as Record<string, unknown>;
      const candidates = Array.isArray(connectionMap[graphKey]) ? (connectionMap[graphKey] as string[]) : [];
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
      const graphResult = await universityApi.searchUniversityGraph(payload, { connectionThreshold: connectionThreshold || undefined });
      if (activeSearchRef.current !== searchId || graphKeyRef.current !== key) return;
      setSearchResults((previous) => ({ ...(previous || graphResult), iframe_url: graphResult.iframe_url, graph_html: graphResult.graph_html }));
    } catch {
      // The charts do not depend on the detailed graph; it shows "Graph not available".
    } finally {
      if (activeSearchRef.current === searchId && graphKeyRef.current === key) setIsGraphLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runSearch = async (rawName: string, nextFilters: ExploreFilters, updateUrl = true) => {
    const name = rawName.trim();
    if (!name) return;
    setUniversity(name);
    if (updateUrl) writeUrl({ q: name, ...filtersToUrl(nextFilters, DEFAULT_VIEW) });

    const searchId = Date.now();
    activeSearchRef.current = searchId;
    graphKeyRef.current = '';
    setIsLoading(true);
    setIsGraphLoading(false);
    setError('');
    setSearchResults(null);
    setSearched(name);

    // The first request checks the name and gives the details list; it always asks for funding sources.
    const payload: UniversitySearchRequest = { university: name, ...(graphRequestFor(nextFilters.view, nextFilters.group) || { category: 'Funding Sources' }) };
    try {
      const result = await universityApi.searchUniversityConnections(payload);
      if (activeSearchRef.current !== searchId) return;
      setSearchResults(result);
      if (!result.success) {
        setError(result.message || 'University not found');
        return;
      }
      setIsLoading(false);
      const resolved = result.university || name;
      const request = graphRequestFor(nextFilters.view, nextFilters.group);
      const loadedKey = request ? JSON.stringify({ university: resolved, ...request }) : '';
      loadGraph(resolved, nextFilters.view, nextFilters.group, searchId, { key: loadedKey, result });
    } catch (err) {
      if (activeSearchRef.current !== searchId) return;
      setError(handleApiError(err).message || 'Failed to search university');
    } finally {
      if (activeSearchRef.current === searchId) setIsLoading(false);
    }
  };

  const changeFilters = (patch: Partial<ExploreFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (searchResults?.success && searched) {
      writeUrl({ q: searched, ...filtersToUrl(next, DEFAULT_VIEW) });
      loadGraph(searchResults.university || searched, next.view, next.group, activeSearchRef.current);
    }
  };

  const shownName = searchResults?.university || searched;
  const view = filters.view;
  const noun = VIEW_NOUNS[view];
  const hasGraph = graphRequestFor(view, filters.group) !== null;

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
        <PageHeader kicker="Universities" title="Who funds an institution’s research" lede="Search a university or institute to see who funds its studies, how many have industry ties, and what its researchers study." />

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 sm:p-6 mb-8 space-y-5">
          <SearchBox
            kind="university"
            label="University"
            value={university}
            onValueChange={setUniversity}
            onSearch={(name) => runSearch(name, filters)}
            placeholder="Search a university, e.g. Harvard University"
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
            funderType={filters.funderType}
            onFunderTypeChange={(funderType) => changeFilters({ funderType })}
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
        {searchResults?.success && searchResults.university && (
          <IndustryTies kind="university" name={searchResults.university} />
        )}
        {searchResults && searchResults.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <NetworkViewer
              onDetailedVisibleChange={setGraphVisible}
              iframeUrl={hasGraph ? searchResults.iframe_url : undefined}
              graphHtml={hasGraph ? searchResults.graph_html : undefined}
              connections={searchResults.connections}
              isGraphLoading={isGraphLoading}
              title={displayName(shownName)}
              summary={<ExploreSummary data={explore.data} isLoading={explore.isLoading} />}
              totalItems={explore.data?.success ? explore.data.total_items : undefined}
              chartItems={exploreItemsToConnections(explore.data?.success ? explore.data.items : [])}
              centerLabel={shownName}
              itemNoun={noun}
              linkFor={linkForView(view)}
              highlightTies={filters.industry === 'highlight'}
              rankedTitle={view === 'funders' ? `Who funds studies from ${displayName(shownName)}` : `${noun.charAt(0).toUpperCase()}${noun.slice(1)} in studies from ${displayName(shownName)}`}
              rankedNote={`Each bar counts the studies with an author at ${displayName(shownName)} that name it.${filters.industry === 'highlight' ? ' Warm colors are studies with an industry funder or an industry-affiliated author.' : ''}${hasGraph ? ' The detailed graph shows all years and ignores the filters.' : ' The detailed graph is drawn for funding sources and chemicals only.'}`}
            />
          </div>
        )}

                {searchResults?.success && searchResults.university && (
          <StudyList kind="university" name={searchResults.university} yearFrom={filters.yearFrom} yearTo={filters.yearTo} industryOnly={filters.industry === 'only'} />
        )}

        {examples.length > 0 && !searchResults?.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Try these universities:</h3>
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
          <summary className="cursor-pointer font-medium text-ink">How university search works</summary>
          <ul className="text-gray-700 space-y-2 mt-3 list-disc pl-5">
            <li>Type a name and pick it from the list; each match shows how many studies have an author there.</li>
            <li><strong>Show from its studies</strong> lists who funds them, the chemicals studied, or the researchers.</li>
            <li><strong>Funder type</strong> keeps only studies with a funder of that type, for example only corporate-funded studies.</li>
            <li><strong>Industry ties</strong> can highlight, or keep only, studies with an industry funder or an industry-affiliated author.</li>
            <li>Every change applies at once and is kept in the page address, so a view can be shared.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
