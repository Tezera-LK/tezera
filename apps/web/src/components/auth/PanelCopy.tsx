// ─────────────────────────────────────────────────────────────
// PANEL COPY: lets a form change the brand panel's wording
// File: src/components/auth/PanelCopy.tsx
//
// The brand panel is drawn by the layout, the form by the page, so they
// can't pass props to each other. The attendee setup form has three steps,
// and each step has its own panel wording (C04, C18, C19). The form calls
// useScreenPanelCopy(copy) and the panel shows that copy instead.
//
//   <PanelCopyProvider> (in the layout) holds the wording, or null
//   useScreenPanelCopy(copy)  a form sets it while it's on screen
//   usePanelCopyOverride()    BrandPanel reads it
// ─────────────────────────────────────────────────────────────

"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type PanelText = { title: string; text: string };

type PanelCopyState = {
  copy: PanelText | null;
  setCopy: (copy: PanelText | null) => void;
};

const PanelCopyContext = createContext<PanelCopyState>({ copy: null, setCopy: () => {} });

export function PanelCopyProvider({ children }: { children: React.ReactNode }) {
  const [copy, setCopy] = useState<PanelText | null>(null);
  return <PanelCopyContext.Provider value={{ copy, setCopy }}>{children}</PanelCopyContext.Provider>;
}

export function usePanelCopyOverride(): PanelText | null {
  return useContext(PanelCopyContext).copy;
}

// Show `copy` on the panel while the calling component is on screen.
// Title and text are the effect's inputs (not the object), so a new object
// with the same words doesn't set it again.
export function useScreenPanelCopy(copy: PanelText) {
  const { setCopy } = useContext(PanelCopyContext);
  const { title, text } = copy;
  useEffect(() => {
    setCopy({ title, text });
    return () => setCopy(null);
  }, [setCopy, title, text]);
}
