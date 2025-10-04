# AutoBotZ PM - Comprehensive Testing Suite

This directory contains the complete testing infrastructure for AutoBotZ PM, implementing comprehensive end-to-end testing, security validation, performance testing, and OpenAPI compliance verification.

## Test Structure

```
tests/
├── e2e/                          # End-to-end tests
│   ├── scenarios/                # Test scenarios
│   │   ├── complete-workflow.test.ts    # Full user workflows
│   │   ├── security.test.ts             # Security testing
│   │   ├── performance.test.ts          # Performance testing
│   │   ├── openapi-validation.test.ts   # API compliance
│   │   └── user-scenarios.test.ts       # User story scenarios
│   ├── data/                     # Test data and scenarios
│   │   └── test-scenarios.ts     # Predefined test scenarios
│   ├── setup.ts                  # E2E test setup
│   ├── global-setup.ts           # Global test configuration
│   └── vitest.config.ts          # E2E test configuration
├── integration/                  # Integration tests
│   ├── api-integration.test.ts   # API integration tests
│   └── vitest.config.ts          # Integration test configuration
├── security/                     # Security audit tests
│   └── security-audit.test.ts    # Security validation
├── results/                      # Test results and reports
├── run-all-tests.ts             # Comprehensive test runner
└── README.md                    # This file
```

## Test Categories

### 1. End-to-End Tests (`tests/e2e/`)

Complete user workflow testing covering all features:

- **Complete Workflow Tests**: Full user journeys from registration to task management
- **Security Tests**: Authentication, authorization, input validation, and data isolation
- **Performance Tests**: Large dataset handling, concurrent users, memory usage
- **OpenAPI Validation**: API specification compliance and response validation
- **User Scenarios**: Real-world usage patterns with predefined test data

### 2. Integration Tests (`tests/integration/`)

API integration testing focusing on:

- Health check integration
- Authentication flow integration
- CRUD operations with database
- File upload/download workflows
- Data export/import functionality
- API token authentication

### 3. Security Audit Tests (`tests/security/`)

Comprehensive security validation:

- Dependency vulnerability scanning
- Code security pattern analysis
- Environment security configuration
- Database security (parameterized queries)
- File upload security
- API security headers
- Logging and monitoring security

### 4. Performance Tests

Large-scale performance validation:

- 1000+ task creation and querying
- Pagination performance with large datasets
- Complex filtering with diverse data
- Concurrent user simulation (20+ users)
- Memory usage monitoring
- Database query optimization

## Test Data Scenarios

### Small Team Scenario
- 3 users (1 admin, 2 members)
- 2 projects with multiple boards
- 5 tasks with comments and custom fields
- Realistic small team workflow

### Enterprise Scenario
- 15 users across different roles
- 8 projects with complex structure
- 500+ tasks with relationships
- Large-scale enterprise workflow

### AI Integration Scenario
- AI-focused testing environment
- API token authentication
- AI endpoint testing (with fallbacks)
- AI-generated content validation

## Running Tests

### Individual Test Suites

```bash
# Unit tests (all workspaces)
npm run test:unit

# Integration tests
npm run test:integration

# End-to-end tests
npm run test:e2e

# Security audit
npm run test:security

# Performance tests
npm run test:performance

# OpenAPI validation
npm run test:openapi

# User scenarios
npm run test:scenarios
```

### Comprehensive Test Suite

```bash
# Run all tests with detailed reporting
npm run test:all
```

This command runs:
1. API Unit Tests
2. Web Unit Tests
3. Package Unit Tests
4. Integration Tests
5. End-to-End Tests
6. Security Audit Tests
7. Performance Tests
8. OpenAPI Validation Tests
9. TypeScript Type Checking
10. ESLint Code Quality
11. Prettier Code Formatting

## Test Configuration

### Environment Variables

Tests use the following environment variables:

```bash
NODE_ENV=test
DATABASE_URL=file:./test.db
JWT_SECRET=test-secret-key
PORT=3001
UPLOAD_DIR=./data/test-uploads
ENABLE_AI=false  # Default for consistent testing
```

### Test Database

Each test suite uses isolated test databases:
- E2E tests: `test-e2e.db`
- Integration tests: `test-integration.db`
- Unit tests: In-memory SQLite

### Test Timeouts

