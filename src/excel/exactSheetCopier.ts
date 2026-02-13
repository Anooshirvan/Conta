import ExcelJS from 'exceljs';

/**
 * Creates an EXACT copy of a sheet, preserving everything:
 * - All cells (including empty ones in used range)
 * - All formatting (borders, fills, fonts, alignment, etc.)
 * - All formulas
 * - All merged cells
 * - All row heights and column widths
 * - All styles and number formats
 */
export function copySheetExactly(
  sourceSheet: ExcelJS.Worksheet,
  targetWorkbook: ExcelJS.Workbook,
  targetSheetName: string
): ExcelJS.Worksheet {
  // Remove existing sheet if present
  if (targetWorkbook.getWorksheet(targetSheetName)) {
    targetWorkbook.removeWorksheet(targetSheetName);
  }
  
  // Create new sheet
  const newSheet = targetWorkbook.addWorksheet(targetSheetName);
  
  // Get used range from source sheet
  const dimension = sourceSheet.dimensions;
  
  // Determine the range to copy
  let top = 1, left = 1, bottom = 1, right = 1;
  
  if (dimension) {
    top = dimension.top;
    left = dimension.left;
    bottom = dimension.bottom;
    right = dimension.right;
  } else {
    // If no dimension, find it manually by iterating all rows
    let maxRow = 0;
    let maxCol = 0;
    sourceSheet.eachRow((row, rowNumber) => {
      maxRow = Math.max(maxRow, rowNumber);
      row.eachCell((cell, colNumber) => {
        maxCol = Math.max(maxCol, colNumber);
      });
    });
    bottom = maxRow || 1;
    right = maxCol || 1;
  }
  
  // Also check for cells with formatting outside the used range
  // by checking all rows that have any properties set
  sourceSheet.eachRow((row, rowNumber) => {
    if (rowNumber > bottom) bottom = rowNumber;
    if (row.height || row.style || row.outlineLevel !== undefined) {
      // This row has properties, make sure we copy it
      if (rowNumber > bottom) bottom = rowNumber;
    }
    row.eachCell((cell, colNumber) => {
      if (colNumber > right) right = colNumber;
      // Check if cell has any properties even if empty
      if (cell.style || cell.numFmt || cell.formula) {
        if (colNumber > right) right = colNumber;
      }
    });
  });
  
  // Copy all rows and cells in the determined range
  for (let rowNum = top; rowNum <= bottom; rowNum++) {
    const sourceRow = sourceSheet.getRow(rowNum);
    const newRow = newSheet.getRow(rowNum);
    
    // Copy row properties
    if (sourceRow.height !== undefined) {
      newRow.height = sourceRow.height;
    }
    if (sourceRow.style) {
      newRow.style = JSON.parse(JSON.stringify(sourceRow.style));
    }
    if (sourceRow.outlineLevel !== undefined) {
      newRow.outlineLevel = sourceRow.outlineLevel;
    }
    if (sourceRow.hidden !== undefined) {
      newRow.hidden = sourceRow.hidden;
    }
    
    // Copy all cells in this row (even empty ones)
    for (let colNum = left; colNum <= right; colNum++) {
      const sourceCell = sourceSheet.getCell(rowNum, colNum);
      const newCell = newRow.getCell(colNum);
      
      copyCellExactly(sourceCell, newCell);
    }
  }
  
  // Copy column widths and properties
  sourceSheet.columns.forEach((column, index) => {
    if (column) {
      const newColumn = newSheet.getColumn(index + 1);
      if (column.width !== undefined) {
        newColumn.width = column.width;
      }
      if (column.header !== undefined) {
        newColumn.header = column.header;
      }
      if (column.headerCount !== undefined) {
        newColumn.headerCount = column.headerCount;
      }
      if (column.key !== undefined) {
        newColumn.key = column.key;
      }
      // Copy column style
      if (column.style) {
        newColumn.style = JSON.parse(JSON.stringify(column.style));
      }
    }
  });
  
  // Copy merged cells
  if (sourceSheet.model && sourceSheet.model.merges) {
    for (const merge of sourceSheet.model.merges) {
      try {
        newSheet.mergeCells(
          merge.top,
          merge.left,
          merge.bottom,
          merge.right
        );
      } catch (e) {
        // Skip invalid merges
        console.warn(`Skipping invalid merge: ${JSON.stringify(merge)}`);
      }
    }
  }
  
  // Copy page setup
  if (sourceSheet.pageSetup) {
    newSheet.pageSetup = JSON.parse(JSON.stringify(sourceSheet.pageSetup));
  }
  
  // Copy views
  if (sourceSheet.views) {
    newSheet.views = JSON.parse(JSON.stringify(sourceSheet.views));
  }
  
  return newSheet;
}

/**
 * Copies a cell exactly, preserving all properties
 */
function copyCellExactly(sourceCell: ExcelJS.Cell, targetCell: ExcelJS.Cell): void {
  // Copy value
  if (sourceCell.value !== null && sourceCell.value !== undefined) {
    targetCell.value = sourceCell.value;
  }
  
  // Copy formula (CRITICAL - must preserve formulas)
  if (sourceCell.formula) {
    targetCell.formula = sourceCell.formula;
  }
  
  // Copy number format
  if (sourceCell.numFmt) {
    targetCell.numFmt = sourceCell.numFmt;
  }
  
  // Copy style (comprehensive) - use direct assignment for better preservation
  if (sourceCell.style) {
    try {
      // Try to copy the entire style object
      targetCell.style = JSON.parse(JSON.stringify(sourceCell.style));
    } catch (e) {
      // Fallback: copy individual style properties
      const styleCopy: Partial<ExcelJS.Style> = {};
      
      // Font
      if (sourceCell.font) {
        styleCopy.font = JSON.parse(JSON.stringify(sourceCell.font));
      }
      
      // Alignment
      if (sourceCell.alignment) {
        styleCopy.alignment = JSON.parse(JSON.stringify(sourceCell.alignment));
      }
      
      // Border
      if (sourceCell.border) {
        styleCopy.border = JSON.parse(JSON.stringify(sourceCell.border));
      }
      
      // Fill
      if (sourceCell.fill) {
        styleCopy.fill = JSON.parse(JSON.stringify(sourceCell.fill));
      }
      
      // Protection
      if (sourceCell.protection) {
        styleCopy.protection = JSON.parse(JSON.stringify(sourceCell.protection));
      }
      
      // Apply the style
      targetCell.style = styleCopy;
    }
  }
  
  // Copy comment if exists
  if (sourceCell.note) {
    targetCell.note = sourceCell.note;
  }
  
  // Copy hyperlink if exists
  if (sourceCell.text && sourceCell.text.richText) {
    targetCell.text = JSON.parse(JSON.stringify(sourceCell.text));
  }
  
  // Copy data validation if exists
  if (sourceCell.dataValidation) {
    targetCell.dataValidation = JSON.parse(JSON.stringify(sourceCell.dataValidation));
  }
}

/**
 * Browser-compatible version (same logic, no Node.js dependencies)
 */
export function copySheetExactlyBrowser(
  sourceSheet: ExcelJS.Worksheet,
  targetWorkbook: ExcelJS.Workbook,
  targetSheetName: string
): ExcelJS.Worksheet {
  return copySheetExactly(sourceSheet, targetWorkbook, targetSheetName);
}
