
// Simple syntax validation
const files = [
  'apps/web/src/pages/AnalyticsPage.tsx',
  'apps/web/src/pages/LoginPage.tsx', 
  'apps/web/src/pages/MonitoringPage.tsx',
  'apps/web/src/pages/TemplatesPage.tsx'
];

console.log('🔍 Validating syntax...');
files.forEach(file => {
  try {
    const content = require('fs').readFileSync(file, 'utf8');
    
    // Basic checks
    const openBraces = (content.match(/{/g) || []).length;
    const closeBraces = (content.match(/}/g) || []).length;
    const openParens = (content.match(/\(/g) || []).length;
    const closeParens = (content.match(/\)/g) || []).length;
    
    console.log(`${file}: Braces ${openBraces}/${closeBraces}, Parens ${openParens}/${closeParens}`);
    
    if (Math.abs(openBraces - closeBraces) > 2) {
      console.log(`  ⚠️  Potential brace mismatch in ${file}`);
    }
    
  } catch (err) {
    console.log(`  ❌ Error reading ${file}: ${err.message}`);
  }
});
