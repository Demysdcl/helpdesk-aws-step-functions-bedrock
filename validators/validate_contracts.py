#!/usr/bin/env python3
"""
validators/validate_contracts.py
Usage: python3 validators/validate_contracts.py contracts/helpdesk-ReceberChamado.json
This script validates example_input and example_output against input_schema/output_schema using jsonschema.
"""
import json
import sys
from jsonschema import Draft7Validator, exceptions

if len(sys.argv) < 2:
    print('Usage: python3 validators/validate_contracts.py <contract.json>')
    sys.exit(2)

contract_path = sys.argv[1]
with open(contract_path, 'r', encoding='utf-8') as f:
    contract = json.load(f)

print('Contract:', contract.get('lambda', contract_path))

def validate_schema(schema, instance, name):
    validator = Draft7Validator(schema)
    errors = sorted(validator.iter_errors(instance), key=lambda e: e.path)
    if not errors:
        print(f'- {name}: OK')
    else:
        print(f'- {name}: INVALID')
        for e in errors:
            print('  -', ''.join(map(str, e.path)), e.message)

if 'input_schema' in contract and 'example_input' in contract:
    validate_schema(contract['input_schema'], contract['example_input'], 'example_input')
else:
    print('- example_input or input_schema not found')

if 'output_schema' in contract and 'example_output' in contract:
    validate_schema(contract['output_schema'], contract['example_output'], 'example_output')
else:
    print('- example_output or output_schema not found')
