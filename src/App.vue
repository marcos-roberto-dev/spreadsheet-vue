<script setup lang="ts">
import { ref } from "vue";
import CSpreadSheet from "./components/CSpreadSheet.vue";
import type { ValidationConfig } from "./composables/useSpreadsheetValidation";
import { compareCalendarDates, formatRowNumbers, createColumnValueGetter } from "./composables/spreadsheet-helpers";

const spreadsheetRef = ref<InstanceType<typeof CSpreadSheet> | null>(null);

// ==================== SPREADSHEET CONFIGURATION ====================
const spreadsheetConfig: ValidationConfig = {
  columns: [
    {
      key: "id",
      title: "id",
      required: true,
      rules: [
        (value: string) => !isNaN(Number(value)) || "ID must be a number",
      ],
    },
    {
      key: "first_name",
      title: "First Name", // Now you can change this dynamically with i18n without breaking validation
      required: true,
      rules: [
        (value: string) => value.length <= 50 || "First name must be less than 50 characters",
      ],
    },
    {
      key: "last_name",
      title: "last_name",
      rules: [
        (value: string) => value.length <= 50 || "Last name must be less than 50 characters",
      ],
    },
    {
      key: "email",
      title: "email",
      rules: [
        (value: string) => !value || value.includes('@') || "Email must contain @",
        (value: string) => !value || value.length >= 5 || "Email must be at least 5 characters",
      ],
    },
    { key: "gender", title: "gender" },
    { key: "ip_address", title: "ip_address" },
    {
      key: "country",
      title: "country",
      // required: true,
      type: "dropdown",
      source: ["Canada", "Brasil", "USA"],
      width: 120,
      // rules: [
      //   (value: string) => !!value || "Please select a country"
      // ]
    },
    {
      key: "from",
      type: 'calendar',
      title: 'From',
      options: { format: 'DD/MM/YYYY' },

      width: '150px',
      rules: [
        (value: string, rowData: any[]) => {
          const toDate = getColumnValue(rowData, 'to');
          if (!value || !toDate) return true;

          return compareCalendarDates(value, toDate) <= 0 || "'From' date must be before or equal to 'To' date";
        },
      ]
    },
    {
      key: "to",
      type: 'calendar',
      title: 'To',
      options: { format: 'DD/MM/YYYY' },

      width: '150px',
      rules: [
        (value: string, rowData: any[]) => {
          const fromDate = getColumnValue(rowData, 'from');
          if (!value || !fromDate) return true;

          return compareCalendarDates(value, fromDate) >= 0 || "'To' date must be after or equal to 'From' date";
        },
      ]
    },
    {
      key: "automatic",
      type: 'checkbox',
      title: 'Automatic',
      width: '100px'
    },
  ],

  // Shared rules applied to multiple columns
  rulesShared: [
    {
      keys: ["id", "first_name"],
      validator: (value: any) => {
        return !!value || "This field is required";
      },
      // Optional: Custom message function
      message: (value: any, rowsWithError: number[], currentRow: number) => {
        return `REQUIRED FIELD!
Current row: ${currentRow + 1}
Value: ${value || '(empty)'}
All rows with this error: ${formatRowNumbers(rowsWithError)}`;
      },
    },
  ],

  // Duplicate validation rules
  duplicateRules: [
    {
      keys: ["id", "first_name"],
      message: (values: Record<string, any>, duplicateRows: number[]) => {
        return `DUPLICATE!
Columns: id + first_name
ID: ${values.id}
Name: ${values.first_name}
Duplicate rows: ${formatRowNumbers(duplicateRows)}`;
      },
    },
  ],
};

// Create helper to access column values in validation rules
const getColumnValue = createColumnValueGetter(spreadsheetConfig.columns);

// ==================== VALIDATION & SUBMIT ====================
const handleSubmit = () => {
  if (!spreadsheetRef.value) return;

  // Manually trigger validation before checking errors
  spreadsheetRef.value.validate();

  const currentErrors = spreadsheetRef.value.getErrors();

  if (currentErrors.length === 0) {
    alert('✅ No errors! Data is valid and ready to submit.');
    console.log('Submitting data (array format)...', spreadsheetRef.value.getData());
    console.log('Submitting data (object format)...', spreadsheetRef.value.getDataAsObjects());
  } else {
    console.table(currentErrors);
  }
};

