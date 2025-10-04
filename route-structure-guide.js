// Route Structure Validation
// This file documents the correct route structure

/*
CORRECT STRUCTURE:
<Routes>
  {/* Top-level routes (no parent) */}
  <Route path="/" element={<Landing />} />
  <Route path="/login" element={<LoginPage />} />
  <Route path="/register" element={<RegisterPage />} />
  <Route path="/dashboard" element={<Navigate to="/app" replace />} />
  
  {/* App routes with /app parent */}
  <Route path="/app" element={<Layout />}>
    <Route index element={<HomePage />} />           {/* /app */}
    <Route path="projects" element={<ProjectsPage />} />  {/* /app/projects */}
    <Route path="reports" element={<ReportsPage />} />    {/* /app/reports */}
    {/* All child routes are RELATIVE to parent */}
  </Route>
</Routes>

INCORRECT STRUCTURE (causes error):
<Route path="/app" element={<Layout />}>
  <Route path="/dashboard" element={<Navigate />} />  {/* ❌ WRONG - absolute path in nested route */}
</Route>

RULE: Child routes inside a parent route CANNOT start with "/" 
*/