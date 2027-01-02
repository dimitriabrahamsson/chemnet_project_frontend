import axios from 'axios';
import { debugError } from '@/utils/logger';
import { fromSnapshot } from '@/services/snapshot';

// Base URL for Django API - use env override for staging/local deployments
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || 'https://dabrahamsson.pythonanywhere.com/api').replace(/\/$/, '');

export const buildApiUrl = (path: string) => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
};

/**
 * The saved answer for `path`, else the live API's. `path` is unencoded
 * (e.g. "funding-source-studies/?source=Dow Chemical&limit=200"); `query`
 * holds the same parameters for the live request, which encodes them.
 */
export async function snapshotOrApi<T>(path: string, query?: Record<string, string | number>): Promise<{ ok: boolean; json: T | null }> {
  const saved = await fromSnapshot<T>(path);
  if (saved) return { ok: true, json: saved };
  const base = path.split('?')[0];
  const params = query
    ? new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString()
    : path.split('?')[1] ?? '';
  const response = await fetch(buildApiUrl(`/${base}${params ? `?${params}` : ''}`));
  let json: T | null = null;
  try {
    json = (await response.json()) as T;
  } catch {
    json = null;
  }
  return { ok: response.ok, json };
}

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // Big funders and chemicals can take a while to build on the server.
  timeout: 60000,
});

// Types for API responses
export type ConnectionValue = string | string[] | number | null | undefined;
export type ConnectionsMap = Record<string, ConnectionValue>;

export interface ChemicalSearchRequest {
  chemical?: string;
  inchikey?: string;
}

export interface ChemicalClassInfo {
  key: string;
  label: string;
  /** Members of the class found in the data. */
  member_count: number;
  /** Well-known members, whether or not they appear in the data. */
  examples: string[];
}

export interface ChemicalSourceLink {
  label: string;
  url: string;
}

/** Facts panel and the site's own summary for one chemical. */
export interface ChemicalProfile {
  name: string;
  inchikey?: string | null;
  cid?: number | null;
  cas?: string | null;
  dtxsid?: string | null;
  formula?: string | null;
  molecular_weight?: number | null;
  iupac_name?: string | null;
  /** Set only when the structure is drawn ("molecule"). */
  smiles?: string | null;
  structure?: 'molecule' | 'formula' | 'mixture' | 'polymer' | 'mineral' | 'group' | null;
  structure_note?: string | null;
  summary?: string | null;
  summary_sources?: ChemicalSourceLink[];
  summary_reviewed?: string | null;
  links?: ChemicalSourceLink[];
}

export interface ChemicalSearchResponse {
  success: boolean;
  chemical?: string;
  /** Groups the chemical belongs to ("Organic", "PFAS", ...). */
  chemical_groups?: string[];
  /** Set when the search term names a class of chemicals (siloxanes, PAHs, ...). */
  chemical_class?: ChemicalClassInfo;
  inchikey?: string;
  iframe_url?: string;
  graph_html?: string | null;
  connections?: ConnectionsMap;
  suggestions?: string[];
  message?: string;
  example_chemicals?: Array<{name: string; inchikey: string}>;
  all_chemical_names?: string[];
  description?: string;
  description_source?: string;
  profile?: ChemicalProfile;
  pubchem_aliases?: string[];
}

export interface CompanySearchRequest {
  company: string;
  category?: 'Affiliations' | 'Chemicals' | 'Researchers' | 'Universities';
  /** A group from CHEMICAL_GROUP_OPTIONS (constants/chemicalGroups.ts). */
  chemical_group?: string;
  sep_country?: boolean;
}

export interface CompanyClassification {
  category: string;
  chemical_relationships: Array<{
    relation_type: string;
    label: string;
    data_source: string;
    company_id: string;
    record_count: number;
  }>;
}

export interface FunderProfileSource {
  label: string;
  url: string;
}

export interface FunderProfileEntry {
  period: string;
  what: string;
  outcome: string;
  sources: FunderProfileSource[];
}

export interface FunderProfile {
  funder: string;
  summary: string;
  last_reviewed: string;
  record: FunderProfileEntry[];
  summary_sources?: FunderProfileSource[];
  // "description": a short sourced description only; the track record has not been reviewed yet.
  review?: 'description' | null;
}

