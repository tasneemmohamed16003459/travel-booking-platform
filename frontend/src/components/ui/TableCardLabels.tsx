'use client';

import { useEffect } from 'react';

/**
 * GEN-17: on phones, every `.table-fit` data table is shown as one card per row (see globals.css).
 * Each card cell shows its column name, which this copies from the table header into a
 * data-label attribute. Mounted once in the root layout, so no table page needs changes, and it
 * re-labels when rows load, page or filter. Rows whose cell count differs from the header
 * (a colSpan "no results" or loading row) are left as they are.
 */
export function TableCardLabels() {
  useEffect(() => {
    let frame = 0;

    const label = () => {
      frame = 0;
      document.querySelectorAll<HTMLTableElement>('table.table-fit').forEach((table) => {
        const headers = Array.from(table.querySelectorAll('thead th'), (th) => th.textContent?.trim() ?? '');
        table.querySelectorAll('tbody tr').forEach((row) => {
          const cells = Array.from(row.children);
          if (cells.length !== headers.length) return;
          cells.forEach((cell, i) => {
            if (cell.getAttribute('data-label') !== headers[i]) cell.setAttribute('data-label', headers[i]);
          });
        });
      });
    };

    label();
    // Only added or removed nodes are watched, so setting data-label above never triggers it again
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(label);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
