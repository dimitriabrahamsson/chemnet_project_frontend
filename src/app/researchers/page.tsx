'use client';

import { useState } from 'react';
import { FlaskConical, Landmark, Users, UserCheck } from 'lucide-react';
import Navigation from '@/components/Navigation';
import PageHeader from '@/components/layout/PageHeader';
import NetworkViewer from '@/components/NetworkViewer';
import IndustryTies from '@/components/IndustryTies';
import StudyList from '@/components/StudyList';
import { researcherApi, handleApiError, ResearcherSearchResponse, type ExploreView } from '@/services/api';
import ErrorMessage from '@/components/ErrorMessage';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import { useInitialExamples } from '@/hooks/useInitialExamples';
import ResearcherSummary from '@/components/ResearcherCard';
import SearchBox from '@/components/search/SearchBox';
import { FilterChips, ViewSwitch, type ViewOption } from '@/components/search/SearchControls';
import ExploreSummary, { VIEW_NOUNS, linkForView } from '@/components/search/ExploreSummary';
import { exploreItemsToConnections, filtersFromUrl, filtersToUrl, useExplore, type ExploreFilters } from '@/hooks/useExplore';
import { displayName } from '@/utils/parseConnections';

const VIEWS: ViewOption[] = [
  { key: 'funders', label: 'Funding sources', icon: Landmark },
  { key: 'coauthors', label: 'Co-authors', icon: Users },
  { key: 'chemicals', label: 'Chemicals', icon: FlaskConical },
];
const VIEW_KEYS = VIEWS.map((view) => view.key);
const DEFAULT_VIEW: ExploreView = 'funders';
const defaultFilters = (): ExploreFilters => ({ view: DEFAULT_VIEW, industry: 'all', group: 'All', funderType: 'all' });

/** The older search's category, which draws the detailed graph; chemicals have none. */
const graphCategoryFor = (view: ExploreView): 'Funding Sources' | 'Collaborators' | null =>
  view === 'funders' ? 'Funding Sources' : view === 'coauthors' ? 'Collaborators' : null;

type ResearcherQuery = {
  researcher: string;
  /** A person picked from the search box. */
  person?: number;
  /** A person picked from the list of same-named researchers. */
  selectedIndex?: number;
  combine?: boolean;
};

