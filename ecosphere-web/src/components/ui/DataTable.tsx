import React, { useState } from 'react';
import { Search, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Skeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (item: T) => React.ReactNode;
  sortable?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  isLoading?: boolean;
  searchable?: boolean;
  searchKey?: keyof T;
  searchPlaceholder?: string;
  emptyStateTitle?: string;
  emptyStateDescription?: string;
  emptyStateActionLabel?: string;
  onEmptyStateAction?: () => void;
  itemsPerPage?: number;
}

export function DataTable<T>({
  data,
  columns,
  isLoading = false,
  searchable = false,
  searchKey,
  searchPlaceholder = "Search...",
  emptyStateTitle = "No data found",
  emptyStateDescription = "Get started by adding some records.",
  emptyStateActionLabel,
  onEmptyStateAction,
  itemsPerPage = 10,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: keyof T; direction: 'asc' | 'desc' } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // 1. Filter
  const filteredData = React.useMemo(() => {
    if (!searchable || !searchKey || !searchTerm) return data;
    return data.filter((item) => {
      const val = item[searchKey];
      if (typeof val === 'string') {
        return val.toLowerCase().includes(searchTerm.toLowerCase());
      }
      return false;
    });
  }, [data, searchable, searchKey, searchTerm]);

  // 2. Sort
  const sortedData = React.useMemo(() => {
    let sortableItems = [...filteredData];
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        
        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return sortableItems;
  }, [filteredData, sortConfig]);

  // 3. Paginate
  const totalPages = Math.ceil(sortedData.length / itemsPerPage);
  const currentData = sortedData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const requestSort = (key: keyof T) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {searchable && <Skeleton className="h-10 w-64" />}
        <div className="bg-white rounded-2xl border border-surface-sunken overflow-hidden">
          <div className="flex flex-col gap-2 p-4">
            <Skeleton type="table-row" />
            <Skeleton type="table-row" />
            <Skeleton type="table-row" />
            <Skeleton type="table-row" />
          </div>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState 
        title={emptyStateTitle}
        description={emptyStateDescription}
        actionLabel={emptyStateActionLabel}
        onAction={onEmptyStateAction}
      />
    );
  }

  return (
    <div className="space-y-4 w-full">
      {searchable && (
        <div className="relative w-full max-w-sm">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-ink-muted" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-2 border border-surface-sunken rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-forest-500 focus:border-forest-500 bg-white"
            placeholder={searchPlaceholder}
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
      )}

      <div className="bg-white rounded-2xl border border-surface-sunken overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-sunken">
            <thead className="bg-canvas">
              <tr>
                {columns.map((col, idx) => (
                  <th
                    key={idx}
                    scope="col"
                    className={`px-6 py-3 text-left text-[11px] font-bold text-ink-muted uppercase tracking-wider ${col.sortable ? 'cursor-pointer hover:bg-surface-sunken/50' : ''}`}
                    onClick={() => col.sortable && col.accessorKey ? requestSort(col.accessorKey) : undefined}
                  >
                    <div className="flex items-center gap-1">
                      {col.header}
                      {col.sortable && col.accessorKey && (
                        <div className="flex flex-col opacity-40">
                          <ChevronUp className={`h-2.5 w-2.5 -mb-1 ${sortConfig?.key === col.accessorKey && sortConfig.direction === 'asc' ? 'text-forest-500 opacity-100' : ''}`} />
                          <ChevronDown className={`h-2.5 w-2.5 ${sortConfig?.key === col.accessorKey && sortConfig.direction === 'desc' ? 'text-forest-500 opacity-100' : ''}`} />
                        </div>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-surface-sunken">
              {currentData.length > 0 ? currentData.map((item, rowIndex) => (
                <tr key={rowIndex} className="hover:bg-canvas/50 transition-colors">
                  {columns.map((col, colIndex) => (
                    <td key={colIndex} className="px-6 py-4 whitespace-nowrap text-sm text-ink font-medium">
                      {col.cell ? col.cell(item) : (col.accessorKey ? (item[col.accessorKey] as React.ReactNode) : null)}
                    </td>
                  ))}
                </tr>
              )) : (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-8 text-center text-sm text-ink-muted">
                    No results found for "{searchTerm}"
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-ink-muted font-medium">
            Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, sortedData.length)} of {sortedData.length} entries
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-surface-sunken bg-white text-ink-muted hover:bg-canvas disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-ink px-2">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-surface-sunken bg-white text-ink-muted hover:bg-canvas disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
