import * as XLSX from "xlsx";

export function downloadExcelSheet(
  rows: Record<string, unknown>[],
  fileName: string,
  sheetName = "Data"
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`);
}