export interface CompanySearchResponse {
  success: boolean;
  company?: string;
  iframe_url?: string;
  graph_html?: string | null;
  connections?: ConnectionsMap;
  classification?: CompanyClassification;
  profile?: FunderProfile | null;
  relationship_key?: Array<{ relation_type: string; label: string; description: string }>;
  description?: {
    title: string;
    description: string;
    url: string;
    thumbnail?: string;
  } | null;
  suggestions?: string[];
  message?: string;
  example_companies?: string[];
  all_company_names?: string[];
  category_options?: string[];
  chemical_group_options?: string[];
}

export interface UniversitySearchRequest {
  university: string;
  category?: 'Chemicals' | 'Funding Sources';
  /** A group from CHEMICAL_GROUP_OPTIONS (constants/chemicalGroups.ts). */
  chemical_group?: string;
}

export interface UniversitySearchResponse {
  success: boolean;
  university?: string;
  iframe_url?: string;
  graph_html?: string | null;
  connections?: ConnectionsMap;
  suggestions?: string[];
  message?: string;
  example_universities?: string[];
  all_university_names?: string[];
  category_options?: string[];
  chemical_group_options?: string[];
}

export interface ResearcherSearchRequest {
  researcher: string;
  selected_index?: number;
  combine?: boolean;
  category?: 'Funding Sources' | 'Collaborators';
  /** A person picked from the search box suggestions (see SearchSuggestion.person). */
  person?: number;
}

export interface ResearcherSearchResponse {
  success: boolean;
  researcher?: string;
  iframe_url?: string;
  graph_html?: string | null;
  connections?: ConnectionsMap;
  suggestions?: string[];
  message?: string;
  example_researchers?: string[];
  all_researcher_names?: string[];
  needs_selection?: boolean;
  matches?: ResearcherMatch[];
  /** The researcher shown, when one person was picked or matched. */
  profile?: ResearcherMatch | null;
}

/** One person who goes by the searched name (the API tells same-named
 * researchers apart by ORCID iD, co-authors and institutions). */
export interface ResearcherMatch {
  Researcher: string;
  /** Every spelling of the name found in the papers. */
  Names?: string[];
  ORCID?: string | null;
  /** Their most used affiliation of their own; empty when papers only gave
   * a combined address block for all authors. */
  Affiliation: string;
  OtherAffiliations?: string[];
  OtherAffiliationCount?: number;
  /** A combined address block from a paper that did not say which author
   * worked where. */
  SharedAffiliation?: string | null;
  StudyCount?: number;
  FirstYear?: number | null;
  LastYear?: number | null;
  /** Which person this is, for /api/explore/ and picking them again. */
  person?: number;
}

export interface FundingData {
  company: string;
  count: number;
  classification: string;
}

export interface FundingTableResponse {
  success: boolean;
  funding_data?: FundingData[];
  message?: string;
  category?: string;
  top_n?: number;
}

export type IndustryGroup = 'both' | 'funded' | 'authored' | 'neither';

export interface IndustryOrganisation {
  name: string;
  /** 'Company' (Corporate) or 'Industry Nonprofit' (Industry-backed). */
  type: string;
  family?: string | null;
  family_name: string;
  /** Authors whose own affiliation names it; empty when the paper lists one affiliation for all authors. */
  authors?: string[];
  studies?: number;
}

export interface IndustryStudy {
  title: string;
  year: number | null;
  /** Journal the study appeared in. */
  journal?: string | null;
  /** False when the funding data names no funder at all for this study. */
  has_funding_data?: boolean;
  doi: string | null;
  url: string | null;
  group: IndustryGroup;
  industry_funders: string[];
  organisations: IndustryOrganisation[];
  /** False when every author carries the same combined affiliation, so ties cannot be traced to one author. */
  per_author: boolean;
  authors_with_industry: number | null;
}

export interface IndustryTiesYear {
  year: number;
  both: number;
  funded: number;
  authored: number;
  neither: number;
}

