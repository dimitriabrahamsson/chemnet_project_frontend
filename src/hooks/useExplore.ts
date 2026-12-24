import { useEffect, useRef, useState } from 'react';
import { exploreApi, type ExploreItem, type ExploreKind, type ExploreResponse, type ExploreView, type IndustryFilter } from '@/services/api';
import type { ConnectionItem } from '@/utils/parseConnections';
import { ALL_CHEMICALS, resolveChemicalGroup } from '@/constants/chemicalGroups';

export interface ExploreFilters {
  view: ExploreView;
  industry: IndustryFilter;
  yearFrom?: number;
  yearTo?: number;
  group: string;
  funderType: string;
}

export interface ExploreTarget {
  name: string;
  inchikey?: string;
  person?: number;
}

/** Chart items from the explore API, with each item's industry ties. */
export function exploreItemsToConnections(items: ExploreItem[] | undefined): ConnectionItem[] {
  return (items || []).map((item) => {
    const both = Math.max(0, item.industry_funded + item.industry_authored - item.industry_any);
    return {
      name: item.name,
      category: item.category,
      count: item.studies,
      ties: { both, funded: item.industry_funded - both, authored: item.industry_authored - both },
    };
  });
}

/** Reads the view and filters from a page's URL (?view=&ties=&from=&to=&group=&funder_type=). */
export function filtersFromUrl(params: URLSearchParams, views: ExploreView[], defaultView: ExploreView): ExploreFilters {
  const view = params.get('view') as ExploreView | null;
  const ties = params.get('ties');
  const year = (key: string) => {
    const value = Number(params.get(key));
    return Number.isInteger(value) && value > 1900 ? value : undefined;
  };
  return {
    view: view && views.includes(view) ? view : defaultView,
    industry: ties === 'highlight' || ties === 'only' ? ties : 'all',
    yearFrom: year('from'),
    yearTo: year('to'),
    group: resolveChemicalGroup(params.get('group')),
    funderType: params.get('funder_type') || 'all',
  };
}

/** URL values for the view and filters (defaults left out). */
export function filtersToUrl(filters: ExploreFilters, defaultView: ExploreView) {
  return {
    view: filters.view === defaultView ? undefined : filters.view,
    ties: filters.industry === 'all' ? undefined : filters.industry,
    from: filters.yearFrom ? String(filters.yearFrom) : undefined,
    to: filters.yearTo ? String(filters.yearTo) : undefined,
    group: filters.view === 'chemicals' && filters.group !== ALL_CHEMICALS ? filters.group : undefined,
    funder_type: filters.funderType !== 'all' ? filters.funderType : undefined,
  };
}

/**
 * The charted view of a search: what to list from the searched name's
 * studies, narrowed by the filters. Reloads whenever the target or a filter
 * changes, so changes apply at once.
 */
export function useExplore(kind: ExploreKind, target: ExploreTarget | null, filters: ExploreFilters) {
  const [data, setData] = useState<ExploreResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const requestRef = useRef(0);

  const { view, industry, yearFrom, yearTo, group, funderType } = filters;
  const name = target?.name;
  const inchikey = target?.inchikey;
  const person = target?.person;

  useEffect(() => {
    if (!name) {
      setData(null);
      return;
    }
    const request = ++requestRef.current;
    setIsLoading(true);
    exploreApi
      .get({ kind, name, inchikey, person, view, industry, yearFrom, yearTo, group: view === 'chemicals' ? group : undefined, funderType })
      .then((result) => {
        if (request !== requestRef.current) return;
        setData(result);
      })
      .finally(() => {
        if (request === requestRef.current) setIsLoading(false);
      });
  }, [kind, name, inchikey, person, view, industry, yearFrom, yearTo, group, funderType, reloadKey]);

  return { data, isLoading, reload: () => setReloadKey((value) => value + 1) };
}
