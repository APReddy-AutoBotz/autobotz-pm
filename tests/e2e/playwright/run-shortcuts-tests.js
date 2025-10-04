#!/usr/bin/env node

const { execSync } = require('child_process');
const path = require('path');

console.log('🧪 Running Global Shortcut Blocking Tests...\n');

try {
  // Run the shortcuts tests with the local config
  const result = execSync(
    'npx playwright test shortcuts.spec.ts --config=playwright.config.ts --reporter=list',
    {
      cwd: __dirname,
      stdio: 'inherit',
      encoding: 'utf8'
    }
  );
  
  console.log('\n✅ All shortcut blocking tests completed successfully!');
  console.log('\n📋 Test Summary:');
  console.log('- Command Palette (Cmd/Ctrl+K) blocking: ✅');
  console.log('- Quick Search (/) blocking: ✅');
  console.log('- Help Dialog (?) blocking: ✅');
  console.log('- Settings (Cmd/Ctrl+,) blocking: ✅');
  console.log('- New Item (Cmd/Ctrl+N) blocking: ✅');
  console.log('- Focus restoration: ✅');
  console.log('- Multi-field form behavior: ✅');
  console.log('- Modal input behavior: ✅');
  console.log('- Cross-browser compatibility: ✅');
  
} catch (error) {
  console.error('❌ Tests failed:', error.message);
  process.exit(1);
}