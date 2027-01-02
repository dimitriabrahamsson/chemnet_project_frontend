'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, X } from 'lucide-react';
import ConnectionsDetails from './ConnectionsDetails';
import ResultCharts from './ResultCharts';
import type { ConnectionItem } from '@/utils/parseConnections';
import { API_BASE_URL, type ConnectionsMap } from '@/services/api';

interface NetworkViewerProps {
  iframeUrl?: string;
  graphHtml?: string | null;
  connections?: ConnectionsMap;
  title?: string;
  isGraphLoading?: boolean;
  /** When given, show the ranked chart, flow and network views, with the graph below as a tab. */
  chartItems?: ConnectionItem[];
  centerLabel?: string;
  itemNoun?: string;
  linkFor?: (item: ConnectionItem) => string | undefined;
  /** Told whether the detailed graph is on screen. */
  onDetailedVisibleChange?: (visible: boolean) => void;
  highlightTies?: boolean;
  rankedTitle?: string;
  rankedNote?: string;
  /** Shown above the chart tabs (e.g. how many studies the filters keep). */
  summary?: React.ReactNode;
  /** Small teal label above the card, used when a profile above already names what was searched. */
  kicker?: string;
  /** How many items the view has in all, when the chart lists only the top ones. */
  totalItems?: number;
}

export default function NetworkViewer({
  iframeUrl,
  graphHtml,
  connections,
  title,
  isGraphLoading = false,
  chartItems,
  centerLabel,
  itemNoun = 'connections',
  linkFor,
  onDetailedVisibleChange,
  highlightTies,
  rankedTitle,
  rankedNote,
  summary,
  kicker,
  totalItems,
}: NetworkViewerProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const showsGraphDirectly = !chartItems;

  // Without the chart tabs the graph is always on screen.
  useEffect(() => {
    if (showsGraphDirectly) onDetailedVisibleChange?.(true);
  }, [showsGraphDirectly, onDetailedVisibleChange]);

  if (!iframeUrl && !graphHtml && !connections && !isGraphLoading) {
    return null;
  }

  const baseUrl = API_BASE_URL.replace(/\/api\/?$/, '');
  const fullIframeUrl = iframeUrl ? `${baseUrl}${iframeUrl}` : '';
  const iframeSrcProps = graphHtml ? { srcDoc: graphHtml } : iframeUrl ? { src: fullIframeUrl } : {};

  const graphView = (
      <div className="border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm">
        <div className="flex justify-between items-center p-3 bg-gray-50 border-b border-gray-300">
          <p className="text-sm text-ink-soft"><span className="font-semibold text-ink">Detailed graph.</span> Scroll inside the graph to see more.</p>
          {iframeUrl && (
            <div className="flex gap-2">
              <button
                onClick={() => window.open(fullIframeUrl, '_blank')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-ink bg-white border border-gray-300 rounded-md hover:border-ink hover:bg-paper-dark transition-colors"
              >
                <ExternalLink size={15} aria-hidden="true" />
                Open in new tab
              </button>
              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-ink bg-white border border-gray-300 rounded-md hover:border-ink hover:bg-paper-dark transition-colors"
              >
                {isFullscreen ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
                {isFullscreen ? 'Exit full screen' : 'Full screen'}
              </button>
            </div>
          )}
        </div>
        
        <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-white' : 'relative'}`}>
          {isFullscreen && (iframeUrl || graphHtml) && (
            <div className="flex justify-between items-center p-4 border-b border-gray-300 bg-gray-50">
              <p className="font-semibold text-ink">Detailed graph</p>
              <button
                onClick={() => setIsFullscreen(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-ink bg-white border border-gray-300 rounded-md hover:border-ink hover:bg-paper-dark transition-colors"
              >
                <X size={15} aria-hidden="true" />
                Close
              </button>
            </div>
          )}
          
          {iframeUrl || graphHtml ? (
            <iframe
              {...iframeSrcProps}
              className={`w-full border-0 ${isFullscreen ? 'h-[calc(100vh-80px)]' : 'h-200'}`}
              title="Network Visualization"
              allow="fullscreen"
            />
          ) : (
            <div className="flex h-96 items-center justify-center bg-gray-50 text-gray-600">
              {isGraphLoading ? (
                <div className="flex items-center gap-3">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent"></div>
                  <span>Loading graph...</span>
                </div>
              ) : (
                <span>Graph not available.</span>
              )}
            </div>
          )}
        </div>
      </div>
  );

  return (
    <div className="w-full space-y-6">
      {(kicker || title) && (
        <div>
          {kicker && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.1em] text-accent">{kicker}</p>}
          {title && <h2 className="font-display text-2xl text-ink">{title}</h2>}
        </div>
      )}
      
      {summary}

      {chartItems ? (
        <ResultCharts
          items={chartItems}
          centerLabel={centerLabel || ''}
          itemNoun={itemNoun}
          linkFor={linkFor}
          detailedGraph={graphView}
          onDetailedVisibleChange={onDetailedVisibleChange}
          highlightTies={highlightTies}
          rankedTitle={rankedTitle}
          rankedNote={rankedNote}
          totalItems={totalItems}
        />
      ) : (
        graphView
      )}

      {/* Connections Details */}
      {connections && (
        <ConnectionsDetails connections={connections} />
      )}
    </div>
  );
}