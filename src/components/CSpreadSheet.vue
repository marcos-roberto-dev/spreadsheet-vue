<script setup lang="ts">
/**
 * CSpreadSheet Component
 *
 * A wrapper component for jspreadsheet-ce that includes automatic validation
 * with visual error feedback (red borders and tooltips on invalid cells).
 *
 * @component
 * @example
 * ```vue
 * <CSpreadSheet
 *   ref="spreadsheetRef"
 *   :config="validationConfig"
 *   csv="/data.csv"
 *   :search="true"
 * />
 * ```
 *
 * Exposed Methods:
 * - getErrors(): Returns grouped errors with affected rows
 * - hasErrors(): Returns boolean indicating if any errors exist
 * - validate(): Manually triggers validation
 */
import { ref, onMounted } from "vue";
import { Spreadsheet, Worksheet } from "@jspreadsheet-ce/vue";
import jspreadsheet from "jspreadsheet-ce";
import { useSpreadsheetValidation, type ValidationConfig } from "../composables/useSpreadsheetValidation";
import "jsuites/dist/jsuites.css";
import "jspreadsheet-ce/dist/jspreadsheet.css";

/**
 * Component props
 * @property config - Validation configuration with column rules and duplicate detection
 * @property csv - Optional path to CSV file to load
 * @property data - Optional initial data array
 * @property search - Enable search functionality (default: true)
 * @property minSpareRows - Minimum number of spare rows to show (default: 0)
 * @property lazyLoading - Enable lazy loading for large datasets (default: false)
 * @property loadingSpin - Show loading spinner (default: false)
 * @property autoValidate - Enable automatic validation on spreadsheet events (default: true). Set to false for manual validation only.
 * @property autoSnapshot - Automatically save snapshot on mount for diff tracking (default: true). Set to false to manually control when to save snapshots.
 * @property dictionary - Optional i18n dictionary for jspreadsheet translations
 */
interface Props {
  config: ValidationConfig;
  csv?: string;
  data?: any[][];
  search?: boolean;
  minSpareRows?: number;
  lazyLoading?: boolean;
  loadingSpin?: boolean;
  autoValidate?: boolean;
  autoSnapshot?: boolean;
  dictionary?: Record<string, string>;
}

const props = withDefaults(defineProps<Props>(), {
  search: true,
  minSpareRows: 0,
  lazyLoading: false,
  loadingSpin: false,
  autoValidate: true,
  autoSnapshot: true,
});

const spreadsheet = ref<any>(null);

// Setup validation
const { validate, createEventHandlers, getErrors, hasErrors, getTotalErrorRows, getData } = useSpreadsheetValidation(
  spreadsheet,
  props.config,
  props.autoValidate
);

const eventHandlers = createEventHandlers();

onMounted(() => {
  // Apply i18n dictionary if provided
  if (props.dictionary && Object.keys(props.dictionary).length > 0) {
    if (jspreadsheet?.setDictionary) {
      jspreadsheet.setDictionary(props.dictionary);
    }
  }

  setTimeout(() => {
    // Add red asterisks to required fields in HEADER ONLY
    if (spreadsheet.value?.current?.[0]) {
      const worksheet = spreadsheet.value.current[0];

      // Get all header cells directly from jspreadsheet API
      const headers = worksheet.headers;

      if (headers) {
        props.config.columns.forEach((col: any, index: number) => {
          if (col.required) {
            const headerCell = headers[index];

            if (headerCell && headerCell.textContent) {
              // Clear and rebuild the header content to avoid duplication
              const originalText = headerCell.textContent.replace(/\s*\(\*\)/, '');
              headerCell.textContent = originalText + ' (';

              // Add red asterisk
              const asterisk = document.createElement('span');
              asterisk.style.color = 'red';
              asterisk.style.fontWeight = 'bold';
              asterisk.textContent = '*';
              headerCell.appendChild(asterisk);

              // Add closing parenthesis
              const closeParen = document.createTextNode(')');
              headerCell.appendChild(closeParen);
            }
          }
        });
      }
    }

    // Run validation if autoValidate is enabled
    if (props.autoValidate) {
      validate();
    }
  }, 500);
});

// Expose methods to parent
defineExpose({
  getErrors,
  hasErrors,
  validate,
  getTotalErrorRows,
  getData,
});
</script>

<template>
  <Spreadsheet ref="spreadsheet" v-bind="eventHandlers">
    <Worksheet :csv="csv" :data="data" :columns="config.columns" :minSpareRows="minSpareRows" :search="search"
      :lazyLoading="lazyLoading" :loadingSpin="loadingSpin" />
  </Spreadsheet>
</template>

<style scoped></style>
