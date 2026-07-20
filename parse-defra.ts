import fs from 'fs';
import path from 'path';

const csvFilePath = path.join(process.cwd(), 'defra-2025-flat.csv');
const outFilePath = path.join(process.cwd(), 'defra_seed_factors.json');

// We want a good variety of categories to show off the system.
const relevantLevel1 = [
  "Fuels",
  "UK electricity",
  "Business travel- air",
  "Business travel- land",
  "Freighting goods",
  "Waste disposal",
  "Water supply"
];

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

try {
  const fileContent = fs.readFileSync(csvFilePath, 'utf-8');
  const lines = fileContent.split('\n');

  let headers: string[] | null = null;
  let startParsing = false;
  const results = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const columns = parseCSVLine(line);

    // Look for the header row
    if (!startParsing && columns.includes('Scope') && columns.includes('Level 1')) {
      headers = columns;
      startParsing = true;
      continue;
    }

    if (startParsing && headers) {
      const rowData: Record<string, string> = {};
      headers.forEach((h, index) => {
        if (h) rowData[h] = columns[index] || '';
      });

      const level1 = rowData['Level 1'];
      if (relevantLevel1.includes(level1)) {
        const factorStr = rowData['GHG Conversion Factor 2025'] || rowData['GHG Conversion Factor'] || rowData['GHG Conversion factor 2025'];
        
        // Let's try to grab whatever looks like a conversion factor column if exact name is tricky
        let factor = factorStr;
        if (!factor) {
            // Find a column that contains "Factor"
            const factorKey = headers.find(h => h.toLowerCase().includes('factor'));
            if (factorKey) factor = rowData[factorKey];
        }

        if (factor && !isNaN(Number(factor))) {
          results.push({
            scope: rowData['Scope'],
            level1: rowData['Level 1'],
            level2: rowData['Level 2'],
            level3: rowData['Level 3'],
            level4: rowData['Level 4'],
            columnText: rowData['Column Text'],
            unit: rowData['UOM'],
            ghgUnit: rowData['GHG/Unit'],
            co2eFactor: Number(factor)
          });
        }
      }
    }
  }

  console.log(`Parsed ${results.length} relevant entries.`);
  
  // Save all to a file just to inspect
  fs.writeFileSync(outFilePath, JSON.stringify(results, null, 2));
  console.log(`Saved to ${outFilePath}`);

} catch (err) {
  console.error(err);
}
