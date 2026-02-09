import { type Ref } from 'vue'

/**
 * Type for calendar filterOptions function
 * Used to dynamically modify calendar options before displaying the calendar picker
 */
export type CalendarFilterOptions = (
  worksheet: any,
  cell: any,
  x: number,
  y: number,
  value: any,
  config: any,
) => any

/**
 * Validation rule function type
 * @param value - The cell value to validate
 * @param row - The entire row data (optional)
 * @param columnIndex - The column index being validated (optional)
 * @returns A string error message if validation fails, or true/false for pass/fail
 */
export interface ValidationRule {
  (value: any, row?: any, columnIndex?: number): string | boolean
}

/**
 * Configuration for duplicate detection across multiple columns
 * @property keys - Array of column titles to check for duplicates (e.g., ['id', 'email'])
 * @property message - Optional custom error message. Can be a string or a function that receives the duplicate values and affected rows
 * @example
 * {
 *   keys: ['id', 'email'],
 *   message: (values, rows) => `Duplicate found: ID=${values.id}, Email=${values.email} in rows ${rows.join(', ')}`
 * }
 */
export interface DuplicateRule {
  keys: string[]
  message?: string | ((values: Record<string, any>, duplicateRows: number[]) => string)
}

/**
 * Configuration for a spreadsheet column
 * @property title - The column title/name
 * @property rules - Optional array of validation rules to apply to this column
 * @example
 * {
 *   title: 'email',
 *   rules: [
 *     (value) => value.includes('@') || 'Email must contain @',
 *     (value) => value.length >= 5 || 'Email too short'
 *   ]
 * }
 */
export interface ColumnConfig {
  key: string // Unique identifier for the column (stable, not affected by i18n)
  title: string // Display label (can be dynamic/i18n)
  rules?: ValidationRule[]
  [key: string]: any
}

/**
 * Complete validation configuration for the spreadsheet
 * @property columns - Array of column configurations with individual validation rules
 * @property rulesShared - Optional shared validation rules that apply to multiple columns
 * @property duplicateRules - Optional rules to detect duplicate combinations of values across columns
 * @example
 * {
 *   columns: [
 *     { title: 'id', rules: [(v) => !isNaN(v) || 'Must be a number'] },
 *     { title: 'name', rules: [(v) => v.length > 0 || 'Required'] }
 *   ],
 *   rulesShared: [
 *     {
 *       keys: ['id', 'name'],
 *       validator: (v) => !!v || 'Required field',
 *       message: (v, rows, current) => `Empty field in rows: ${rows.join(', ')}`
 *     }
 *   ],
 *   duplicateRules: [
 *     { keys: ['id'], message: 'Duplicate ID detected' }
 *   ]
 * }
 */
export interface ValidationConfig {
  columns: ColumnConfig[]
  rulesShared?: {
    keys: string[]
    validator: ValidationRule
    message?: (value: any, rowsWithError: number[], currentRow: number) => string
  }[]
  duplicateRules?: DuplicateRule[]
}

/**
 * Represents a single validation error
 * @property row - The row index (0-based) where the error occurred
 * @property column - The column name where the error occurred
 * @property message - The error message describing what went wrong
 * @property isDuplicate - Optional flag indicating if this is a duplicate error
 * @property affectedRows - Optional array of all row indexes affected by this error (used for duplicates)
 */
export interface ValidationError {
  row: number
  column: string
  message: string
  isDuplicate?: boolean
  affectedRows?: number[]
}

/**
 * Represents errors grouped by column and message type
 * @property column - The column name where errors occurred
 * @property message - The error message
 * @property rows - Array of all row indexes (0-based) with this error
 * @property isDuplicate - Optional flag indicating if this is a duplicate error
 */
export interface GroupedError {
  column: string
  message: string
  rows: number[]
  isDuplicate?: boolean
}

/**
 * Composable for spreadsheet validation with automatic error detection and visual feedback
 * @param spreadsheetRef - Vue ref containing the jspreadsheet instance
 * @param config - Validation configuration with column rules, shared rules, and duplicate detection
 * @param autoValidate - Optional flag to enable automatic validation on spreadsheet events (default: true). Set to false for manual validation only.
 * @returns Object with validation methods: validate, createEventHandlers, getErrors, hasErrors
 * @example
 * // Automatic validation (default)
 * const { validate, getErrors, hasErrors, createEventHandlers } = useSpreadsheetValidation(
 *   spreadsheet,
 *   { columns: [...], duplicateRules: [...] }
 * );
 *
 * // Manual validation only
 * const { validate, getErrors, hasErrors, createEventHandlers } = useSpreadsheetValidation(
 *   spreadsheet,
 *   { columns: [...], duplicateRules: [...] },
 *   false
 * );
 */
