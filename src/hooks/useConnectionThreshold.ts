import { useCallback, useRef, useState } from 'react';

export type ConnectionThreshold = 0 | 1 | 2 | 3;

/**
 * Asks the user whether to trim a large detailed graph. The question waits
 * until the detailed graph is on screen (see setGraphVisible), so it never
 * covers the charts that open first.
 */
export function useConnectionThreshold() {
  const resolverRef = useRef<((value: ConnectionThreshold) => void) | null>(null);
  const graphVisibleRef = useRef(false);
  const pendingRef = useRef(false);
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
    if (visible && pendingRef.current) {
      pendingRef.current = false;
      setFilterPromptVisible(true);
    }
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
  };
}
