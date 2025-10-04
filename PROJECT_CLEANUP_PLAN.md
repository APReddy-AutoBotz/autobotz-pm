# Project Cleanup Plan

## Overview
This project has accumulated many temporary files, fix scripts, and documentation from various implementation phases. This cleanup will organize and remove unnecessary files while preserving essential code and documentation.

## Categories of Files to Clean Up

### 1. **Temporary Fix Scripts** (Root Level) - DELETE
These were one-time fix scripts that are no longer needed:
- `fix-routing-error.js`
- `fix-remaining-issues.js`
- `fix-critical-errors.js`
- `validate-command-palette.js`
- `fix-input-focus-comprehensive.js`
- `fix-remaining-critical-issues.js`
- `restore-broken-files.js`
- `fix-all-syntax-errors.js`
- `fix-templates-critical-errors.js`
- `fix-input-focus-and-errors.js`
- `fix-remaining-errors.js`
- `seed-test-users.js`
- `create-demo-user.js`
- `fix-auth-issues.js`
- `fix-routes-final.js`
- `fix-security-routes.js`
- `test-focus-fix.html`

### 2. **Completion/Status Reports** (Root Level) - ARCHIVE
Move to `docs/implementation-history/`:
- `TASK_*` files (15+ files)
- `*_COMPLETE.md` files
- `*_SUMMARY.md` files
- `*_IMPLEMENTATION.md` files
- `*_FIXES*.md` files
- `*_STATUS*.md` files
- `PHASE_*.md` files

### 3. **Focus Management Duplicates** - CONSOLIDATE
Too many focus-related utilities and tests:
- Keep: Core focus utilities in `apps/web/src/utils/`
- Keep: Essential tests
- Remove: Demo files, duplicate implementations, excessive monitoring

### 4. **Redundant Documentation** - CONSOLIDATE
Multiple README and guide files covering similar topics:
- Consolidate design system docs
- Merge troubleshooting guides
- Remove duplicate implementation summaries

### 5. **Test Utilities** - ORGANIZE
Many test files scattered:
- Keep production test files
- Remove validation scripts that were one-time use
- Consolidate test utilities

### 6. **Scripts Folder** - CLEAN
Many one-time validation and fix scripts:
- Keep: Essential dev scripts (dev-setup, backup, maintenance)
- Remove: One-time validation and fix scripts

## Cleanup Actions

### Phase 1: Delete Temporary Fix Scripts (Root)
```
17 files to delete
```

### Phase 2: Archive Implementation History
```
Create: docs/implementation-history/
Move: 40+ status/completion files
```

### Phase 3: Clean Scripts Folder
```
Keep: 10 essential scripts
Remove: 20+ one-time scripts
```

### Phase 4: Consolidate Focus Management
```
Keep: 5 core utilities
Remove: 15+ duplicate/demo files
```

### Phase 5: Organize Documentation
```
Consolidate: Design system docs
Consolidate: Troubleshooting guides
Remove: Duplicate summaries
```

### Phase 6: Clean Test Files
```
Keep: Production tests
Remove: Validation scripts
Organize: Test utilities
```

## Expected Results

**Before Cleanup:**
- ~800+ files in project
- Cluttered root directory
- Duplicate documentation
- Confusing file organization

**After Cleanup:**
- ~600 files (25% reduction)
- Clean root directory
- Organized documentation
- Clear file structure

## Files to Keep (Essential)

### Core Application
- All `apps/api/src/` production code
- All `apps/web/src/` production code
- All `packages/` code
- Essential tests

### Configuration
- All config files (tsconfig, package.json, etc.)
- Docker files
- CI/CD workflows

### Documentation
- README.md
- docs/ (consolidated)
- .kiro/specs/ (all specs)

### Scripts (Essential Only)
- dev-setup.js
- backup scripts
- maintenance scripts

## Execution Order

1. ✅ Create archive directory
2. ✅ Move implementation history
3. ✅ Delete temporary fix scripts
4. ✅ Clean scripts folder
5. ✅ Consolidate focus management
6. ✅ Organize documentation
7. ✅ Clean test utilities
8. ✅ Create cleanup summary

---

**Status**: Ready to Execute
**Estimated Time**: 15-20 minutes
**Risk Level**: Low (moving to archive, not deleting permanently)
