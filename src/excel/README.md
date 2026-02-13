# Excel Template Filling System

This system fills existing Italian financial statement Excel templates with deterministic financial engine outputs, preserving all formulas and structure.

## Architecture

1. **Discovery** (`discovery.ts`) - Reverse engineers templates to understand structure
2. **Mapping** (`mapping.template.json`) - Maps financial model outputs to template cells
3. **Adapter** (`toTemplateValues.ts`) - Converts engine outputs to template values
4. **Filler** (`filler.ts`) - Safely writes values to Excel without breaking formulas
5. **Exporter** (`exporter.ts`) - Orchestrates the full export process

## Usage

### Running Discovery

```bash
npm run discover
```

This generates:
- `generated/template_blueprint.json` - Machine-readable template structure
- `generated/template_report.md` - Human-readable analysis

### Importing Depreciation Coefficients

```bash
npm run import-coefficients
```

This imports official Italian depreciation coefficients from the template file.

### Running Demo Export

```bash
npm run demo
```

This creates a demo export with 2 scenarios and outputs to `dist/demo.xlsx`.

### Running Tests

```bash
npm test
```

## Key Features

- **Formula Preservation**: Never overwrites formulas unless explicitly allowed
- **Formatting Preservation**: Maintains all cell formatting and merged cells
- **Multi-Scenario Support**: Creates scenario-specific sheets
- **Comparative Analysis**: Automatically generates comparison sheet
- **Type Safety**: Full TypeScript support

## Mapping Structure

The mapping file (`mapping.template.json`) defines how financial model outputs map to Excel cells:

```json
{
  "templateVersion": "v1",
  "workbooks": {
    "workbook.xlsx": {
      "sheets": {
        "Sheet1": {
          "revenue_month_1": {
            "cell": "B12",
            "type": "number",
            "notes": "Revenue for month 1"
          }
        }
      }
    }
  }
}
```

## Safety Features

- Validation before writing to prevent formula overwrites
- Explicit `allowFormulaOverwrite` flag required to overwrite formulas
- Type checking for all mappings
- Error reporting for invalid operations
