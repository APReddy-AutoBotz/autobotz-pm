# Scripts Documentation

## scan-dynamic-keys.ts

A TypeScript script that scans React/JSX files for problematic dynamic key usage that can cause focus loss and component remounting issues.

### Purpose

This script helps identify and prevent focus-related issues by detecting:
- Components using array indices as keys (`key={index}`, `key={i}`, `key={idx}`)
- Components using dynamic values as keys (`key={item.value}`, `key={data.value}`)

### Usage

```bash
# Scan the default src directory
npm run scan:dynamic-keys

# Scan a specific directory
npm run scan:dynamic-keys:src
npm run scan:dynamic-keys:all

# Or run directly with tsx
npx tsx scripts/scan-dynamic-keys.ts [path] [options]
```

### Options

- `--no-fail`: Don't exit with error code on violations (useful for reporting only)
- `--verbose`: Show detailed scanning progress
- `--help`, `-h`: Show help message

### Examples

```bash
# Scan with verbose output
npx tsx scripts/scan-dynamic-keys.ts --verbose

# Scan without failing CI (report only)
npx tsx scripts/scan-dynamic-keys.ts --no-fail

# Scan specific directory
npx tsx scripts/scan-dynamic-keys.ts ./apps/web/src
```

### Integration

The script is integrated into the CI pipeline via the `ci:checks` npm script and will fail the build if violations are found.

### Common Violations and Fixes

#### ❌ Array Index Keys
```jsx
// Bad - causes remounting and focus loss
{items.map((item, index) => (
  <input key={index} value={item.value} />
))}
```

#### ✅ Stable Keys
```jsx
// Good - uses stable unique identifier
{items.map((item) => (
  <input key={item.id} value={item.value} />
))}

// Or remove key if not needed
{items.map((item) => (
  <input value={item.value} />
))}
```

#### ❌ Dynamic Value Keys
```jsx
// Bad - value can change causing remounting
<Component key={item.value} data={item} />
```

#### ✅ Stable Composite Keys
```jsx
// Good - uses stable properties
<Component key={`${item.type}-${item.id}`} data={item} />
```

### Output

The script generates a detailed report showing:
- Total files scanned
- Number of violations found
- File locations with line/column numbers
- Context and suggestions for each violation
- Remediation guide with examples

### Exit Codes

- `0`: Success (no violations found)
- `1`: Violations found (fails CI unless `--no-fail` is used)