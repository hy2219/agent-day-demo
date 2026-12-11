import { ArchiveX } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../utils/cn';

import { TablePagination, TablePaginationProps } from './pagination';

const TableElement = React.forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement>
>(({ className, ...props }, ref) => (
  <div className="relative w-full overflow-auto">
    <table
      ref={ref}
      className={cn('w-full caption-bottom text-sm', className)}
      {...props}
    />
  </div>
));
TableElement.displayName = 'Table';

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead ref={ref} className={cn('[&_tr]:border-b', className)} {...props} />
));
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={cn('[&_tr:last-child]:border-0', className)}
    {...props}
  />
));
TableBody.displayName = 'TableBody';

const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn(
      'border-t bg-muted/50 font-medium [&>tr]:last:border-b-0',
      className,
    )}
    {...props}
  />
));
TableFooter.displayName = 'TableFooter';

const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn(
      'border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted',
      className,
    )}
    {...props}
  />
));
TableRow.displayName = 'TableRow';

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      'h-10 px-2 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
      className,
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      'p-2 align-middle [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
      className,
    )}
    {...props}
  />
));
TableCell.displayName = 'TableCell';

const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption
    ref={ref}
    className={cn('mt-4 text-sm text-muted-foreground', className)}
    {...props}
  />
));
TableCaption.displayName = 'TableCaption';

export {
  TableElement,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
};

type TableColumn<Entry> = {
  title: string;
  field: keyof Entry;
  Cell?({ entry }: { entry: Entry }): React.ReactElement;
};

export type TableProps<Entry> = {
  data: Entry[];
  columns: TableColumn<Entry>[];
  pagination?: TablePaginationProps;
  getRowClassName?: (entry: Entry) => string | undefined;
  onRowClick?: (entry: Entry) => void;
  isRowInteractive?: (entry: Entry) => boolean;
  getRowAriaLabel?: (entry: Entry) => string | undefined;
  emptyMessage?: React.ReactNode;
};

export const Table = <Entry extends { id: string }>({
  data,
  columns,
  pagination,
  getRowClassName,
  onRowClick,
  isRowInteractive,
  getRowAriaLabel,
  emptyMessage = 'No Entries Found',
}: TableProps<Entry>) => {
  if (!data.length) {
    return (
      <div className="flex h-80 flex-col items-center justify-center bg-background text-muted-foreground">
        <ArchiveX className="size-16" />
        <h4>{emptyMessage}</h4>
      </div>
    );
  }
  return (
    <>
      <TableElement>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.title}>
                {column.title}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((entry) => {
            const interactive = isRowInteractive?.(entry) ?? false;
            const activate = (element: HTMLElement) => {
              if (!interactive) return;

              element.focus();
              onRowClick?.(entry);
            };

            return (
              <TableRow
                key={entry.id}
                className={getRowClassName?.(entry)}
                tabIndex={interactive ? 0 : undefined}
                aria-label={
                  interactive ? getRowAriaLabel?.(entry) : undefined
                }
                onClick={
                  interactive
                    ? (event) => {
                        const nestedControl = (
                          event.target as HTMLElement
                        ).closest(
                          'a,button,input,select,textarea,[role="button"],[tabindex]:not(tr)',
                        );

                        if (nestedControl) return;
                        activate(event.currentTarget);
                      }
                    : undefined
                }
                onKeyDown={
                  interactive
                    ? (event) => {
                        const nestedControl = (
                          event.target as HTMLElement
                        ).closest(
                          'a,button,input,select,textarea,[role="button"],[tabindex]:not(tr)',
                        );

                        if (
                          nestedControl ||
                          (event.key !== 'Enter' && event.key !== ' ')
                        ) {
                          return;
                        }
                        event.preventDefault();
                        activate(event.currentTarget);
                      }
                    : undefined
                }
              >
                {columns.map(({ Cell, field, title }) => (
                  <TableCell key={title}>
                    {Cell ? <Cell entry={entry} /> : `${entry[field]}`}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </TableElement>

      {pagination && <TablePagination {...pagination} />}
    </>
  );
};
