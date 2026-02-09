import type { ColumnConfig } from './useSpreadsheetValidation'

/**
 * Formats row indexes (0-based) to user-friendly row numbers (1-based) as a comma-separated string
 * @param rowIndexes - Array of row indexes (0-based)
 * @returns Comma-separated string of row numbers (1-based), e.g., "1, 5, 12"
 * @example
 * formatRowNumbers([0, 4, 11]) // returns "1, 5, 12"
 * formatRowNumbers([2]) // returns "3"
 */
export const formatRowNumbers = (rowIndexes: number[]): string => {
  return rowIndexes.map((index) => index + 1).join(', ')
}

/**
 * Compares two calendar dates in jspreadsheet format (YYYY-MM-DD HH:MM:SS)
 * @param date1 - First date string in format 'YYYY-MM-DD HH:MM:SS' or 'YYYY-MM-DD'
 * @param date2 - Second date string in format 'YYYY-MM-DD HH:MM:SS' or 'YYYY-MM-DD'
 * @returns negative number if date1 < date2, 0 if equal, positive number if date1 > date2
 * @example
 * compareCalendarDates('2026-02-01 00:00:00', '2026-02-09 00:00:00') // returns negative (date1 is earlier)
 * compareCalendarDates('2026-02-09', '2026-02-01') // returns positive (date1 is later)
 */
export const compareCalendarDates = (date1: string, date2: string): number => {
  if (!date1 || !date2) return 0

  const date1Only = date1.split(' ')[0] // Extract YYYY-MM-DD
  const date2Only = date2.split(' ')[0]

  if (!date1Only || !date2Only) return 0

  const date1Parts = date1Only.split('-').map(Number)
  const date2Parts = date2Only.split('-').map(Number)

  const year1 = date1Parts[0] ?? 0
  const month1 = date1Parts[1] ?? 0
  const day1 = date1Parts[2] ?? 0

  const year2 = date2Parts[0] ?? 0
  const month2 = date2Parts[1] ?? 0
  const day2 = date2Parts[2] ?? 0

  const num1 = year1 * 10000 + month1 * 100 + day1
  const num2 = year2 * 10000 + month2 * 100 + day2

  return num1 - num2
}

/**
 * Creates a helper function to get column value by key
 * Use this in validation rules to access other column values
 * @param columns - Array of column configurations
 * @returns Function that takes rowData and columnKey and returns the value
 * @example
 * const getColumnValue = createColumnValueGetter(config.columns);
 * const toDate = getColumnValue(rowData, 'to');
 */
export const createColumnValueGetter = (columns: ColumnConfig[]) => {
  return (rowData: any[], columnKey: string): any => {
    const columnIndex = columns.findIndex((col) => col.key === columnKey)
    return columnIndex !== -1 ? rowData[columnIndex] : undefined
  }
}
