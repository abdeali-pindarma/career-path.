#!/usr/bin/env node

/**
 * Import exams.json and print an honest summary.
 * Usage (from the project root):  node scripts/validate-exams.js
 */

const fs = require('fs');
const path = require('path');
const ExamData = require('../js/exam-data.js');

const file = path.join(__dirname, '..', 'data', 'exams.json');
let raw;
try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (err) {
    console.error(`Could not read ${file}: ${err.message}`);
    process.exit(1);
}

const { records, summary: s } = ExamData.importExams(raw);

console.log('Exam dataset report');
console.log('-------------------');
console.log(`Entries in file:              ${s.entries}`);
console.log(`Entries imported:             ${s.imported}`);
console.log(`Entries skipped (invalid):    ${s.skipped.length}`);
console.log(`Same-name entries flagged:    ${s.ambiguousGroups} groups, ${s.ambiguousRecords} records`);
console.log(`India-based:                  ${s.indiaCount}`);
console.log(`Outside India or global:      ${s.outsideIndiaCount}`);
console.log('\nBy section:');
Object.entries(s.bySection).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
console.log('\nBy kind (our classification, see js/exam-data.js):');
Object.entries(s.byKind).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
console.log('\nDetails present in the file:');
Object.entries(s.fieldsFound).forEach(([k, v]) => console.log(`  ${k}: ${v} of ${records.length}`));
console.log(`\nNot in the file (shown as "Information not available"):\n  ${s.fieldsMissing.join(', ')}`);

if (s.issues.length) {
    console.log(`\nData notes (${s.issues.length}):`);
    s.issues.slice(0, 10).forEach(i => console.log(`  ${i.entry}: ${i.message}`));
}