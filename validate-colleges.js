#!/usr/bin/env node

/**
 * Import colleges.json and print an honest summary.
 * Usage (from the project root):  node scripts/validate-colleges.js
 * Exits with code 1 only if the file cannot be read or parsed.
 * Data issues are reported, not hidden.
 */

const fs = require('fs');
const path = require('path');
const CollegeData = require('../js/college-data.js');

const file = path.join(__dirname, '..', 'data', 'colleges.json');
let rows;
try {
    rows = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (err) {
    console.error(`Could not read ${file}: ${err.message}`);
    process.exit(1);
}

const { records, summary: s } = CollegeData.importRecords(rows);

console.log('College dataset report');
console.log('----------------------');
console.log(`Rows in file:                 ${s.rawCount}`);
console.log(`Records imported:             ${s.imported}`);
console.log(`Rows skipped (invalid):       ${s.skipped.length}`);
console.log(`Exact duplicate rows removed: ${s.exactDuplicates}`);
console.log(`Ambiguous groups (kept, flagged): ${s.ambiguousGroups} groups, ${s.ambiguousRecords} records`);
console.log(`Institutions (name + state):  ${s.institutions}  (approximate: streams of one college are separate records)`);
console.log(`States and UTs:               ${Object.keys(s.states).length}`);
console.log('\nRecords by stream:');
Object.entries(s.streams).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${k}: ${v}`));

console.log('\nFields in the file (records with a value):');
Object.entries(s.fieldsFound).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
if (s.fieldsMissing.length) {
    console.log(`\nNot in this dataset (shown as "Information not available"):\n  ${s.fieldsMissing.join(', ')}`);
}

console.log('\nMissing values per score or fee field:');
Object.entries(s.missing).forEach(([k, v]) => console.log(`  ${k}: ${v} of ${records.length}`));

if (s.issues.length) {
    console.log(`\nData issues (first ${Math.min(10, s.issues.length)} of ${s.issues.length} shown):`);
    s.issues.slice(0, 10).forEach(i => console.log(`  row ${i.row}: ${i.field} - ${i.message}`));
}