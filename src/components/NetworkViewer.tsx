'use client';

import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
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
          <h3 className="font-medium text-gray-700">Network Visualization (<span className="font-bold text-black">Scroll Within Graph Window to See More</span>)</h3>
          {iframeUrl && (
            <div className="flex gap-2">
              <button
                onClick={() => window.open(fullIframeUrl, '_blank')}
                className="flex items-center gap-1 px-3 py-1 text-sm text-blue-600 hover:text-blue-800 transition-colors"
              >
                <ExternalLink size={16} />
                Open in new tab
              </button>
              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 hover:text-gray-800 transition-colors"
              >
                {isFullscreen ? '📱 Normal' : '🖥️ Fullscreen'}
              </button>
            </div>
          )}
        </div>
        
        <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-white' : 'relative'}`}>
          {isFullscreen && (iframeUrl || graphHtml) && (
            <div className="flex justify-between items-center p-4 border-b border-gray-300 bg-gray-50">
              <h3 className="font-medium text-gray-700">Network Visualization - Fullscreen</h3>
              <button
                onClick={() => setIsFullscreen(false)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
              >
                ✕ Close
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
      {title && (
        <h2 className="text-2xl font-bold text-gray-800">{title}</h2>
      )}
      
      {chartItems ? (
        <ResultCharts
          items={chartItems}
          centerLabel={centerLabel || ''}
          itemNoun={itemNoun}
          linkFor={linkFor}
          detailedGraph={graphView}
          onDetailedVisibleChange={onDetailedVisibleChange}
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