"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Heart } from "lucide-react";

export function MoodLetter({ receipt, sender, children }: { receipt: string; sender: string; children: ReactNode }) {
  const letter = useRef<HTMLDetailsElement>(null);
  const storageKey = `niwa:opened-letter:${receipt}`;
  useEffect(() => {
    try { if (letter.current) letter.current.open = localStorage.getItem(storageKey) === "1"; } catch { /* Reading still works without storage. */ }
  }, [storageKey]);
  return <details ref={letter} className="mood-letter" onToggle={event => {
    if (event.currentTarget.open) {
      try { localStorage.setItem(storageKey, "1"); } catch { /* Keep the current open state. */ }
    }
  }}>
    <summary>
      <span className="letter-envelope" aria-hidden="true"><i className="letter-flap" /><Heart className="letter-seal" size={18} fill="currentColor" /></span>
      <span><strong>{sender} 回应了你今天的心情</strong><small className="letter-closed-label">拆开回信</small><small className="letter-open-label">收好回信</small></span>
    </summary>
    <div className="letter-sheet">{children}</div>
  </details>;
}
