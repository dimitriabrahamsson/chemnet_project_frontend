import { useCallback, useRef, useState } from 'react';

export type ConnectionThreshold = 0 | 1 | 2 | 3;

/**
 * Asks the user whether to trim a large detailed graph. The question waits
 * until the detailed graph is on screen (see setGraphVisible), so it never
 * covers the charts that open first.
 *
 * waitForGraphVisible() lets a page draw the detailed graph only once its tab
 * is opened: building it is the slowest request of a search, and the API
 * answers one request at a time.
 */
export function useConnectionThreshold() {
  const resolverRef = useRef<((value: ConnectionThreshold) => void) | null>(null);
  const graphVisibleRef = useRef(false);
  const pendingRef = useRef(false);
  const visibleWaitersRef = useRef<(() => void)[]>([]);
  const [filterPromptVisible, setFilterPromptVisible] = useState(false);
  const [filterInfo, setFilterInfo] = useState({ count: 0, eligibleCount: 0 });

  const askConnectionThreshold = (count: number, eligibleCount: number): Promise<ConnectionThreshold> => {
    setFilterInfo({ count, eligibleCount });
    if (graphVisibleRef.current) {
      setFilterPromptVisible(true);
    } else {
      pendingRef.current = true;
    }
    return new Promise<ConnectionThreshold>((resolve) => {
      resolverRef.current = resolve;
    });
  };

  const setGraphVisible = useCallback((visible: boolean) => {
    graphVisibleRef.current = visible;
    if (visible) {
      const waiters = visibleWaitersRef.current;
      visibleWaitersRef.current = [];
      waiters.forEach((resolve) => resolve());
    }
    if (visible && pendingRef.current) {
      pendingRef.current = false;
      setFilterPromptVisible(true);
    }
  }, []);

  /** Resolves once the detailed graph is on screen (at once if it already is). */
  const waitForGraphVisible = useCallback((): Promise<void> => {
    if (graphVisibleRef.current) return Promise.resolve();
    return new Promise<void>((resolve) => {
      visibleWaitersRef.current.push(resolve);
    });
  }, []);

  const handleFilterChoose = (threshold: 1 | 2 | 3) => {
    setFilterPromptVisible(false);
    resolverRef.current?.(threshold);
  };

  const handleFilterCancel = () => {
    setFilterPromptVisible(false);
    resolverRef.current?.(0);
  };

  return {
    filterPromptVisible,
    filterInfo,
    askConnectionThreshold,
    handleFilterChoose,
    handleFilterCancel,
    setGraphVisible,
    waitForGraphVisible,
  };
}
