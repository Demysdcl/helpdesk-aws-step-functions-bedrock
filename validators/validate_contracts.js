#!/usr/bin/env node
// validators/validate_contracts.js
// Usage: node validators/validate_contracts.js <contract.json>
// The script will validate example_input and example_output against input_schema/output_schema

const fs = require('fs');
const path = require('path');
const Ajv = require('ajv').default;
const addFormats = require('ajv-formats').default;

if (process.argv.length < 3) {
  console.error('Usage: node validators/validate_contracts.js <contract.json>');
  process.exit(2);
}

const contractPath = process.argv[2];
const raw = fs.readFileSync(contractPath, 'utf8');
const contract = JSON.parse(raw);

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

function validate(schema, data) {
  const validate = ajv.compile(schema);
  const valid = validate(data);
  return { valid, errors: validate.errors };
}

console.log('Contract:', contract.lambda || contractPath);

if (contract.input_schema && contract.example_input) {
  const res = validate(contract.input_schema, contract.example_input);
  if (res.valid) console.log('- example_input: OK');
  else console.error('- example_input: INVALID', res.errors);
} else {
  console.log('- example_input or input_schema not found in contract');
}

if (contract.output_schema && contract.example_output) {
  const res = validate(contract.output_schema, contract.example_output);
  if (res.valid) console.log('- example_output: OK');
  else console.error('- example_output: INVALID', res.errors);
} else {
  console.log('- example_output or output_schema not found in contract');
}