export interface IndustryTiesResponse {
  success: boolean;
  message?: string;
  error?: string;
  kind?: string;
  name?: string;
  studies?: number;
  groups?: Record<IndustryGroup, number>;
  /** "Industry author only" studies that list other funders. */
  authored_only_with_funding_data?: number;
  /** "Industry author only" studies with no funding information at all. */
  authored_only_without_funding_data?: number;
  top_organisations?: IndustryOrganisation[];
  authored_studies?: IndustryStudy[];
  authored_total?: number;
  by_year?: IndustryTiesYear[];
  /** Funder searches only: studies with authors from the funder itself. */
  affiliated_authors?: {
    organisation: string;
    studies: number;
    also_funded_by_it: number;
    no_industry_funder: number;
    other_funders_only?: number;
    no_funding_data?: number;
    study_list: IndustryStudy[];
  } | null;
}

export type IndustryTiesKind = 'chemical' | 'funder' | 'university' | 'researcher';

export interface FunderFamilyMember {
  name: string;
  studies: number;
  rank: number;
  symbol: string;
}

export interface FunderFamily {
  id: string;
  name: string;
  type: string;
  slot: 'group' | 'series';
  position: number;
  size: number;
  funders: number;
  studies: number;
  members: FunderFamilyMember[];
}

export interface FundingInsightsYear {
  year: number;
  funded: number;
  corporate: number;
  industryBacked: number;
  industry: number;
}

export interface FundingInsightsClass {
  name: string;
  government: number;
  industry: number;
  governmentShare: number;
  industryShare: number;
  // Every study that mentions the class, split by industry tie (funder and
  // author / funder only / industry-affiliated author only). Missing on older APIs.
  studies?: number;
  tieBoth?: number;
  tieFunded?: number;
  tieAuthored?: number;
}

export interface FundingInsightsFunder {
  name: string;
  type: string;
  studies: number;
  years: Record<string, number>;
  classes: Record<string, number>;
}

export interface FundingInsightsResponse {
  success: boolean;
  totals?: {
    funded: number;
    corporate: number;
    industryBacked: number;
    industry: number;
    government: number;
    // Studies that mention any chemical class, and those with an industry tie.
    classStudies?: number;
    classStudiesTied?: number;
  };
  years?: FundingInsightsYear[];
  chemicalClasses?: FundingInsightsClass[];
  topIndustryFunders?: FundingInsightsFunder[];
  countryTies?: {
    totals: { studies?: number; withCountry?: number; withCountryTied?: number };
    minStudies: number;
    countries: { name: string; studies: number; tieBoth: number; tieFunded: number; tieAuthored: number }[];
  };
  message?: string;
}

export interface FunderFamiliesResponse {
  success: boolean;
  families?: FunderFamily[];
  total_funders?: number;
  message?: string;
}

export interface FunderFamilyResponse {
  success: boolean;
  family?: FunderFamily;
  message?: string;
}

export interface CompanyDetailsResponse {
  success: boolean;
  company_name?: string;
  top_chemicals?: [string, number][];
  error?: string;
  profile?: FunderProfile | null;
  description?: {
    title: string;
    description: string;
    url: string;
    thumbnail?: string;
  } | null;
}

// API functions
const postWithMode = async <TRequest, TResponse>(
  path: string,
  data: TRequest,
  mode?: 'connections' | 'graph',
  queryParams?: Record<string, string | number | boolean | undefined>
): Promise<TResponse> => {
  const params = new URLSearchParams();
  if (mode) {
    params.set('mode', mode);
  }
  if (queryParams) {
    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== undefined) {
        params.set(key, String(value));
      }
    });
  }

  const suffix = params.toString() ? `?${params.toString()}` : '';
  const response = await apiClient.post(`${path}${suffix}`, data);
  return response.data;
};

export const chemicalApi = {
  // Example chemicals (names=0: without the list of every name, which the page does not use)
  getChemicalData: async (): Promise<ChemicalSearchResponse> => {
    const response = await apiClient.get('/chemicals/', { params: { names: 0 } });
    return response.data;
  },

  // Search for a chemical
  searchChemical: async (data: ChemicalSearchRequest): Promise<ChemicalSearchResponse> => {
    return postWithMode<ChemicalSearchRequest, ChemicalSearchResponse>('/chemicals/', data);
  },

  searchChemicalConnections: async (data: ChemicalSearchRequest): Promise<ChemicalSearchResponse> => {
    return postWithMode<ChemicalSearchRequest, ChemicalSearchResponse>('/chemicals/', data, 'connections');
  },

  searchChemicalGraph: async (
    data: ChemicalSearchRequest,
    options?: { connectionThreshold?: 1 | 2 | 3 }
  ): Promise<ChemicalSearchResponse> => {
    return postWithMode<ChemicalSearchRequest, ChemicalSearchResponse>('/chemicals/', data, 'graph', {
      connection_threshold: options?.connectionThreshold,
    });
  },
};