export default function ResearchersPage() {
  const [searchResults, setSearchResults] = useState<ResearcherSearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const examples = useInitialExamples(async () => {
    const data = await researcherApi.getResearcherData();
    return data.example_researchers || [];
  });

  const [researcher, setResearcher] = useState('');
  const [lastQuery, setLastQuery] = useState<ResearcherQuery | null>(null);
  const [filters, setFilters] = useState<ExploreFilters>(defaultFilters);

  const combine = Boolean(lastQuery?.combine);
  const shownPerson = searchResults?.success && !combine ? searchResults.profile?.person : undefined;
  const exploreTarget = searchResults?.success && searchResults.researcher
    ? { name: searchResults.researcher, person: shownPerson }
    : null;
  const explore = useExplore('researcher', exploreTarget, filters);

  const queryToUrl = (query: ResearcherQuery, nextFilters: ExploreFilters) => ({
    q: query.researcher,
    person: query.person !== undefined ? String(query.person) : undefined,
    pick: query.selectedIndex !== undefined ? String(query.selectedIndex) : undefined,
    combined: query.combine,
    ...filtersToUrl(nextFilters, DEFAULT_VIEW),
  });

  const writeUrl = useUrlSearch((params) => {
    const name = params.get('q') || '';
    const number = (key: string) => {
      const value = params.get(key);
      return value !== null && /^\d+$/.test(value) ? Number(value) : undefined;
    };
    // Older links: ?category=Collaborators
    if (!params.get('view') && params.get('category') === 'Collaborators') params.set('view', 'coauthors');
    const nextFilters = filtersFromUrl(params, VIEW_KEYS, DEFAULT_VIEW);
    setResearcher(name);
    setFilters(nextFilters);
    if (name) {
      runSearch({ researcher: name, person: number('person'), selectedIndex: number('pick'), combine: params.get('combined') === '1' }, nextFilters, false);
    } else {
      setLastQuery(null);
      setSearchResults(null);
    }
  });

  const runSearch = async (query: ResearcherQuery, nextFilters: ExploreFilters = filters, updateUrl = true, keepResults = false) => {
    const name = query.researcher.trim();
    if (!name) return;
    const searchQuery = { ...query, researcher: name };
    setResearcher(name);
    setLastQuery(searchQuery);
    if (updateUrl) writeUrl(queryToUrl(searchQuery, nextFilters));

    setIsLoading(true);
    setError('');
    if (!keepResults && query.selectedIndex === undefined && !query.combine) {
      setSearchResults(null);
    }

    try {
      const result = await researcherApi.searchResearcher({
        researcher: name,
        person: query.person,
        selected_index: query.selectedIndex,
        combine: Boolean(query.combine),
        category: graphCategoryFor(nextFilters.view) || 'Funding Sources',
      });
      setSearchResults(result);
      if (!result.success && !result.needs_selection) {
        setError(result.message || 'Researcher not found');
      }
    } catch (err) {
      setError(handleApiError(err).message || 'Failed to search researcher');
    } finally {
      setIsLoading(false);
    }
  };

  /** The search on screen, with the person it shows, to run again for another view. */
  const currentQuery = (): ResearcherQuery => lastQuery || { researcher };

  const changeFilters = (patch: Partial<ExploreFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (!lastQuery) return;
    writeUrl(queryToUrl(lastQuery, next));
    // A new view needs the detailed graph drawn for it.
    if (patch.view && searchResults?.success && graphCategoryFor(patch.view) && graphCategoryFor(patch.view) !== graphCategoryFor(filters.view)) {
      runSearch(lastQuery, next, false, true);
    }
  };

  const view = filters.view;
  const noun = VIEW_NOUNS[view];
  const shownName = searchResults?.researcher || lastQuery?.researcher || '';
  const hasGraph = graphCategoryFor(view) !== null;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <div className="max-w-6xl mx-auto px-4 py-8">
        <PageHeader kicker="Researchers" title="Who funds a researcher’s work" lede="Search an author to see who funds their studies, who they write with, what they study and any industry ties." />

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 sm:p-6 mb-8 space-y-5">
          <SearchBox
            kind="researcher"
            label="Researcher"
            value={researcher}
            onValueChange={setResearcher}
            onSearch={(name, suggestion) => runSearch({ researcher: name, person: suggestion?.person })}
            placeholder="Search a researcher, e.g. Yang, Xin"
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
            <ErrorMessage message={error} onRetry={lastQuery ? () => runSearch(lastQuery) : undefined} />
          )}

          {searchResults && !searchResults.success && searchResults.suggestions && searchResults.suggestions.length > 0 && (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h3 className="font-medium text-yellow-800 mb-2">Did you mean:</h3>
              <div className="flex flex-wrap gap-2">
                {searchResults.suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => runSearch({ researcher: suggestion })}
                    className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm hover:bg-yellow-200 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Multiple Matches Selection */}
        {searchResults && searchResults.needs_selection && searchResults.matches && searchResults.matches.length > 1 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Users className="text-orange-600" size={24} />
              <h3 className="text-lg font-medium text-gray-900">
                {searchResults.matches.length} researchers match &quot;{lastQuery?.researcher}&quot;
              </h3>
            </div>

            <p className="text-gray-600 mb-4">
              These are different people with the same or similar name, told apart by ORCID iD,
              co-authors and institutions. Pick one, or combine them all.
            </p>

            <div className="space-y-3 mb-6">
              {searchResults.matches.map((match, index) => (
                <div
                  key={index}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    lastQuery?.selectedIndex === index 
                      ? 'border-orange-500 bg-orange-50' 
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                  onClick={() => runSearch({ ...currentQuery(), selectedIndex: index, person: undefined, combine: false })}
                >
                  <div className="flex items-start justify-between gap-3">
                    <ResearcherSummary match={match} />
                    {lastQuery?.selectedIndex === index && (
                      <UserCheck className="text-orange-600 shrink-0" size={20} />
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => runSearch({ ...currentQuery(), combine: true, person: undefined, selectedIndex: undefined })}
              disabled={isLoading}
              className="w-full px-4 py-3 bg-orange-100 text-orange-800 border border-orange-200 rounded-lg hover:bg-orange-200 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
            >
              <Users size={20} />
              Combine all researchers
            </button>
          </div>
        )}
        {searchResults?.success && searchResults.profile && !combine && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            <ResearcherSummary match={searchResults.profile} />
            {searchResults.matches && searchResults.matches.length > 1 && (
              <button
                type="button"
                onClick={() => runSearch({ researcher: shownName })}
                className="mt-2 text-sm text-blue-700 hover:underline"
              >
                {searchResults.matches.length - 1} other {searchResults.matches.length === 2 ? 'researcher shares' : 'researchers share'} this name
              </button>
            )}
          </div>
        )}
        {searchResults?.success && searchResults.researcher && (
          <IndustryTies kind="researcher" name={searchResults.researcher} person={shownPerson} />
        )}
        {searchResults && searchResults.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <NetworkViewer
              iframeUrl={hasGraph ? searchResults.iframe_url : undefined}
              graphHtml={hasGraph ? searchResults.graph_html : undefined}
              connections={searchResults.connections}
              isGraphLoading={hasGraph && isLoading}
              title={searchResults.profile && !combine ? undefined : `${displayName(shownName)}${combine ? ' (all researchers with this name)' : ''}`}
              kicker={searchResults.profile && !combine ? 'Funders, co-authors and chemicals' : undefined}
              summary={<ExploreSummary data={explore.data} isLoading={explore.isLoading} />}
              totalItems={explore.data?.success ? explore.data.total_items : undefined}
              chartItems={exploreItemsToConnections(explore.data?.success ? explore.data.items : [])}
              centerLabel={shownName}
              itemNoun={noun}
              linkFor={linkForView(view)}
              highlightTies={filters.industry === 'highlight'}
              rankedTitle={view === 'funders' ? `Who funds the studies of ${displayName(shownName)}` : `${noun.charAt(0).toUpperCase()}${noun.slice(1)} in studies by ${displayName(shownName)}`}
              rankedNote={`Each bar counts the studies by ${displayName(shownName)} that name it.${filters.industry === 'highlight' ? ' Warm colors are studies with an industry funder or an industry-affiliated author.' : ''}${hasGraph ? ' The detailed graph shows all years and ignores the filters.' : ' The detailed graph is drawn for funding sources and co-authors only.'}`}
            />
          </div>
        )}

        {searchResults?.success && searchResults.researcher && (
          <StudyList kind="researcher" name={searchResults.researcher} person={shownPerson} yearFrom={filters.yearFrom} yearTo={filters.yearTo} industryOnly={filters.industry === 'only'} />
        )}

        {examples.length > 0 && !searchResults?.success && !searchResults?.needs_selection && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Try these researchers:</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {examples.map((example, index) => (
                <button
                  key={index}
                  onClick={() => runSearch({ researcher: example })}
                  className="p-3 text-left bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
                >
                  <div className="font-medium text-gray-900">{example}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        <details className="bg-white border border-gray-200 rounded-lg p-6">
          <summary className="cursor-pointer font-medium text-ink">How researcher search works</summary>
          <ul className="text-gray-700 space-y-2 mt-3 list-disc pl-5">
            <li><strong>Pick the person as you type:</strong> people who share a name are listed separately, each with their institution and number of studies.</li>
            <li><strong>One profile per person:</strong> a researcher&apos;s papers are gathered under one profile across spellings of their name and changes of address.</li>
            <li><strong>Same name, different people:</strong> people who share a name are told apart by their ORCID iD (in papers&apos; CrossRef records, mostly from about 2016), shared co-authors and institutions. Without that evidence, papers by a common name may still be split or mixed; &quot;Combine all researchers&quot; joins every match.</li>
            <li><strong>Affiliations:</strong> before about 2011 the journal&apos;s records list one address block for all authors of a paper, so those papers do not show which author worked where and are not used as anyone&apos;s own affiliation.</li>
            <li><strong>Show from its studies</strong> lists who funds them, the co-authors, or the chemicals studied. Every change applies at once.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