const handleExport = () => {
  if (!spreadsheetRef.value) return;
  spreadsheetRef.value.exportToCSV('data-export.csv');
};

const handleSendToBackend = () => {
  if (!spreadsheetRef.value) return;

  // Get CSV string without downloading
  const csvString = spreadsheetRef.value.exportToCSV('data.csv', true, false);

  console.log('CSV string for backend:', csvString);

  // Example: Send to backend
  // fetch('/api/upload-csv', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'text/csv' },
  //   body: csvString
  // })
};

// ==================== I18N DICTIONARY (OPTIONAL) ====================
// Configure jspreadsheet translations for Portuguese
const i18nDictionary: Record<string, string> = {
  // Context menu
  'Rename this worksheet': 'Renomear worksheet',
  'Delete this worksheet': 'Apagar worksheet',
  'Are you sure?': 'Tem certeza?',
  'Rename this cell': 'Renomear essa célula',
  'Cut': 'Cortar',
  'Copy': 'Copiar',
  'Paste': 'Colar',
  'Insert a new column before': 'Inserir uma coluna antes',
  'Insert a new column after': 'Inserir uma coluna depois',
  'Delete selected columns': 'Apagar colunas selecionadas',
  'Rename this column': 'Renomear essa coluna',
  'Create a new row': 'Criar uma nova linha',
  'Order ascending': 'Ordenar ascendente',
  'Order descending': 'Ordenar descendente',
  'Insert a new row before': 'Inserir uma linha antes',
  'Insert a new row after': 'Inserir uma nova linha depois',
  'Delete selected rows': 'Apagar linhas selecionadas',
  'Edit notes': 'Editar notas',
  'Add notes': 'Adicionar notas',
  'Notes': 'Notas',
  'Clear notes': 'Apagar notas',
  'Save as': 'Salvar como',
  'About': 'Sobre',

  // Calendar specific entries
  'Jan': 'Jan',
  'Feb': 'Fev',
  'Mar': 'Mar',
  'Apr': 'Abr',
  'May': 'Mai',
  'Jun': 'Jun',
  'June': 'Junho',
  'July': 'Julho',
  'August': 'Agosto',
  'September': 'Setembro',
  'October': 'Outubro',
  'November': 'Novembro',
  'December': 'Dezembro',
  'Sunday': 'Domingo',
  'Monday': 'Segunda',
  'Tuesday': 'Terça',
  'Wednesday': 'Quarta',
  'Thursday': 'Quinta',
  'Friday': 'Sexta',
  'Saturday': 'Sábado',
  'Done': 'Feito',
  'Reset': 'Limpar',
  'Update': 'Atualizar',
};


</script>

<template>
  <div class="app-container">
    <div class="header">
      <h1>CSpreadSheet</h1>
      <div class="button-group">
        <button @click="handleExport" class="export-button">
          Export CSV
        </button>
        <button @click="handleSubmit" class="submit-button">
          Submit Data
        </button>
      </div>
    </div>

    <CSpreadSheet ref="spreadsheetRef" :config="spreadsheetConfig" :dictionary="i18nDictionary" csv="/demo.csv"
      :search="true" :auto-validate="true" :full-width="true" />
  </div>
</template>

<style scoped>
.app-container {
  padding: 20px;
  width: 100%;
  box-sizing: border-box;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.header h1 {
  margin: 0;
  font-size: 24px;
  color: #333;
}

.button-group {
  display: flex;
  gap: 12px;
}

.export-button {
  padding: 12px 24px;
  background-color: #2196F3;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.export-button:hover {
  background-color: #1976D2;
}

.export-button:active {
  background-color: #0d47a1;
}

.submit-button {
  padding: 12px 24px;
  background-color: #4CAF50;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.submit-button:hover {
  background-color: #45a049;
}

.submit-button:active {
  background-color: #3d8b40;
}
</style>