export const companyApi = {
  // Get example companies and options
  getCompanyData: async (): Promise<CompanySearchResponse> => {
    const response = await apiClient.get('/companies/', { params: { names: 0 } });
    return response.data;
  },

  // Search for a company
  searchCompany: async (data: CompanySearchRequest): Promise<CompanySearchResponse> => {
    return postWithMode<CompanySearchRequest, CompanySearchResponse>('/companies/', data);
  },

  searchCompanyConnections: async (data: CompanySearchRequest): Promise<CompanySearchResponse> => {
    return postWithMode<CompanySearchRequest, CompanySearchResponse>('/companies/', data, 'connections');
  },

  searchCompanyGraph: async (
    data: CompanySearchRequest,
    options?: { connectionThreshold?: 1 | 2 | 3 }
  ): Promise<CompanySearchResponse> => {
    return postWithMode<CompanySearchRequest, CompanySearchResponse>('/companies/', data, 'graph', {
      connection_threshold: options?.connectionThreshold,
    });
  },
};

export const universityApi = {
  // Get example universities and options
  getUniversityData: async (): Promise<UniversitySearchResponse> => {
    const response = await apiClient.get('/universities/', { params: { names: 0 } });
    return response.data;
  },

  // Search for a university
  searchUniversity: async (data: UniversitySearchRequest): Promise<UniversitySearchResponse> => {
    return postWithMode<UniversitySearchRequest, UniversitySearchResponse>('/universities/', data);
  },

  searchUniversityConnections: async (data: UniversitySearchRequest): Promise<UniversitySearchResponse> => {
    return postWithMode<UniversitySearchRequest, UniversitySearchResponse>('/universities/', data, 'connections');
  },

  searchUniversityGraph: async (
    data: UniversitySearchRequest,
    options?: { connectionThreshold?: 1 | 2 | 3 }
  ): Promise<UniversitySearchResponse> => {
    return postWithMode<UniversitySearchRequest, UniversitySearchResponse>('/universities/', data, 'graph', {
      connection_threshold: options?.connectionThreshold,
    });
  },
};

export const researcherApi = {
  // Get example researchers and all researcher names
  getResearcherData: async (): Promise<ResearcherSearchResponse> => {
    const response = await apiClient.get('/researchers/', { params: { names: 0 } });
    return response.data;
  },

  // Search for a researcher
  searchResearcher: async (data: ResearcherSearchRequest): Promise<ResearcherSearchResponse> => {
    const response = await apiClient.post('/researchers/', data);
    return response.data;
  },
};

export const fundingApi = {
  // Get funding table data
  getFundingTable: async (options?: { category?: 'all' | 'government' | 'university' | 'foundation' | 'company' | 'industry nonprofit' | 'unknown'; topN?: number }): Promise<FundingTableResponse> => {
    try {
      const params = new URLSearchParams();
      if (options?.category) {
        params.set('category', options.category);
      }
      if (options?.topN) {
        params.set('top_n', String(options.topN));
      }
      const suffix = params.toString() ? `?${params.toString()}` : '';
      const response = await apiClient.get(`/funding-table/${suffix}`);
      return response.data;
    } catch (error) {
      debugError('Backend API failed:', error);
      return {
        success: false,
        message: 'Failed to load funding data'
      };
    }
  },

  // Industry share by year, chemical classes and top industry funders
  getFundingInsights: async (): Promise<FundingInsightsResponse> => {
    try {
      const saved = await fromSnapshot<FundingInsightsResponse>('funding-insights/');
      if (saved) return saved;
      const response = await apiClient.get('/funding-insights/');
      return response.data;
    } catch (error) {
      debugError('Funding insights API error:', error);
      return { success: false, message: 'Could not load these charts. The server may be starting up; try again in a minute.' };
    }
  },

  // Funders grouped into families, for the periodic table of funders
  getFunderFamilies: async (): Promise<FunderFamiliesResponse> => {
    try {
      const saved = await fromSnapshot<FunderFamiliesResponse>('funder-families/');
      if (saved) return saved;
      const response = await apiClient.get('/funder-families/');
      return response.data;
    } catch (error) {
      debugError('Funder families API error:', error);
      return { success: false, message: 'Could not load the funders. The server may be starting up; try again in a minute.' };
    }
  },

  // Every funder in one family
  getFunderFamily: async (familyId: string): Promise<FunderFamilyResponse> => {
    try {
      const saved = await fromSnapshot<FunderFamilyResponse>(`funder-families/?family=${familyId}`);
      if (saved) return saved;
      const response = await apiClient.get(`/funder-families/?family=${encodeURIComponent(familyId)}`);
      return response.data;
    } catch (error) {
      debugError('Funder family API error:', error);
      return { success: false, message: 'Could not load this family.' };
    }
  },

  // Get company details for modal
  getCompanyDetails: async (company_name: string): Promise<CompanyDetailsResponse> => {
    try {
      const response = await apiClient.get(`/funding-table/?company_name=${encodeURIComponent(company_name)}`);
      
      if (response.data.success) {
        return {
          success: true,
          company_name: response.data.company_name,
          top_chemicals: response.data.top_chemicals,
          description: response.data.description,
          profile: response.data.profile ?? null,
        };
      }
      
      return {
        success: false,
        error: 'No data found for company'
      };
    } catch (error) {
      debugError('Company details API error:', error);
      return {
        success: false,
        error: 'Failed to load company details'
      };
    }
  },
};

