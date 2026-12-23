'use client';

import { useState } from 'react';
import Navigation from '@/components/Navigation';
import NetworkViewer from '@/components/NetworkViewer';
import IndustryTies from '@/components/IndustryTies';
import { researcherApi, handleApiError, ResearcherSearchResponse } from '@/services/api';
import { Search, User, Users, UserCheck } from 'lucide-react';
import ErrorMessage from '@/components/ErrorMessage';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import { parseConnectionItems } from '@/utils/parseConnections';
import { linkForConnection, nounForConnection } from '@/utils/searchLinks';
import { useInitialExamples } from '@/hooks/useInitialExamples';
import ResearcherSummary from '@/components/ResearcherCard';

export default function ResearchersPage() {
  const [searchResults, setSearchResults] = useState<ResearcherSearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const examples = useInitialExamples(async () => {
    const data = await researcherApi.getResearcherData();
    return data.example_researchers || [];
  });
  
  // Form state
  const [researcher, setResearcher] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number | undefined>(undefined);
  const [combine, setCombine] = useState(false);
  const [category, setCategory] = useState<'Funding Sources' | 'Collaborators'>('Funding Sources');

  type ResearcherQuery = {
    researcher: string;
    category: 'Funding Sources' | 'Collaborators';
    selectedIndex?: number;
    combine?: boolean;
  };
  const [lastQuery, setLastQuery] = useState<ResearcherQuery | null>(null);

  const writeUrl = useUrlSearch((params) => {
    const name = params.get('q') || '';
    const pick = params.get('pick');
    const query: ResearcherQuery = {
      researcher: name,
      category: params.get('category') === 'Collaborators' ? 'Collaborators' : 'Funding Sources',
      selectedIndex: pick !== null && /^\d+$/.test(pick) ? Number(pick) : undefined,
      combine: params.get('combined') === '1',
    };
    setResearcher(query.researcher);
    setCategory(query.category);
    if (name) {
      runSearch(query, false);
    } else {
      setSearchResults(null);
    }
  });

  const runSearch = async (query: ResearcherQuery, updateUrl = true) => {
    const name = query.researcher.trim();
    if (!name) return;

    setResearcher(name);
    setCategory(query.category);
    setLastQuery(query);
    if (updateUrl) {
      writeUrl({
        q: name,
        category: query.category === 'Funding Sources' ? undefined : query.category,
        pick: query.selectedIndex !== undefined ? String(query.selectedIndex) : undefined,
        combined: query.combine,
      });
    }

    setIsLoading(true);
    setError('');
    setSelectedIndex(query.selectedIndex);
    setCombine(Boolean(query.combine));
    if (query.selectedIndex === undefined && !query.combine) {
      setSearchResults(null);
    }

    try {
      const result = await researcherApi.searchResearcher({
        researcher: name,
        selected_index: query.selectedIndex,
        combine: Boolean(query.combine),
        category: query.category,
      });

      setSearchResults(result);

      if (!result.success && !result.needs_selection) {
        setError(result.message || 'Researcher not found');
      }
    } catch (err) {
      const errorResult = handleApiError(err);
      setError(errorResult.message || 'Failed to search researcher');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch({ researcher, category });
  };

  const handleExampleClick = (exampleResearcher: string) => {
    runSearch({ researcher: exampleResearcher, category });
  };

  const handleResearcherSelection = (index: number) => {
    runSearch({ researcher, category, selectedIndex: index });
  };

  const handleCombineAll = () => {
    runSearch({ researcher, category, combine: true });
  };

  const resultKey = lastQuery?.category === 'Collaborators' ? 'Collaborators' : 'Funding Sources';

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-ink mb-3">Researcher Network Search</h1>
          <p className="text-lg text-gray-600">
            Explore researcher networks and collaborations
          </p>
        </div>

        {/* Search Form */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <form onSubmit={handleSearch} className="space-y-6">
            {/* Researcher Name Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Researcher Name
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="text"
                    value={researcher}
                    onChange={(e) => setResearcher(e.target.value)}
                    placeholder="Enter researcher name (e.g., Yang, Xin)..."
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-orange-600"
                    disabled={isLoading}
                  />
                  {isLoading && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <div className="animate-spin h-5 w-5 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isLoading || !researcher.trim()}
                  className="px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
                >
                  <Search size={20} />
                  Search
                </button>
              </div>
            </div>

            {/* Compare Target Selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Compare To
              </label>
              <div className="flex flex-wrap gap-3">
                {(['Funding Sources', 'Collaborators'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCategory(option)}
                    className={`px-4 py-2 rounded-full border text-sm font-medium transition-colors ${
                      category === option
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:border-orange-300 hover:text-orange-700'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Error Message */}
          {error && (
            <ErrorMessage
              className="mt-4"
              message={error}
              onRetry={lastQuery ? () => runSearch(lastQuery) : undefined}
            />
          )}

          {/* Suggestions */}
          {searchResults && !searchResults.success && searchResults.suggestions && searchResults.suggestions.length > 0 && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h3 className="font-medium text-yellow-800 mb-2">Did you mean:</h3>
              <div className="flex flex-wrap gap-2">
                {searchResults.suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleExampleClick(suggestion)}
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
                {searchResults.matches.length} researchers match &quot;{researcher}&quot;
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
                    selectedIndex === index 
                      ? 'border-orange-500 bg-orange-50' 
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                  onClick={() => handleResearcherSelection(index)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <ResearcherSummary match={match} />
                    {selectedIndex === index && (
                      <UserCheck className="text-orange-600 shrink-0" size={20} />
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleCombineAll}
              disabled={isLoading}
              className="w-full px-4 py-3 bg-orange-100 text-orange-800 border border-orange-200 rounded-lg hover:bg-orange-200 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
            >
              <Users size={20} />
              Combine All Researchers
            </button>
          </div>
        )}
        {searchResults?.success && searchResults.researcher && (
          <IndustryTies kind="researcher" name={searchResults.researcher} />
        )}
        {/* Results Section */}
        {searchResults && searchResults.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            {searchResults.profile && !combine && (
              <div className="mb-6 pb-4 border-b border-gray-200">
                <ResearcherSummary match={searchResults.profile} />
                {searchResults.matches && searchResults.matches.length > 1 && (
                  <button
                    type="button"
                    onClick={() => runSearch({ researcher, category })}
                    className="mt-2 text-sm text-blue-700 hover:underline"
                  >
                    {searchResults.matches.length - 1} other {searchResults.matches.length === 2 ? 'researcher shares' : 'researchers share'} this name
                  </button>
                )}
              </div>
            )}
            <NetworkViewer
              iframeUrl={searchResults.iframe_url}
              graphHtml={searchResults.graph_html}
              connections={searchResults.connections}
              title={`Researcher Network: ${searchResults.researcher}${combine ? ' (Combined)' : ''} · ${resultKey}`}
              chartItems={parseConnectionItems(searchResults.connections?.[resultKey])}
              centerLabel={searchResults.researcher || ''}
              itemNoun={nounForConnection(resultKey)}
              linkFor={linkForConnection(resultKey)}
            />
          </div>
        )}

        {/* Examples Section */}
        {examples.length > 0 && !searchResults?.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Try these example researchers:</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {examples.map((example, index) => (
                <button
                  key={index}
                  onClick={() => handleExampleClick(example)}
                  className="p-3 text-left bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
                >
                  <div className="font-medium text-gray-900">{example}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Info Section */}
        <details className="bg-orange-50 border border-orange-200 rounded-lg p-6">
          <summary className="cursor-pointer font-medium text-orange-800">How Researcher Search Works</summary>
          <ul className="text-orange-700 space-y-2 mt-3">
            <li>• <strong>One profile per person:</strong> a researcher&apos;s papers are gathered under one profile across spellings of their name and changes of address</li>
            <li>• <strong>Same name, different people:</strong> people who share a name are told apart by their ORCID iD (in papers&apos; CrossRef records, mostly from about 2016), shared co-authors and institutions. Without that evidence, papers by a common name may still be split or mixed; &quot;Combine all&quot; joins every matchquot;Combine All Researchers&quot;Combine all&quot; joins every matchquot; joins every match</li>
            <li>• <strong>Affiliations:</strong> before about 2011 the journal&apos;s records list one address block for all authors of a paper, so those papers do not show which author worked where and are not used as anyone&apos;s own affiliation</li>
            <li>• <strong>Collaboration Networks:</strong> Explore research partnerships and co-authorships</li>
            <li>• Click on nodes to find exact studies</li>
            <li>• Click on network nodes to discover research connections</li>
          </ul>
        </details>
      </div>
    </div>
  );
}