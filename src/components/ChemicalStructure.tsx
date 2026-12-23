'use client';

import { useEffect, useRef, useState } from 'react';

/** Atom colours in the site palette: ink for carbon, muted tones for heteroatoms. */
const ATLAS_THEME = {
  FOREGROUND: '#14213D',
  BACKGROUND: '#FFFFFF',
  C: '#14213D',
  O: '#B5483A',
  N: '#2F5D8C',
  F: '#0F6E6E',
  CL: '#0F6E6E',
  BR: '#8C5A2B',
  I: '#6B4C9A',
  P: '#8C5A2B',
  S: '#A07A1C',
  B: '#8C5A2B',
  SI: '#8C5A2B',
  H: '#6B6E78',
};

const OPTIONS = {
  width: 320,
  height: 240,
  bondThickness: 1.1,
  bondLength: 26,
  padding: 18,
  fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
  fontSizeLarge: 10,
  fontSizeSmall: 6,
  compactDrawing: false,
  explicitHydrogens: true,
  themes: { atlas: ATLAS_THEME },
};

type Props = {
  smiles: string;
  name: string;
  /** Called when the SMILES cannot be drawn. */
  onError?: () => void;
};

/** A 2D structure drawn in the browser from SMILES, in the site's colours. */
export default function ChemicalStructure({ smiles, name, onError }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    const svg = svgRef.current;
    if (!svg || !smiles) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    import('smiles-drawer')
      .then((module) => {
        if (cancelled) return;
        const SmilesDrawer = module.default;
        const drawer = new SmilesDrawer.SvgDrawer(OPTIONS);
        SmilesDrawer.parse(
          smiles,
          (tree: unknown) => {
            if (cancelled) return;
            try {
              drawer.draw(tree, svg, 'atlas');
            } catch {
              setFailed(true);
              onError?.();
            }
          },
          () => {
            if (cancelled) return;
            setFailed(true);
            onError?.();
          }
        );
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          onError?.();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [smiles, onError]);

  if (failed) return null;
  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label={`Structure of ${name}`}
      data-smiles={smiles}
      className="w-full h-auto max-h-64"
      viewBox={`0 0 ${OPTIONS.width} ${OPTIONS.height}`}
    />
  );
}