// Error handling wrapper
export const industryApi = {
  // Whole dataset, or the studies behind one search result.
  getTies: async (query?: { kind: IndustryTiesKind; name: string; inchikey?: string; person?: number }): Promise<IndustryTiesResponse> => {
    try {
      const params = new URLSearchParams();
      if (query) {
        params.set('kind', query.kind);
        params.set('name', query.name);
        if (query.inchikey) params.set('inchikey', query.inchikey);
        if (query.person !== undefined) params.set('person', String(query.person));
      }
      if (!query) {
        const saved = await fromSnapshot<IndustryTiesResponse>('industry-ties/');
        if (saved) return saved;
      }
      const suffix = params.toString() ? `?${params.toString()}` : '';
      const response = await apiClient.get(`/industry-ties/${suffix}`);
      return response.data;
    } catch (error) {
      debugError('Industry ties API error:', error);
      return { success: false, message: 'Could not load industry ties. The server may be starting up; try again in a minute.' };
    }
  },
};

/* ---- Search box suggestions and the charted view of a search (/api/suggest/, /api/explore/) ---- */

export type ExploreKind = 'funder' | 'chemical' | 'university' | 'researcher';
export type ExploreView = 'chemicals' | 'funders' | 'institutions' | 'researchers' | 'coauthors' | 'countries';
export type IndustryFilter = 'all' | 'highlight' | 'only';

export interface SearchSuggestion {
  name: string;
  /** What it is: "Corporate", "Chemical", "Class of chemicals", "University", or a researcher's institution. */
  type: string;
  /** Funder type key (Government, Company, ...) for funders. */
  category?: string;
  studies?: number;
  is_class?: boolean;
  /** Researchers: which person (row) this is, for same-named people. */
  person?: number;
  years?: [number | null, number | null];
}

export interface ExploreItem {
  name: string;
  studies: number;
  industry_funded: number;
  industry_authored: number;
  industry_any: number;
  category?: string;
  category_label?: string;
}

export interface ExploreQuery {
  kind: ExploreKind;
  name: string;
  view: ExploreView;
  inchikey?: string;
  person?: number;
  industry?: IndustryFilter;
  yearFrom?: number;
  yearTo?: number;
  group?: string;
  funderType?: string;
}

export interface ExploreResponse {
  success: boolean;
  message?: string;
  name?: string;
  view?: ExploreView;
  views?: ExploreView[];
  /** Studies after the filters. */
  studies?: number;
  all_studies?: number;
  years?: [number, number] | null;
  ties?: Record<IndustryGroup, number>;
  items?: ExploreItem[];
  total_items?: number;
}

