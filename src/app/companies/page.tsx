'use client';

import { useState, useRef } from 'react';
import Navigation from '@/components/Navigation';
import NetworkViewer from '@/components/NetworkViewer';
import ChemicalGroupSelect from '@/components/ChemicalGroupSelect';
import { resolveChemicalGroup } from '@/constants/chemicalGroups';
import { companyApi, handleApiError, CompanySearchResponse, CompanySearchRequest } from '@/services/api';
import { Search, Building2, ExternalLink } from 'lucide-react';
import ErrorMessage from '@/components/ErrorMessage';
import { useUrlSearch } from '@/hooks/useUrlSearch';
import { parseConnectionItems } from '@/utils/parseConnections';
import { linkForConnection, nounForConnection } from '@/utils/searchLinks';
import SingletonFilterModal from '@/components/SingletonFilterModal';
import { extractCountFromString } from '@/utils/extractCount';
import { useConnectionThreshold } from '@/hooks/useConnectionThreshold';
import { useInitialExamples } from '@/hooks/useInitialExamples';
import FunderProfile, { TrackRecordNotReviewed, hasTrackRecordSection } from '@/components/FunderProfile';
import IndustryTies from '@/components/IndustryTies';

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
  const {
    filterPromptVisible,
    filterInfo,
    askConnectionThreshold,
    handleFilterChoose,
    handleFilterCancel,
    setGraphVisible,
  } = useConnectionThreshold();
  
  const [company, setCompany] = useState('');
  const [category, setCategory] = useState('Affiliations');
  const [chemicalGroup, setChemicalGroup] = useState('All');
  const [sepCountry, setSepCountry] = useState(false);

  const categoryOptions = ['Affiliations', 'Chemicals', 'Researchers', 'Universities'];

  type CompanyQuery = { company: string; category: string; chemicalGroup: string; sepCountry: boolean };
  const [lastQuery, setLastQuery] = useState<CompanyQuery | null>(null);

  const getGraphCandidates = (connections: unknown, category: string, sepCountry: boolean): string[] => {
    if (!connections || typeof connections !== 'object') {
      return [];
    }
    const connectionMap = connections as Record<string, unknown>;

    if (category === 'Affiliations') {
      const key = sepCountry ? 'Countries' : 'Affiliations';
      return Array.isArray(connectionMap[key]) ? connectionMap[key] as string[] : [];
    }

    return Array.isArray(connectionMap[category]) ? connectionMap[category] as string[] : [];
  };

  // ?q= is the search; ?company= is kept for older links from the funding table.
  const writeUrl = useUrlSearch((params) => {
    const name = params.get('q') || params.get('company') || '';
    const urlCategory = params.get('category');
    const query: CompanyQuery = {
      company: name,
      category: urlCategory && categoryOptions.includes(urlCategory) ? urlCategory : 'Affiliations',
      chemicalGroup: resolveChemicalGroup(params.get('group')),
      sepCountry: params.get('by_country') === '1',
    };
    setCompany(query.company);
    setCategory(query.category);
    setChemicalGroup(query.chemicalGroup);
    setSepCountry(query.sepCountry);
    if (name) {
      runSearch(query, false);
    }
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim()) return;
    runSearch({ company: company.trim(), category, chemicalGroup, sepCountry });
  };

  const runSearch = async (query: CompanyQuery, updateUrl = true) => {
    const { category, chemicalGroup, sepCountry } = query;
    const company = query.company.trim();
    setCompany(company);
    setLastQuery(query);
    if (updateUrl) {
      writeUrl({
        q: company,
        category: category === 'Affiliations' ? undefined : category,
        group: category === 'Chemicals' && chemicalGroup !== 'All' ? chemicalGroup : undefined,
        by_country: category === 'Affiliations' && sepCountry,
      });
    }

    const searchId = Date.now();
    activeSearchRef.current = searchId;

    setIsLoading(true);
    setIsGraphLoading(false);
    setError('');
    setSearchResults(null);

    const payload: CompanySearchRequest = {
      company,
      category: category as CompanySearchRequest['category'],
      chemical_group: chemicalGroup as CompanySearchRequest['chemical_group'],
      sep_country: sepCountry,
    };

    try {
      const connectionsResult = await companyApi.searchCompanyConnections(payload);
      if (activeSearchRef.current !== searchId) return;

      setSearchResults(connectionsResult);

      if (!connectionsResult.success) {
        setError(connectionsResult.message || 'Company not found');
        return;
      }

      setIsLoading(false);
      setIsGraphLoading(true);

      const candidates = getGraphCandidates(connectionsResult.connections, category, sepCountry);
      const eligibleCount = candidates.filter((item) => {
        const count = extractCountFromString(item);
        return count !== null && count <= 3;
      }).length;

      let connectionThreshold: 0 | 1 | 2 | 3 = 0;
      if (candidates.length > 100 && eligibleCount > 0) {
        connectionThreshold = await askConnectionThreshold(candidates.length, eligibleCount);
      }

      const graphResult = await companyApi.searchCompanyGraph(payload, {
        connectionThreshold: connectionThreshold || undefined,
      });
      if (activeSearchRef.current !== searchId) return;

      setSearchResults((previous) => ({ ...(previous || connectionsResult), ...graphResult }));
    } catch (err) {
      if (activeSearchRef.current !== searchId) return;
      const errorResult = handleApiError(err);
      setError(errorResult.message || 'Failed to search company');
    } finally {
      if (activeSearchRef.current === searchId) {
        setIsLoading(false);
        setIsGraphLoading(false);
      }
    }
  };

  const handleExampleClick = (exampleCompany: string) => {
    runSearch({ company: exampleCompany, category, chemicalGroup, sepCountry });
  };

  const resultKey = !lastQuery
    ? 'Affiliations'
    : lastQuery.category === 'Affiliations'
      ? (lastQuery.sepCountry ? 'Countries' : 'Affiliations')
      : lastQuery.category;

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
          <h1 className="text-4xl sm:text-5xl font-bold text-ink mb-3">Funding Source Network Search</h1>
          <p className="text-lg text-gray-600">
            Explore connections to funding sources in research data
          </p>
        </div>

        {/* Search Form */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <form onSubmit={handleSearch} className="space-y-6">
            {/* Company Name Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Funding Source Name
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Enter name of a Funding Source (e.g., Dow Chemical Company)..."
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-green-600"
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
                  disabled={isLoading || !company.trim()}
                  className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
                >
                  <Search size={20} />
                  Search
                </button>
              </div>
            </div>

            {/* Filter Options */}
            <div className="grid md:grid-cols-3 gap-4">
              {/* Category Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category
                </label>
                <div className="flex flex-wrap gap-3">
                {(['Affiliations', 'Chemicals', 'Researchers', 'Universities'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCategory(option)}
                    className={`px-4 py-2 rounded-full border text-sm font-medium transition-colors ${
                      category === option
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:border-green-300 hover:text-green-700'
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

              {/* Separate by Country (only for Affiliations category) */}
              {category === 'Affiliations' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Display Options
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="sepCountry"
                      checked={sepCountry}
                      onChange={(e) => setSepCountry(e.target.checked)}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label htmlFor="sepCountry" className="text-sm text-gray-700">
                      Separate by Country
                    </label>
                  </div>
                </div>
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
        {/* Description Section */}
        {searchResults?.description && (
          <div className="bg-gray-50 p-6 rounded-lg border-l-4 border-blue-500 mb-6">
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              About {searchResults.description.title}
            </h3>
            <p className="text-gray-700 leading-relaxed mb-4">
              {searchResults.description.description}
            </p>
            {searchResults.description.url && (
              <a 
                href={searchResults.description.url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-accent underline underline-offset-2 decoration-accent/40 hover:decoration-accent"
              >
                Read more on Wikipedia
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
        {searchResults?.success && searchResults.profile && <FunderProfile profile={searchResults.profile} />}
        {searchResults?.success && !searchResults.profile && searchResults.company &&
          hasTrackRecordSection(searchResults.classification?.category) && (
            <TrackRecordNotReviewed funder={searchResults.company} />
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
        {searchResults?.success && searchResults.company && (
          <IndustryTies kind="funder" name={searchResults.company} />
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
              title={`Funding Source Network: ${searchResults.company} (${resultKey}${resultKey === 'Chemicals' && lastQuery?.chemicalGroup && lastQuery.chemicalGroup !== 'All' ? `: ${lastQuery.chemicalGroup}` : ''})`}
              chartItems={parseConnectionItems(searchResults.connections?.[resultKey])}
              centerLabel={searchResults.company || ''}
              itemNoun={nounForConnection(resultKey)}
              linkFor={linkForConnection(resultKey)}
            />
          </div>
        )}

        {/* Examples Section */}
        {examples.length > 0 && !searchResults?.success && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Try these Funding Source examples:</h3>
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
        <details className="bg-green-50 border border-green-200 rounded-lg p-6">
          <summary className="cursor-pointer font-medium text-green-800">How Funding Source Search Works</summary>
          <ul className="text-green-700 space-y-2 mt-3">
            <li>• <strong>Affiliations:</strong> Shows Funding Source relationships and partnerships</li>
            <li>• <strong>Chemicals:</strong> Displays chemicals associated with the Funding Source</li>
            <li>• <strong>Researchers:</strong> Shows researchers affiliated with the Funding Source</li>
            <li>• <strong>Universities:</strong> Displays university collaborations</li>
            <li>• Use filters to refine your search results</li>
            <li>• Click on nodes to find exact studies</li>
            <li>• Click on network nodes to explore connections</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