export const useSpreadsheetValidation = (
  spreadsheetRef: Ref<any>,
  config: ValidationConfig,
  autoValidate = true,
) => {
  /**
   * Gets the active worksheet instance from the spreadsheet
   * @returns The worksheet instance or null if not available
   */
  const getWorksheet = () => {
    if (!spreadsheetRef.value?.current) return null
    return spreadsheetRef.value.current[0]
  }

  /**
   * Check if a row is empty (all cells are null/undefined/empty string)
   */
  const _isRowEmpty = (row: any[]): boolean => {
    return row.every((cell) => {
      const value = cell === null || cell === undefined ? '' : String(cell).trim()
      return value === ''
    })
  }

  /**
   * Removes error styling from a specific cell
   * @param colIndex - Column index (0-based)
   * @param rowIndex - Row index (0-based)
   */
  const clearCellError = (colIndex: number, rowIndex: number) => {
    const worksheet = getWorksheet()
    if (!worksheet) return

    const cell = worksheet.getCell(colIndex, rowIndex)
    if (cell) {
      cell.style.border = ''
      cell.title = ''
    }
  }

  /**
   * Applies error styling to a specific cell (red border and tooltip)
   * @param colIndex - Column index (0-based)
   * @param rowIndex - Row index (0-based)
   * @param message - Error message to display in the tooltip
   */
  const setCellError = (colIndex: number, rowIndex: number, message: string) => {
    const worksheet = getWorksheet()
    if (!worksheet) return

    const cell = worksheet.getCell(colIndex, rowIndex)
    if (cell) {
      cell.style.border = '2px solid red'
      cell.title = message
    }
  }

  /**
   * Finds the column index by column key
   * @param key - The column key to search for
   * @returns Column index (0-based) or -1 if not found
   */
  const getColumnIndexByKey = (key: string): number => {
    return config.columns.findIndex((col) => col.key === key)
  }

  /**
   * Runs all validation rules and applies visual feedback to cells with errors
   * Validates: individual column rules, shared rules across columns, and duplicate detection
   * @returns Array of all validation errors found
   */
  const validate = (): ValidationError[] => {
    const worksheet = getWorksheet()
    if (!worksheet) return []

    const data = worksheet.getData()
    const allErrors: ValidationError[] = []

    // Clear all errors
    data.forEach((_: any, rowIndex: number) => {
      config.columns.forEach((_, colIndex) => {
        clearCellError(colIndex, rowIndex)
      })
    })

    // 1. Validate individual column rules
    data.forEach((row: any[], rowIndex: number) => {
      config.columns.forEach((column, colIndex) => {
        if (!column.rules) return

        const value = row[colIndex]
        for (const rule of column.rules) {
          const result = rule(value, row, colIndex)
          if (typeof result === 'string') {
            allErrors.push({
              row: rowIndex,
              column: column.key, // Use key as identifier, not title
              message: result,
            })
            setCellError(colIndex, rowIndex, `⚠️ ${result}\nRow: ${rowIndex + 1}`)
            break // Stop at first failing rule
          }
        }
      })
    })

    // 2. Validate shared rules
    if (config.rulesShared) {
      config.rulesShared.forEach((sharedRule) => {
        // First pass: collect all errors for each column
        const errorsByColumn = new Map<
          number,
          { rowIndex: number; value: any; errorMessage: string }[]
        >()

        sharedRule.keys.forEach((key) => {
          const colIndex = getColumnIndexByKey(key)
          if (colIndex === -1) return

          const errors: { rowIndex: number; value: any; errorMessage: string }[] = []

          data.forEach((row: any[], rowIndex: number) => {
            const value = row[colIndex]
            const result = sharedRule.validator(value, row, colIndex)
            if (typeof result === 'string') {
              errors.push({ rowIndex, value, errorMessage: result })
              allErrors.push({
                row: rowIndex,
                column: key,
                message: result,
              })
            }
          })

          if (errors.length > 0) {
            errorsByColumn.set(colIndex, errors)
          }
        })

        // Second pass: apply errors with information about other affected rows
        errorsByColumn.forEach((errors, colIndex) => {
          const allRowNumbers = errors.map((e) => e.rowIndex)

          errors.forEach(({ rowIndex, value, errorMessage }) => {
            let fullMessage: string

            // Use custom message function if provided
            if (typeof sharedRule.message === 'function') {
              fullMessage = `⚠️ ${sharedRule.message(value, allRowNumbers, rowIndex)}`
            } else {
              // Default message
              fullMessage = `⚠️ ${errorMessage}\nRow: ${rowIndex + 1}`

              if (errors.length > 1) {
                const rowNumbersFormatted = allRowNumbers.map((r) => r + 1).join(', ')
                fullMessage += `\nOther rows with same error: ${rowNumbersFormatted}`
              }
            }

            setCellError(colIndex, rowIndex, fullMessage)
          })
        })
      })
    }

    // 3. Validate duplicates
    if (config.duplicateRules) {
      config.duplicateRules.forEach((duplicateRule) => {
        const columnIndexes = duplicateRule.keys.map((key) => getColumnIndexByKey(key))
        if (columnIndexes.includes(-1)) return

        const groupedRows = new Map<string, number[]>()

        // Agrupar linhas por valores das colunas
        data.forEach((row: any[], rowIndex: number) => {
          const values = columnIndexes.map((idx) => String(row[idx] || '').trim())

          // Ignorar linhas vazias
          if (values.every((v) => !v)) return

          const key = values.join('|')
          if (!groupedRows.has(key)) {
            groupedRows.set(key, [])
          }
          groupedRows.get(key)!.push(rowIndex)
        })

        // Apply error to duplicates
        groupedRows.forEach((rowIndexes, key) => {
          // Only mark as error if there are duplicates (2+ rows)
          if (rowIndexes.length <= 1) return

          const values = key.split('|')
          const valuesObj: Record<string, any> = {}
          duplicateRule.keys.forEach((k, i) => {
            valuesObj[k] = values[i]
          })

          const rowNumbers = rowIndexes.map((r) => r + 1).join(', ')
          const columnNames = duplicateRule.keys.join(' + ')

          // Determine message: custom function, custom string, or default message
          let errorMessage: string

          if (typeof duplicateRule.message === 'function') {
            // Call custom function passing values and duplicate rows
            errorMessage = duplicateRule.message(valuesObj, rowIndexes)
          } else if (typeof duplicateRule.message === 'string') {
            // Use custom string
            errorMessage = duplicateRule.message
          } else {
            // Default message
            errorMessage = `DUPLICATE!\nColumns: ${columnNames}\nValues: ${values.join(' + ')}\nDuplicate rows: ${rowNumbers}`
          }

          rowIndexes.forEach((rowIndex) => {
            columnIndexes.forEach((colIndex) => {
              setCellError(colIndex, rowIndex, `⚠️ ${errorMessage}`)
            })
          })

          // Add only ONE grouped error for all columns involved in the duplicate
          const columnsGrouped = duplicateRule.keys.join(' + ')
          allErrors.push({
            row: rowIndexes[0] || 0, // Use first row as reference
            column: columnsGrouped,
            message: errorMessage,
            isDuplicate: true,
            affectedRows: rowIndexes,
          })
        })
      })
    }

    return allErrors
  }

  /**
   * Creates event handlers for automatic validation on spreadsheet changes
   * Handlers include: onchange, oninsertrow, ondeleterow, onpaste
   * Only triggers validation if autoValidate is enabled
   * @returns Object with event handler functions that trigger validation with appropriate delays
   */
  const createEventHandlers = () => {
    if (!autoValidate) {
      return {
        onchange: () => {},
        oninsertrow: () => {},
        ondeleterow: () => {},
        onpaste: () => {},
      }
    }

    return {
      onchange: () => setTimeout(() => validate(), 200),
      oninsertrow: () => setTimeout(() => validate(), 100),
      ondeleterow: () => setTimeout(() => validate(), 100),
      onpaste: () => setTimeout(() => validate(), 200),
    }
  }

  /**
   * Gets the display title for a column by its key
   * @param key - The column key
   * @returns The column title for display, or the key if not found
   */
  const getColumnTitleByKey = (key: string): string => {
    const column = config.columns.find((col) => col.key === key)
    return column?.title || key
  }

  /**
   * Gets all validation errors grouped by column and message type
   * Useful for displaying a summary of errors to the user
   * @returns Array of grouped errors with affected row numbers
   */
  const getErrors = (): GroupedError[] => {
    const errors = validate()

    // Group errors by column + message
    const groupedErrors = new Map<string, GroupedError>()

    errors.forEach((error) => {
      // For duplicate errors, use the affectedRows directly
      if (error.isDuplicate && error.affectedRows) {
        const key = `${error.column}|${error.message}`
        if (!groupedErrors.has(key)) {
          groupedErrors.set(key, {
            column: getColumnTitleByKey(error.column), // Convert key to title for display
            message: error.message,
            rows: error.affectedRows,
            isDuplicate: true,
          })
        }
      } else {
        // For regular errors, group them
        const key = `${error.column}|${error.message}`

        if (groupedErrors.has(key)) {
          groupedErrors.get(key)!.rows.push(error.row)
        } else {
          groupedErrors.set(key, {
            column: getColumnTitleByKey(error.column), // Convert key to title for display
            message: error.message,
            rows: [error.row],
          })
        }
      }
    })

    return Array.from(groupedErrors.values())
  }

  /**
   * Checks if there are any validation errors in the spreadsheet
   * @returns true if errors exist, false otherwise
   */
  const hasErrors = (): boolean => {
    const errors = validate()
    return errors.length > 0
  }

  /**
   * Gets the total number of rows affected by all errors
   * @returns Total count of rows with errors (sum of all affected rows across all grouped errors)
   */
  const getTotalErrorRows = (): number => {
    const groupedErrors = getErrors()
    return groupedErrors.reduce((sum, error) => sum + error.rows.length, 0)
  }

  /**
   * Gets all data from the spreadsheet
   * @returns Array of rows, where each row is an array of cell values
   */
  const getData = (): any[][] => {
    const worksheet = getWorksheet()
    if (!worksheet) return []
    return worksheet.getData()
  }

  /**
   * Gets all data from the spreadsheet as array of objects
   * Each object has column keys as properties
   * @returns Array of objects, where each object represents a row with key-value pairs
   * @example
   * // Returns: [{ id: "1", first_name: "John", email: "john@example.com", ... }, ...]
   */
  const getDataAsObjects = (): Record<string, any>[] => {
    const data = getData()
    return data.map((row) => {
      const obj: Record<string, any> = {}
      config.columns.forEach((col, index) => {
        obj[col.key] = row[index]
      })
      return obj
    })
  }

  /**
   * Exports spreadsheet data as CSV file or returns CSV string
   * @param filename - Name of the file to download (default: 'export.csv')
   * @param includeHeaders - Whether to include column headers as first row (default: true)
   * @param download - Whether to download the file or return the CSV string (default: true)
   * @returns CSV string if download=false, void otherwise
   * @example
   * exportToCSV('data.csv') // Downloads file with headers
   * exportToCSV('data.csv', false) // Downloads file without headers
   * const csvString = exportToCSV('data.csv', true, false) // Returns CSV string for backend
   */
  const exportToCSV = (
    filename: string = 'export.csv',
    includeHeaders: boolean = true,
    download: boolean = true,
  ): string | void => {
    const data = getData()

    // Build CSV content
    const rows: string[] = []

    // Add headers if requested
    if (includeHeaders) {
      const headers = config.columns.map((col) => col.key)
      rows.push(headers.map(escapeCsvValue).join(','))
    }

    // Add data rows
    data.forEach((row) => {
      const csvRow = row.map(escapeCsvValue).join(',')
      rows.push(csvRow)
    })

    const csvContent = rows.join('\n')

    // Return CSV string if download=false
    if (!download) {
      return csvContent
    }

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)

    link.setAttribute('href', url)
    link.setAttribute('download', filename)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  /**
   * Helper to escape CSV values (handles commas, quotes, newlines)
   */
  const escapeCsvValue = (value: any): string => {
    if (value === null || value === undefined) return ''

    const stringValue = String(value)

    // If value contains comma, quote, or newline, wrap in quotes and escape existing quotes
    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
      return `"${stringValue.replace(/"/g, '""')}"`
    }

    return stringValue
  }

  /**
   * Helper to get column value by key instead of index
   * Useful for accessing column values in validation rules
   * @param rowData - The row data array
   * @param columnKey - The column key to search for
   * @returns The value at the column index, or undefined if not found
   * @example
   * // In a validation rule:
   * const toDate = getColumnValue(rowData, 'to');
   */
  const getColumnValue = (rowData: any[], columnKey: string): any => {
    const columnIndex = config.columns.findIndex((col) => col.key === columnKey)
    return columnIndex !== -1 ? rowData[columnIndex] : undefined
  }

  return {
    validate,
    createEventHandlers,
    getErrors,
    hasErrors,
    getTotalErrorRows,
    getData,
    getDataAsObjects,
    exportToCSV,
    getColumnValue,
  }
}