export const exploreApi = {
  suggest: async (kind: ExploreKind, q: string): Promise<SearchSuggestion[]> => {
    try {
      const response = await apiClient.get('/suggest/', { params: { kind, q } });
      return response.data?.suggestions || [];
    } catch (error) {
      debugError('Suggest API error:', error);
      return [];
    }
  },
  get: async (query: ExploreQuery): Promise<ExploreResponse> => {
    const params: Record<string, string | number> = { kind: query.kind, name: query.name, view: query.view };
    if (query.inchikey) params.inchikey = query.inchikey;
    if (query.person !== undefined) params.person = query.person;
    if (query.industry && query.industry !== 'all') params.industry = query.industry;
    if (query.yearFrom) params.year_from = query.yearFrom;
    if (query.yearTo) params.year_to = query.yearTo;
    if (query.group && query.group !== 'All') params.group = query.group;
    if (query.funderType && query.funderType !== 'all') params.funder_type = query.funderType;
    try {
      const response = await apiClient.get('/explore/', { params });
      return response.data;
    } catch (error) {
      debugError('Explore API error:', error);
      return { success: false, message: 'Could not load this view. The server may be starting up; try again in a minute.' };
    }
  },
};

/* ---- The studies behind a search, with DOI links, to read or download (/api/studies/) ---- */

export type StudyTieFilter = 'all' | 'any' | 'funded' | 'authored' | 'both' | 'none';
export type StudySort = 'newest' | 'oldest' | 'title';

export interface StudyListItem {
  title: string;
  year: number | null;
  journal: string | null;
  doi: string | null;
  /** https://doi.org/... when there is a DOI, else the paper's URL. */
  link: string | null;
  tie: IndustryGroup;
  tie_label: string;
  industry_funders: string[];
  organisations: Array<{ name: string; type: string }>;
  authors_with_industry: string[];
  funders: string[];
  has_funding_data: boolean;
  authors: string[];
}

export interface StudyListQuery {
  kind: ExploreKind;
  name: string;
  inchikey?: string;
  person?: number;
  ties?: StudyTieFilter;
  sort?: StudySort;
  yearFrom?: number;
  yearTo?: number;
  offset?: number;
  limit?: number;
}

export interface StudyListResponse {
  success: boolean;
  message?: string;
  name?: string;
  total?: number;
  counts?: Record<StudyTieFilter, number>;
  offset?: number;
  studies?: StudyListItem[];
}

function studyListParams(query: StudyListQuery) {
  const params: Record<string, string> = { kind: query.kind, name: query.name };
  if (query.inchikey) params.inchikey = query.inchikey;
  if (query.person !== undefined) params.person = String(query.person);
  if (query.ties && query.ties !== 'all') params.ties = query.ties;
  if (query.sort && query.sort !== 'newest') params.sort = query.sort;
  if (query.yearFrom) params.year_from = String(query.yearFrom);
  if (query.yearTo) params.year_to = String(query.yearTo);
  return params;
}

export const studyListApi = {
  get: async (query: StudyListQuery): Promise<StudyListResponse> => {
    const params = { ...studyListParams(query), offset: String(query.offset ?? 0), limit: String(query.limit ?? 50) };
    try {
      const response = await apiClient.get('/studies/', { params });
      return response.data;
    } catch (error) {
      debugError('Study list API error:', error);
      return { success: false, message: 'Could not load the studies. The server may be starting up; try again in a minute.' };
    }
  },
  /** Address of the CSV file with every matching study (abstracts included). */
  csvUrl: (query: StudyListQuery) =>
    `${buildApiUrl('/studies/')}?${new URLSearchParams({ ...studyListParams(query), download: 'csv' }).toString()}`,
};

export const handleApiError = (error: unknown) => {
  debugError('Full error object:', error);

  if (axios.isAxiosError(error)) {
    if (error.response) {
      return {
        success: false,
        message: (error.response.data as { message?: string } | undefined)?.message || `Server error: ${error.response.status}`,
        error: 'SERVER_ERROR'
      };
    }

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return {
        success: false,
        message: 'The database server took too long to answer. It may be busy or starting up, so please try again in a minute.',
        error: 'TIMEOUT'
      };
    }

    if (error.request) {
      return {
        success: false,
        message: "Couldn't reach the database server. Check your connection, or try again in a minute.",
        error: 'NETWORK_ERROR'
      };
    }

    return {
      success: false,
      message: error.message || 'An unexpected error occurred',
      error: 'UNKNOWN_ERROR'
    };
  }

  return {
    success: false,
    message: error instanceof Error ? error.message : 'An unexpected error occurred',
    error: 'UNKNOWN_ERROR'
  };
};