- Unit tests: 5 seconds
- Integration tests: 30 seconds
- E2E tests: 60 seconds
- Performance tests: Up to 60 seconds

## Test Reports

Test results are saved to `tests/results/`:

- `test-report.json`: Comprehensive test summary
- `e2e-results.json`: E2E test detailed results
- `integration-results.json`: Integration test results
- Coverage reports in HTML format

## Security Testing

### Automated Security Checks

1. **Dependency Vulnerabilities**: npm audit for high/critical issues
2. **Code Patterns**: Hardcoded secrets, weak crypto, SQL injection
3. **Authentication**: JWT handling, password hashing, token validation
4. **Authorization**: Organization data isolation, role-based access
5. **Input Validation**: XSS prevention, file upload security
6. **Infrastructure**: Docker security, CORS configuration

### Manual Security Testing

The security test suite also validates:
- Rate limiting effectiveness
- API token permission enforcement
- Cross-organization data access prevention
- File upload vulnerability prevention

## Performance Testing

### Load Testing Scenarios

1. **Large Dataset Performance**:
   - 1000 task creation and querying
   - Complex filtering with large datasets
   - Pagination performance validation

2. **Concurrent User Testing**:
   - 20 concurrent users
   - 5 requests per user simultaneously
   - Response time validation

3. **Memory Usage Testing**:
   - Bulk operations monitoring
   - Memory leak detection
   - Garbage collection verification

### Performance Benchmarks

- Task listing: < 5 seconds for 1000 tasks
- Filtered queries: < 2 seconds
- Pagination: < 1 second per page
- Concurrent requests: < 30 seconds total
- Memory growth: < 100MB during bulk operations

## OpenAPI Validation

### Specification Compliance

1. **Structure Validation**: OpenAPI 3.1 compliance
2. **Endpoint Coverage**: All required endpoints defined
3. **Schema Validation**: Complete data model schemas
4. **Response Validation**: Actual responses match schemas
5. **Security Schemes**: JWT and API token authentication
6. **Parameter Validation**: Path, query, and body parameters

### API Coverage

The test suite validates all major API endpoints:
- Authentication (login, register, refresh)
- Organizations (CRUD, member management)
- Projects and Boards (CRUD, relationships)
- Tasks (CRUD, assignments, custom fields)
- Comments and Collaboration
- File Attachments
- Admin Features (API tokens, reports)
- AI Integration (when enabled)

## Continuous Integration

### CI/CD Integration

The test suite is designed for CI/CD pipelines:

```yaml
# Example GitHub Actions workflow
- name: Run Comprehensive Tests
  run: npm run test:all
  
- name: Upload Test Results
  uses: actions/upload-artifact@v3
  with:
    name: test-results
    path: tests/results/
```

### Test Parallelization

Tests are configured for parallel execution where possible:
- Unit tests: Parallel by default
- Integration tests: Single fork for database consistency
- E2E tests: Single fork for server consistency

## Troubleshooting

### Common Issues

1. **Database Connection Errors**:
   - Ensure Prisma client is generated
   - Check DATABASE_URL environment variable

2. **Port Conflicts**:
   - Tests use port 3001 by default
   - Ensure port is available or change in config

3. **File Upload Errors**:
   - Check upload directory permissions
   - Ensure sufficient disk space

4. **Memory Issues**:
   - Increase Node.js memory limit: `--max-old-space-size=4096`
   - Run tests in smaller batches

### Debug Mode

Enable verbose logging:

```bash
DEBUG=* npm run test:e2e
```

### Test Data Cleanup

Tests automatically clean up:
- Test databases are recreated for each run
- Upload directories are cleared
- Temporary files are removed

## Contributing

When adding new tests:

1. Follow existing test patterns and structure
2. Use appropriate test categories (unit/integration/e2e)
3. Include both positive and negative test cases
4. Add performance considerations for large datasets
5. Update this README with new test scenarios
6. Ensure tests are deterministic and isolated

## Metrics and Reporting

The comprehensive test suite provides:

- **Test Coverage**: Statement, branch, function, and line coverage
- **Performance Metrics**: Response times, memory usage, throughput
- **Security Metrics**: Vulnerability counts, compliance scores
- **Quality Metrics**: Code quality, formatting, type safety

All metrics are included in the final test report for continuous monitoring and improvement.