import { useCallback, useState } from "react";

/**
 * Which week, day, block and exercise sections are collapsed for this visit (FR-019). Held in
 * memory only: never written to the draft, the server, history or storage, and reset on each visit.
 */
export function useCollapsed() {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const isOpen = useCallback((id: string) => !collapsed.has(id), [collapsed]);

  const toggle = useCallback(
    (id: string) =>
      setCollapsed((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );

  return { isOpen, toggle };
}
