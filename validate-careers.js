#!/usr/bin/env node

/**
 * Validate careers.json and print honest counts.
 * Usage (from the project root):  node scripts/validate-careers.js
 * Exits with code 1 if any record is invalid, so it can run in CI.
 */

const fs = require('fs');
const path = require('path');
const CareerValidator = require('../js/career-validator.js');

const TARGET = 1500;
const file = path.join(__dirname, '..', 'data', 'careers.json');

let records;
try {
    records = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (err) {
    console.error(`Could not read ${file}: ${err.message}`);
    process.exit(1);
}

const result = CareerValidator.validate(records);

console.log('Career dataset report');
console.log('---------------------');
console.log(`Records in file:            ${result.total}`);
console.log(`Valid records:              ${result.valid}`);
console.log(`Unique career names:        ${result.uniqueNames}`);
console.log(`Complete profiles:          ${result.complete}`);
console.log(`Draft (not yet reviewed):   ${result.drafts}`);
console.log(`Target:                     ${TARGET}  (${Math.round((result.valid / TARGET) * 100)}% reached)`);
console.log('\nBy category:');
Object.entries(result.categories).sort().forEach(([cat, n]) => console.log(`  ${cat}: ${n}`));

if (result.problems.length) {
    console.log(`\nProblems (${result.problems.length}):`);
    result.problems.forEach(p => console.log(`  - ${p.id}: ${p.message}`));
    process.exit(1);
}

console.log('\nNo problems found.');