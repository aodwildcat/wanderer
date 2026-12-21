// hpwhs fork: drag-to-resize columns for widget tables, remembered per browser.
//
// usePlainTableColumns: for our own <table> widgets (Thera, Turnur, Map Signatures). Each header
//   cell gets a drag handle on its right edge; double-click a handle to go back to the default widths.
// useDataTableColumns: for Wanderer's PrimeReact tables (Signatures, Structures), using PrimeReact's
//   own resizer and saving the result; double-click a column edge to reset.
import clsx from 'clsx';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DataTableProps, DataTableValueArray } from 'primereact/datatable';

import {
  clampWidth,
  ColumnWidths,
  columnIdOf,
  DEFAULT_COLUMN_WIDTH,
  loadWidths,
  MIN_COLUMN_WIDTH,
  saveWidths,
  sumWidths,
} from './columnWidths';
import './resizableColumns.css';

const useStoredWidths = (tableKey: string) => {
  const [widths, setWidths] = useState<ColumnWidths>(() => loadWidths(tableKey));
  const latest = useRef(widths);
  latest.current = widths;

  const update = useCallback(
    (next: ColumnWidths, persist: boolean) => {
      latest.current = next;
      setWidths(next);
      if (persist) saveWidths(tableKey, next);
    },
    [tableKey],
  );

  return { widths, latest, update };
};

// The click that ends a drag lands on the header cell and would toggle its sort: swallow it.
const swallowNextClick = () => {
  const stop = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
};

export const usePlainTableColumns = (tableKey: string) => {
  const { widths, latest, update } = useStoredWidths(tableKey);
  const tableRef = useRef<HTMLTableElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const fixed = Object.keys(widths).length > 0;

  const startResize = useCallback(
    (key: string, e: ReactPointerEvent<HTMLSpanElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      // Freeze every visible column at its current width so only the dragged one changes.
      const base: ColumnWidths = { ...latest.current };
      tableRef.current?.querySelectorAll<HTMLTableCellElement>('th[data-col]').forEach(th => {
        if (th.dataset.col) base[th.dataset.col] = Math.round(th.getBoundingClientRect().width);
      });
      const startX = e.clientX;
      const startWidth = base[key] ?? DEFAULT_COLUMN_WIDTH;
      update(base, false);
      setActive(key);

      const move = (ev: PointerEvent) =>
        update({ ...latest.current, [key]: clampWidth(startWidth + ev.clientX - startX) }, false);
      const end = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        setActive(null);
        update(latest.current, true);
        swallowNextClick();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    },
    [latest, update],
  );

  const reset = useCallback(() => update({}, true), [update]);

  /** Props for the <table>; pass the ids of the columns currently shown. */
  const tableProps = (visible: string[], className?: string) => ({
    ref: tableRef,
    className: clsx(className, fixed && 'hpwhs-rt-fixed'),
    style: fixed ? ({ width: sumWidths(widths, visible) } as CSSProperties) : undefined,
  });

  /** Props for a header cell; render `handle(key)` inside it. */
  const thProps = (key: string) => ({
    'data-col': key,
    style: {
      position: 'relative',
      ...(fixed ? { width: widths[key] ?? DEFAULT_COLUMN_WIDTH } : {}),
    } as CSSProperties,
  });

  const handle = (key: string) => (
    <span
      className={clsx('hpwhs-col-handle', active === key && 'hpwhs-col-handle--active')}
      title="Drag to resize. Double-click to reset all columns."
      onPointerDown={e => startResize(key, e)}
      onClick={e => e.stopPropagation()}
      onDoubleClick={e => {
        e.stopPropagation();
        reset();
      }}
    />
  );

  return { tableProps, thProps, handle, reset };
};

export const useDataTableColumns = (tableKey: string) => {
  const { widths, latest, update } = useStoredWidths(tableKey);
  // Bumped after each resize so the table re-renders from our saved widths instead of the
  // position-based styles PrimeReact injects while dragging (those go stale when columns hide).
  const [version, setVersion] = useState(0);
  const markerClass = `hpwhs-rt--${tableKey}`;

  const onColumnResizeEnd = useCallback(
    (e: { element: HTMLElement }) => {
      const next: ColumnWidths = { ...latest.current };
      const cells = [e.element, e.element.nextElementSibling as HTMLElement | null];
      cells.forEach(cell => {
        const id = columnIdOf(cell);
        if (cell && id) next[id] = clampWidth(cell.offsetWidth, 16);
      });
      update(next, true);
      setVersion(v => v + 1);
    },
    [latest, update],
  );

  useEffect(() => {
    const onDblClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.p-column-resizer') && target.closest(`.${markerClass}`)) {
        update({}, true);
        setVersion(v => v + 1);
      }
    };
    document.addEventListener('dblclick', onDblClick, true);
    return () => document.removeEventListener('dblclick', onDblClick, true);
  }, [markerClass, update]);

  const tableProps: Pick<
    DataTableProps<DataTableValueArray>,
    'resizableColumns' | 'columnResizeMode' | 'onColumnResizeEnd'
  > = {
    resizableColumns: true,
    columnResizeMode: 'fit',
    onColumnResizeEnd,
  };

  /**
   * Props for a <Column>: its style with any saved width applied, and the marker class that ties
   * the header cell to `id`. Pass `fixed` for icon columns that should never be resized.
   */
  const col = (id: string, style: CSSProperties = {}, fixed = false) => {
    if (fixed) return { style, headerClassName: clsx(`hpwhs-rc--${id}`, 'hpwhs-rc-fixed'), resizeable: false };
    const w = widths[id];
    // A min-width would stop the column (or its neighbour) shrinking during a drag.
    return {
      style: w
        ? { ...style, width: w, maxWidth: w, minWidth: MIN_COLUMN_WIDTH }
        : { ...style, minWidth: MIN_COLUMN_WIDTH },
      headerClassName: `hpwhs-rc--${id}`,
      resizeable: true,
    };
  };

  return { version, tableProps, tableClassName: clsx('hpwhs-rt', markerClass), col };
};
