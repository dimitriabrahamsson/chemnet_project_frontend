'use client';

import { useState, useEffect } from 'react';
import FunderProfile from '@/components/FunderProfile';
import { Building2, AlertCircle, X, ExternalLink } from 'lucide-react';
import { fundingApi, FundingData, CompanyDetailsResponse } from '../services/api';
import { CATEGORY_COLORS, formatCategoryDisplayName, getCategoryColor, getCategoryTextColor } from '@/constants/categories';
import { debugError } from '@/utils/logger';

interface FundingTableProps {
  className?: string;
}

type FundingCategoryFilter = 'all' | 'government' | 'university' | 'foundation' | 'company' | 'industry nonprofit' | 'unknown';

const formatClassificationLabel = (classification: string) => {
  return formatCategoryDisplayName(normalizeCategoryKey(classification));
};

const normalizeCategoryKey = (classification: string) => {
  const normalized = classification.trim().toLowerCase();
  if (normalized === 'government') return 'Government';
  if (normalized === 'university') return 'University';
  if (normalized === 'foundation') return 'Foundation';
  if (normalized === 'company') return 'Company';
  if (normalized === 'industry nonprofit') return 'Industry Nonprofit';
  return 'Unknown';
};

const FundingTable: React.FC<FundingTableProps> = ({ className = '' }) => {
  const [fundingData, setFundingData] = useState<FundingData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<FundingCategoryFilter>('all');
  const [selectedCompany, setSelectedCompany] = useState<FundingData | null>(null);
  const [companyDetails, setCompanyDetails] = useState<CompanyDetailsResponse | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const categoryButtons: Array<{ value: FundingCategoryFilter; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'government', label: 'Government' },
    { value: 'university', label: 'University' },
    { value: 'foundation', label: 'Foundation' },
    { value: 'company', label: 'Company' },
    { value: 'industry nonprofit', label: 'Industry-funded nonprofit' },
    { value: 'unknown', label: 'Not Recognized' },
  ];

  useEffect(() => {
    loadFundingData(activeCategory);
  }, [activeCategory]);

  const loadFundingData = async (category: FundingCategoryFilter = 'all') => {
    try {
      setLoading(true);
      const response = await fundingApi.getFundingTable({ category, topN: 50 });
      
      if (response.success && response.funding_data) {
        setFundingData(response.funding_data);
        if (response.message) {
          setError(response.message); // This will show the fallback data message
        } else {
          setError(null);
        }
      } else {
        setError(response.message || 'Failed to load funding data');
        setFundingData([]); // Don't show data if not successful
      }
    } catch (err) {
      debugError('Error in loadFundingData:', err);
      setError('Error loading funding data: ' + (err instanceof Error ? err.message : String(err)));
      setFundingData([]);
    } finally {
      setLoading(false);
    }
  };

  const getClassificationStyle = (classification: string): React.CSSProperties => {
    const key = normalizeCategoryKey(classification);
    return { backgroundColor: getCategoryColor(key), color: getCategoryTextColor(key) };
  };

  const handleCompanyClick = async (company: FundingData) => {
    setSelectedCompany(company);
    setLoadingDetails(true);
    
    try {
      const details = await fundingApi.getCompanyDetails(company.company);
      setCompanyDetails(details);
    } catch (err) {
      debugError('Error loading company details:', err);
      setCompanyDetails({ success: false, error: 'Failed to load company details' });
    } finally {
      setLoadingDetails(false);
    }
  };

  const closeModal = () => {
    setSelectedCompany(null);
    setCompanyDetails(null);
  };

  const viewFullNetwork = () => {
    if (selectedCompany) {
      window.location.href = `/companies?q=${encodeURIComponent(selectedCompany.company)}`;
    }
  };

  if (loading) {
    return (
      <div className={`flex justify-center items-center h-64 ${className}`}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className={`${className}`}>
      {error && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-center">
            <AlertCircle className="text-blue-600 mr-2" size={20} />
            <p className="text-blue-800">{error}</p>
          </div>
        </div>
      )}

      <div className="mb-6 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2 flex items-center justify-center">
          <Building2 className="mr-2" size={28} />
          Funding Source Periodic Tables
        </h2>
        <p className="text-gray-600">Choose a category to view its periodic table, then click a source for details</p>
      </div>

      {/* Category Selector */}
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        {categoryButtons.map((button) => {
          const isActive = activeCategory === button.value;
          return (
            <button
              key={button.value}
              type="button"
              onClick={() => setActiveCategory(button.value)}
              className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {button.label}
            </button>
          );
        })}
      </div>

      {/* Color Code Legend */}
      <div className="mb-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        {Object.keys(CATEGORY_COLORS).map((key) => (
          <span key={key} className="flex items-center">
            <span className="inline-block w-3.5 h-3.5 rounded-sm mr-2" style={{ backgroundColor: getCategoryColor(key) }}></span>
            <span className="text-sm text-gray-700">{formatCategoryDisplayName(key)}</span>
          </span>
        ))}
      </div>

      {/* Funding Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {fundingData.map((item, index) => (
          <div
            key={index}
            className="p-4 rounded-md cursor-pointer transition-shadow shadow-sm hover:shadow-md border-2 border-transparent hover:border-gray-900"
            style={getClassificationStyle(item.classification)}
            onClick={() => handleCompanyClick(item)}
          >
            <div
              className="font-semibold text-sm mb-2 leading-tight break-words"
            >
              {item.company}
            </div>
            <div className="text-xs opacity-90 mb-1">
              {item.count} studies
            </div>
            <div className="text-xs opacity-75 font-medium">
              {formatClassificationLabel(item.classification)}
            </div>
          </div>
        ))}
      </div>

      {fundingData.length === 0 && !loading && (
        <div className="text-center text-gray-500 py-8">
          <Building2 size={48} className="mx-auto mb-4 opacity-50" />
          <p>No funding data available for this category</p>
          <button 
            onClick={() => loadFundingData(activeCategory)}
            className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Modal */}
      {selectedCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black bg-opacity-50 backdrop-blur-sm"
            onClick={closeModal}
          ></div>
          
          {/* Modal Content */}
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 max-h-[80vh] overflow-hidden">
            {/* Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-200 bg-gray-50">
              <h2 className="text-xl font-semibold text-gray-900 pr-4">
                {selectedCompany.company}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={24} />
              </button>
            </div>
            
            {/* Body */}
            <div className="p-6 max-h-96 overflow-y-auto">
              <div className="space-y-4">
                <div className="border-b border-gray-100 pb-3">
                  <strong className="text-black">Classification:</strong>
                  <span className="ml-2 px-2 py-1 rounded text-xs font-bold" style={getClassificationStyle(selectedCompany.classification)}>
                    {formatClassificationLabel(selectedCompany.classification)}
                  </span>
                </div>
                
                <div className="border-b border-gray-100 pb-3">
                  <strong className="text-black">Studies Funded:</strong>
                  <span className="ml-2 text-black">{selectedCompany.count}</span>
                </div>
                
                <div className="border-b border-gray-100 pb-3">
                  <strong className="text-black">Top Chemicals:</strong>
                  <div className="mt-2">
                    {loadingDetails ? (
                      <div className="text-gray-500 italic">Loading chemical data...</div>
                    ) : companyDetails?.success && companyDetails.top_chemicals ? (
                      <div className="space-y-2">
                        {companyDetails.top_chemicals.map(([name, count], idx) => (
                          <div key={idx} className="flex justify-between items-center py-1 border-b border-gray-50 last:border-b-0">
                            <span className="font-medium text-gray-700 flex-1">{name}</span>
                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                              {count} studies
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-gray-500 italic">No chemical data available</div>
                    )}
                  </div>
                </div>
                
                {companyDetails?.success && companyDetails.profile && (
                  <div className="pb-3 border-b border-gray-200">
                    <FunderProfile profile={companyDetails.profile} compact />
                  </div>
                )}

                <div className="pb-3">
                  <strong className="text-black">Description:</strong>
                  <div className="mt-2">
                    {loadingDetails ? (
                      <div className="text-gray-500 italic">Loading description...</div>
                    ) : companyDetails?.success && companyDetails.description?.description ? (
                      <div className="space-y-2">
                        <p className="text-gray-700 leading-relaxed text-sm">
                          {companyDetails.description.description}
                        </p>
                        {companyDetails.description.url && (
                          <a 
                            href={companyDetails.description.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent underline underline-offset-2 decoration-accent/40 hover:decoration-accent"
                          >
                            Read more on Wikipedia
                            <ExternalLink size={13} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="text-gray-500 italic">No description available</div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Actions */}
              <div className="mt-6 pt-4 border-t border-gray-200">
                <button
                  onClick={viewFullNetwork}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <ExternalLink size={16} />
                  View Full Network
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FundingTable;