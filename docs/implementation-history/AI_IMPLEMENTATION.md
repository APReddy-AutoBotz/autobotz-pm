# AI Integration Implementation

This document describes the implementation of the optional AI features for AutoBotZ PM.

## Overview

The AI integration is designed to be completely optional and runtime-configurable. When disabled, the system returns 501 (Not Implemented) status codes for AI endpoints, ensuring the application remains fully functional without AI services.

## Architecture

### Core Components

1. **AI Provider Interface** (`src/ai/types.ts`)
   - Defines the contract for all AI implementations
   - Supports spec-to-tasks, email-to-task, and standup synthesis

2. **Provider Factory** (`src/ai/factory.ts`)
   - Creates appropriate AI provider instances based on configuration
   - Handles environment-based feature toggling
   - Supports mock and OpenAI providers

3. **AI Service** (`src/ai/service.ts`)
   - Business logic layer that coordinates between providers
   - Handles response formatting and error management
   - Provides confidence scores and editing capabilities

4. **HTTP Routes** (`src/ai/routes.ts`)
   - Express routes for AI endpoints
   - Request validation using Zod schemas
   - Proper error handling and response formatting

### Providers

#### Mock Provider (`src/ai/providers/mock.ts`)
- Used for testing and when AI is disabled
- Provides predictable, deterministic responses
- Implements basic parsing logic for demonstration

#### OpenAI Provider (`src/ai/providers/openai.ts`)
- Placeholder for real OpenAI integration
- Currently returns mock data with warnings
- Ready for actual API implementation when needed

## API Endpoints

### Environment Control
All AI endpoints check the `ENABLE_AI` environment variable:
- If `ENABLE_AI !== "1"`, returns 501 status
- Otherwise, processes the request normally

### Available Endpoints

#### POST /ai/spec-to-tasks
Converts specification documents into task suggestions.

**Request:**
```json
{
  "specification": "string (1-10000 chars)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "data": [
      {
        "title": "string",
        "description": "string",
        "status": "TODO",
        "priority": "MEDIUM",
        "confidence": 0.8,
        "reasoning": "string"
      }
    ],
    "confidence": 0.8,
    "editable": true,
    "suggestions": ["string"]
  }
}
```

#### POST /ai/email-to-task
Extracts task information from email content.

**Request:**
```json
{
  "emailContent": "string (1-50000 chars)"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "data": {
      "title": "string",
      "description": "string",
      "status": "TODO",
      "priority": "MEDIUM",
      "dueDate": "2024-01-01T00:00:00Z",
      "confidence": 0.75,
      "reasoning": "string"
    },
    "confidence": 0.75,
    "editable": true,
    "suggestions": ["string"]
  }
}
```

#### POST /ai/standup-synth
Generates standup synthesis from recent activities.

**Request:**
```json
{
  "days": 7,
  "includeWeekends": false
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "data": {
      "summary": "string",
      "keyActivities": ["string"],
      "blockers": ["string"],
      "upcomingTasks": ["string"]
    },
    "confidence": 0.85,
    "editable": true,
    "suggestions": ["string"]
  },
  "metadata": {
    "activitiesAnalyzed": 42,
    "dateRange": {
      "start": "2024-01-01T00:00:00Z",
      "end": "2024-01-08T00:00:00Z"
    }
  }
}
```

#### GET /ai/status
Returns AI service status and configuration.

**Response:**
```json
{
  "success": true,
  "data": {
    "enabled": true,
    "provider": "mock",
    "hasApiKey": false,
    "model": "gpt-3.5-turbo"
  }
}
```

## Configuration

### Environment Variables

- `ENABLE_AI`: Set to "1" to enable AI features
- `AI_PROVIDER`: "mock" or "openai" (default: "mock")
- `OPENAI_API_KEY`: API key for OpenAI provider
- `OPENAI_MODEL`: Model to use (default: "gpt-3.5-turbo")

### Example Configuration

```bash
# Enable AI features
ENABLE_AI=1

# Use mock provider (for testing)
AI_PROVIDER=mock

# Use OpenAI provider (requires API key)
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4
```

## Security Considerations

1. **API Key Protection**: OpenAI API keys are never exposed in responses
2. **Organization Scoping**: All AI operations respect organization boundaries
3. **Input Validation**: All requests are validated using Zod schemas
4. **Rate Limiting**: Should be implemented at the reverse proxy level
5. **Audit Logging**: AI operations are logged through the audit system

## Testing

### Test Coverage
- Unit tests for all providers and services
- Integration tests for HTTP endpoints
- Mock provider tests for deterministic behavior
- Environment configuration tests

### Running Tests
```bash
# Run all AI tests
npm test -- src/ai/__tests__/

# Run specific test files
npm test -- src/ai/__tests__/factory.test.ts
npm test -- src/ai/__tests__/service.test.ts
npm test -- src/ai/__tests__/mock-simple.test.ts
```

## Implementation Status

### ✅ Completed
- AI provider interface and factory
- Mock provider with basic functionality
- OpenAI provider placeholder
- HTTP routes with validation
- Environment-based feature toggling
- Comprehensive test suite
- Error handling and response formatting

### 🔄 Future Enhancements
- Complete OpenAI API integration
- Additional AI providers (Claude, Gemini, etc.)
- Caching for AI responses
- Rate limiting per organization
- AI response quality metrics
- Custom prompt templates

## Usage Examples

### Enabling AI Features
```bash
# Set environment variable
export ENABLE_AI=1

# Start the server
npm run dev
```

### Testing AI Endpoints
```bash
# Check AI status
curl http://localhost:3001/ai/status

# Convert specification to tasks
curl -X POST http://localhost:3001/ai/spec-to-tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"specification": "Implement user authentication with JWT tokens"}'

# Convert email to task
curl -X POST http://localhost:3001/ai/email-to-task \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"emailContent": "Subject: Fix critical bug\nThe payment system is down"}'

# Generate standup synthesis
curl -X POST http://localhost:3001/ai/standup-synth \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"days": 7, "includeWeekends": false}'
```

## Error Handling

### AI Disabled (501)
```json
{
  "error": {
    "code": "AI_NOT_ENABLED",
    "message": "AI features are not enabled on this server",
    "timestamp": "2024-01-01T00:00:00Z",
    "requestId": "req_123"
  }
}
```

### Validation Error (400)
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": [
      {
        "code": "too_small",
        "minimum": 1,
        "type": "string",
        "inclusive": true,
        "exact": false,
        "message": "Specification is required",
        "path": ["specification"]
      }
    ],
    "timestamp": "2024-01-01T00:00:00Z",
    "requestId": "req_123"
  }
}
```

### Service Error (500)
```json
{
  "error": {
    "code": "AI_SERVICE_ERROR",
    "message": "Failed to convert specification to tasks",
    "timestamp": "2024-01-01T00:00:00Z",
    "requestId": "req_123"
  }
}
```

This implementation provides a solid foundation for AI features while maintaining system stability and security.