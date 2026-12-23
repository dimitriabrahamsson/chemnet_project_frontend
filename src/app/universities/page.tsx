'use client';

import { useState, useRef } from 'react';
import Navigation from '@/components/Navigation';
import NetworkViewer from '@/components/NetworkViewer';
import IndustryTies from '@/components/IndustryTies';
import ChemicalGroupSelect from '@/components/ChemicalGroupSelect';
import { resolveChemicalGroup } from '@/constants/chemicalGroups';
import { universityApi, handleApiError, UniversitySearchRequest, UniversitySearchResponse } from '@/services/api';
import { Search, GraduationCap } from 'lucide-react';
import ErrorMessage from '@/components/ErrorMessage';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import { parseConnectionItems } from '@/utils/parseConnections';
import { linkForConnection, nounForConnection } from '@/utils/searchLinks';
import SingletonFilterModal from '@/components/SingletonFilterModal';
import { extractCountFromString } from '@/utils/extractCount';
import { useConnectionThreshold } from '@/hooks/useConnectionThreshold';
import { useInitialExamples } from '@/hooks/useInitialExamples';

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
  const {
    filterPromptVisible,
    filterInfo,
    askConnectionThreshold,
    handleFilterChoose,
    handleFilterCancel,
    setGraphVisible,
  } = useConnectionThreshold();
  
  // Form state
  const [university, setUniversity] = useState('');
  const [category, setCategory] = useState('Funding Sources');
  const [chemicalGroup, setChemicalGroup] = useState('All');


  type UniversityQuery = { university: string; category: string; chemicalGroup: string };
  const [lastQuery, setLastQuery] = useState<UniversityQuery | null>(null);

  const writeUrl = useUrlSearch((params) => {
    const name = params.get('q') || '';
    const query: UniversityQuery = {
      university: name,
      category: params.get('category') === 'Chemicals' ? 'Chemicals' : 'Funding Sources',
      chemicalGroup: resolveChemicalGroup(params.get('group')),
    };
    setUniversity(query.university);
    setCategory(query.category);
    setChemicalGroup(query.chemicalGroup);
    if (name) {
      runSearch(query, false);
    }
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!university.trim()) return;
    runSearch({ university: university.trim(), category, chemicalGroup });
  };

  const runSearch = async (query: UniversityQuery, updateUrl = true) => {
    const { category, chemicalGroup } = query;
    const university = query.university.trim();
    setUniversity(university);
    setLastQuery(query);
    if (updateUrl) {
      writeUrl({
        q: university,
        category: category === 'Funding Sources' ? undefined : category,
        group: category === 'Chemicals' && chemicalGroup !== 'All' ? chemicalGroup : undefined,
      });
    }

    const searchId = Date.now();
    activeSearchRef.current = searchId;

    setIsLoading(true);
    setIsGraphLoading(false);
    setError('');
    setSearchResults(null);

    const payload: UniversitySearchRequest = {
      university,
      category: category as UniversitySearchRequest['category'],
      chemical_group: chemicalGroup as UniversitySearchRequest['chemical_group'],
    };

    try {
      const connectionsResult = await universityApi.searchUniversityConnections(payload);
      if (activeSearchRef.current !== searchId) return;

      setSearchResults(connectionsResult);

      if (!connectionsResult.success) {
        setError(connectionsResult.message || 'University not found');
        return;
      }

      setIsLoading(false);
      setIsGraphLoading(true);

      const graphKey = category === 'Chemicals' ? 'Chemicals' : 'Funding Sources';
      const candidates = Array.isArray(connectionsResult.connections?.[graphKey])
        ? connectionsResult.connections?.[graphKey] as string[]
        : [];
      const eligibleCount = candidates.filter((item) => {
        const count = extractCountFromString(item);
        return count !== null && count <= 3;
      }).length;

      let connectionThreshold: 0 | 1 | 2 | 3 = 0;
      if (candidates.length > 100 && eligibleCount > 0) {
        connectionThreshold = await askConnectionThreshold(candidates.length, eligibleCount);
      }

      const graphResult = await universityApi.searchUniversityGraph(payload, {
        connectionThreshold: connectionThreshold || undefined,
      });
      if (activeSearchRef.current !== searchId) return;

      setSearchResults((previous) => ({ ...(previous || connectionsResult), ...graphResult }));
    } catch (err) {
      if (activeSearchRef.current !== searchId) return;
      const errorResult = handleApiError(err);
      setError(errorResult.message || 'Failed to search university');
    } finally {
      if (activeSearchRef.current === searchId) {
        setIsLoading(false);
        setIsGraphLoading(false);
      }
    }
  };

  const handleExampleClick = (exampleUniversity: string) => {
    runSearch({ university: exampleUniversity, category, chemicalGroup });
  };

  const resultKey = lastQuery?.category === 'Chemicals' ? 'Chemicals' : 'Funding Sources';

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
          <h1 className="text-4xl sm:text-5xl font-bold text-ink mb-3">University Network Search</h1>
          <p className="text-lg text-gray-600">
            Find university research connections and funding sources
          </p>
        </div>

        {/* Search Form */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <form onSubmit={handleSearch} className="space-y-6">
            {/* University Name Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                University Name
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <GraduationCap className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="text"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="Enter university name (e.g., Harvard University)..."
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-purple-600"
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
                  disabled={isLoading || !university.trim()}
                  className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
                >
                  <Search size={20} />
                  Search
                </button>
              </div>
            </div>

            {/* Filter Options */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Category Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category
                </label>
                <div className="flex flex-wrap gap-3">
                {(['Funding Sources', 'Chemicals'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCategory(option)}
                    className={`px-4 py-2 rounded-full border text-sm font-medium transition-colors ${
                      category === option
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:border-purple-300 hover:text-purple-700'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              </div>

              {/* Chemical Group (only for Chemicals category) */}
              {category === 'Chemicals' && (
                <ChemicalGroupSelect
                  value={chemicalGroup}
                  onChange={(group) => {
                    setChemicalGroup(group);
                    // Changing the group of a finished search shows the new group at once.
                    if (lastQuery && lastQuery.category === 'Chemicals') {
                      runSearch({ ...lastQuery, chemicalGroup: group });
                    }
                  }}
                />
              )}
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
        {searchResults?.success && searchResults.university && (
          <IndustryTies kind="university" name={searchResults.university} />
        )}
        {/* Results Section */}
        {searchResults && searchResults.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <NetworkViewer
              onDetailedVisibleChange={setGraphVisible}
              iframeUrl={searchResults.iframe_url}
              graphHtml={searchResults.graph_html}
              connections={searchResults.connections}
              isGraphLoading={isGraphLoading}
              title={`University Network: ${searchResults.university} (${resultKey}${resultKey === 'Chemicals' && lastQuery?.chemicalGroup && lastQuery.chemicalGroup !== 'All' ? `: ${lastQuery.chemicalGroup}` : ''})`}
              chartItems={parseConnectionItems(searchResults.connections?.[resultKey])}
              centerLabel={searchResults.university || ''}
              itemNoun={nounForConnection(resultKey)}
              linkFor={linkForConnection(resultKey)}
            />
          </div>
        )}

        {/* Examples Section */}
        {examples.length > 0 && !searchResults?.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Try these example universities:</h3>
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
        <details className="bg-purple-50 border border-purple-200 rounded-lg p-6">
          <summary className="cursor-pointer font-medium text-purple-800">How University Search Works</summary>
          <ul className="text-purple-700 space-y-2 mt-3">
            <li>• <strong>Funding Sources:</strong> Shows funding organizations and research grants</li>
            <li>• <strong>Chemicals:</strong> Displays chemicals researched by the university</li>
            <li>• Use chemical group filters to focus on specific chemical types</li>
            <li>• Click on network nodes to explore research connections</li>
            <li>• Click on nodes to find exact studies</li>
            <li>• Discover collaboration patterns and research networks</li>
          </ul>
        </details>
      </div>
    </div>
  );
}