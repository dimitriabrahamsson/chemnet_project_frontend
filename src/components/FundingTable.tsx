'use client';

import { useState, useEffect } from 'react';
import { Building2, AlertCircle, X, ExternalLink } from 'lucide-react';
import { fundingApi, FundingData, CompanyDetailsResponse } from '../services/api';
import { formatCategoryDisplayName, getCategoryColor } from '@/constants/categories';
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

  const getClassificationColor = (classification: string) => {
    switch (getCategoryColor(normalizeCategoryKey(classification))) {
      case '#DD403A': return 'bg-[#DD403A] text-white hover:bg-[#DD403A]';
      case '#7B4B94': return 'bg-[#7B4B94] text-white hover:bg-[#7B4B94]';
      case '#B7E3CC': return 'bg-[#B7E3CC] text-black hover:bg-[#B7E3CC]';
      case '#7D82B8': return 'bg-[#7D82B8] text-white hover:bg-[#7D82B8]';
      case '#3E4A89': return 'bg-[#3E4A89] text-white hover:bg-[#3E4A89]';
      default: return 'bg-[#FFC145] text-black hover:bg-[#FFC145]';
    }
  };

  const getClassificationBadgeColor = (classification: string) => {
    switch (getCategoryColor(normalizeCategoryKey(classification))) {
      case '#DD403A': return 'bg-[#DD403A] text-white';
      case '#7B4B94': return 'bg-[#7B4B94] text-white';
      case '#B7E3CC': return 'bg-[#B7E3CC] text-black';
      case '#7D82B8': return 'bg-[#7D82B8] text-white';
      case '#3E4A89': return 'bg-[#3E4A89] text-white';
      default: return 'bg-[#FFC145] text-black';
    }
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
      window.location.href = `/companies?company=${encodeURIComponent(selectedCompany.company)}`;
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
      <div className="mb-4 flex flex-wrap items-center justify-center gap-3">
        <span className="flex items-center">
          <span className="inline-block w-4 h-4 rounded mr-2 bg-[#DD403A]"></span>
          <span className="text-sm text-gray-700">Government</span>
        </span>
        <span className="flex items-center">
          <span className="inline-block w-4 h-4 rounded mr-2 bg-[#7B4B94]"></span>
          <span className="text-sm text-gray-700">University</span>
        </span>
        <span className="flex items-center">
          <span className="inline-block w-4 h-4 rounded mr-2 bg-[#7D82B8]"></span>
          <span className="text-sm text-gray-700">Company</span>
        </span>
        <span className="flex items-center">
          <span className="inline-block w-4 h-4 rounded mr-2 bg-[#B7E3CC]"></span>
          <span className="text-sm text-gray-700">Foundation</span>
        </span>
        <span className="flex items-center">
          <span className="inline-block w-4 h-4 rounded mr-2 bg-[#3E4A89]"></span>
          <span className="text-sm text-gray-700">Industry-funded nonprofit</span>
        </span>
        <span className="flex items-center">
          <span className="inline-block w-4 h-4 rounded mr-2 bg-[#FFC145]"></span>
          <span className="text-sm text-gray-700">Not Recognized</span>
        </span>
      </div>

      {/* Funding Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {fundingData.map((item, index) => (
          <div
            key={index}
            className={`p-4 rounded-lg cursor-pointer transition-all transform hover:scale-105 shadow-md hover:shadow-lg border-2 border-transparent hover:border-gray-300 ${getClassificationColor(item.classification)}`}
            onClick={() => handleCompanyClick(item)}
          >
            <div
              className="font-bold text-sm mb-2 leading-tight break-words overflow-hidden"
              style={{
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
              }}
              title={item.company}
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
                  <span className={`ml-2 px-2 py-1 rounded text-xs font-bold ${getClassificationBadgeColor(selectedCompany.classification)}`}>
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
                            className="text-blue-600 hover:text-blue-800 text-sm font-medium inline-flex items-center gap-1"
                          >
                            📖 Read more on Wikipedia 
                            <ExternalLink size={12} />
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