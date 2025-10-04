# Design Document

## Overview

AutoBotZ PM is designed as the ultimate business professional's platform - combining advanced Kanban project management with AI-powered document generation capabilities. This production-ready monorepo serves Product Managers, Project Managers, Business Analysts, Process Analysts, and Solution Architects with a unified workspace for both project execution and professional documentation.

**Core Value Proposition:**
- **Document Generation Studio**: Transform meeting transcripts into professional PDD, BRD, and PRD documents
- **Intelligent Kanban**: Advanced project management with process visualization and analytics
- **AI-Powered Insights**: Predictive analytics, smart task creation, and automated documentation
- **Professional Templates**: Role-based, customizable templates with corporate branding
- **Seamless Integration**: Documents automatically generate actionable tasks in Kanban boards

The system uses a multi-tenant architecture where all data is scoped by organization ID, ensuring complete data isolation between tenants while maintaining a single application instance.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend (apps/web)"
        A[React + Vite App]
        B[Tailwind UI]
        C[React Router]
    end
    
    subgraph "Backend (apps/api)"
        D[Express Server]
        E[JWT Auth Middleware]
        F[OpenAPI Routes]
        G[Multer File Upload]
    end
    
    subgraph "Shared Packages"
        H[packages/ui]
        I[packages/types]
        J[packages/db]
    end
    
    subgraph "Data Layer"
        K[SQLite/PostgreSQL]
        L[Local File Storage]
    end
    
    subgraph "Infrastructure"
        M[Docker Containers]
        N[Docker Compose]
    end
    
    A --> D
    D --> K
    D --> L
    A --> H
    D --> I
    D --> J
    J --> K
    
    M --> A
    M --> D
    N --> M
```

### Monorepo Structure

```
autobotz-pm/
├── apps/
│   ├── web/                 # React frontend
│   └── api/                 # Express backend
├── packages/
│   ├── db/                  # Prisma schema & client
│   ├── ui/                  # Shared UI components
│   └── types/               # Shared TypeScript types
├── data/
│   └── storage/             # Local file uploads
├── infra/
│   └── docker/              # Docker configuration
└── scripts/
    └── seed.ts              # Database seeding
```

## Components and Interfaces

### Frontend Components (apps/web)

#### Core Pages
- **AuthPage**: Login/register forms with JWT token management
- **DashboardPage**: Unified workspace with quick access to documents, projects, and AI insights
- **DocumentStudioPage**: Meeting transcript upload, AI-powered document generation (PDD/BRD/PRD)
- **ProjectsPage**: Project listing with advanced filtering and template-based creation
- **BoardPage**: Enhanced Kanban with multiple view types (Kanban, Process Flow, Timeline, Swimlanes)
- **TaskDrawer**: Rich task details with document linking, effort tracking, and collaboration tools
- **TemplatesPage**: Professional document templates with branding customization
- **AnalyticsPage**: Process efficiency, predictive insights, and performance dashboards
- **AdminPage**: Organization management, member roles, API tokens, and template governance
- **ReportsPage**: Advanced reporting with document generation metrics and project health
- **SettingsPage**: User preferences, role-based configurations, and AI settings

#### Shared UI Components (packages/ui)
- **Button**: Primary, secondary, and icon button variants with AutoBotZ color scheme
- **Modal**: Overlay dialogs for confirmations and forms
- **Drawer**: Slide-out panels for task details and filters
- **Form**: Form components with validation and error handling
- **DataTable**: Sortable, filterable table for reports and lists
- **FileUpload**: Drag-and-drop file upload with progress indicators and transcript parsing
- **DocumentEditor**: Rich text editor with collaborative features and template integration
- **KanbanBoard**: Advanced drag-and-drop with swimlanes, process flows, and analytics
- **TemplateBuilder**: Visual template designer with branding controls
- **ProcessFlowDiagram**: Interactive process visualization with bottleneck identification
- **AIInsightPanel**: Smart suggestions, predictive analytics, and automated recommendations
- **ColorThemeProvider**: Consistent color theming based on AutoBotZ brand palette

### Backend API Structure (apps/api)

#### Authentication Layer
```typescript
interface AuthMiddleware {
  verifyJWT(token: string): Promise<UserPayload>
  requireAuth(req: Request, res: Response, next: NextFunction): void
  requireOrgAccess(req: Request, res: Response, next: NextFunction): void
}
```

#### Core API Routes
- **Auth Routes**: `/auth/login`, `/auth/register`, `/auth/refresh`
- **Organization Routes**: `/orgs`, `/orgs/:id/members`, `/orgs/:id/roles`
- **Project Routes**: `/projects`, `/projects/:id/boards`
- **Board Routes**: `/boards/:id/lists`, `/boards/:id/tasks`, `/boards/:id/analytics`
- **Task Routes**: `/tasks`, `/tasks/:id/comments`, `/tasks/:id/attachments`, `/tasks/:id/effort`
- **Document Routes**: `/documents`, `/documents/:id/generate`, `/documents/:id/export`
- **Template Routes**: `/templates`, `/templates/:id/customize`, `/templates/:id/versions`
- **Transcript Routes**: `/transcripts/upload`, `/transcripts/:id/parse`, `/transcripts/:id/extract`
- **File Routes**: `/files/upload`, `/files/:id/download` (with signed URLs)
- **Admin Routes**: `/admin/tokens`, `/admin/audit-logs`, `/admin/templates`
- **Analytics Routes**: `/analytics/process-flow`, `/analytics/efficiency`, `/analytics/predictions`
- **Report Routes**: `/reports/overdue`, `/reports/weekly`, `/reports/blocked`, `/reports/documents`
- **AI Routes**: `/ai/spec-to-tasks`, `/ai/email-to-task`, `/ai/standup-synth`, `/ai/document-generate`, `/ai/insights`

#### Request/Response Validation
All API endpoints use Zod schemas for request validation and response serialization, automatically generated from OpenAPI specifications.

## Data Models

### Database Schema (packages/db)

```prisma
model Organization {
  id        String   @id @default(cuid())
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  users     User[]
  projects  Project[]
  auditLogs AuditLog[]
  apiTokens ApiToken[]
  documents Document[]
  templates DocumentTemplate[]
  transcripts MeetingTranscript[]
}

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String
  name         String
  role         UserRole @default(MEMBER)
  orgId        String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  
  organization Organization @relation(fields: [orgId], references: [id])
  assignedTasks Task[]
  comments     Comment[]
  auditLogs    AuditLog[]
  documents    Document[]
  templates    DocumentTemplate[]
  documentVersions DocumentVersion[]
  transcripts  MeetingTranscript[]
}

model Project {
  id          String   @id @default(cuid())
  name        String
  description String?
  orgId       String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  organization Organization @relation(fields: [orgId], references: [id])
  boards      Board[]
  documents   Document[]
}

model Board {
  id        String    @id @default(cuid())
  name      String
  type      BoardType @default(KANBAN)
  projectId String
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  
  project Project @relation(fields: [projectId], references: [id])
  lists   List[]
  metrics ProcessMetrics[]
}

model List {
  id        String   @id @default(cuid())
  name      String
  position  Int
  boardId   String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  board Board  @relation(fields: [boardId], references: [id])
  tasks Task[]
}

model Task {
  id          String     @id @default(cuid())
  title       String
  description String?
  status      TaskStatus @default(TODO)
  priority    Priority   @default(MEDIUM)
  dueDate     DateTime?
  assigneeId  String?
  listId      String
  parentId    String?    // For subtasks
  position    Int
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
  
  list        List         @relation(fields: [listId], references: [id])
  assignee    User?        @relation(fields: [assigneeId], references: [id])
  parent      Task?        @relation("TaskSubtasks", fields: [parentId], references: [id])
  subtasks    Task[]       @relation("TaskSubtasks")
  comments    Comment[]
  attachments Attachment[]
  customValues CustomValue[]
  documents   Document[]    @relation("DocumentTasks")
  metrics     ProcessMetrics[]
}

model Comment {
  id        String   @id @default(cuid())
  content   String
  taskId    String
  authorId  String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  task   Task @relation(fields: [taskId], references: [id])
  author User @relation(fields: [authorId], references: [id])
}

model Attachment {
  id        String   @id @default(cuid())
  filename  String
  filepath  String
  mimetype  String
  size      Int
  taskId    String
  uploadedBy String
  createdAt DateTime @default(now())
  
  task Task @relation(fields: [taskId], references: [id])
}

model CustomField {
  id     String          @id @default(cuid())
  name   String
  type   CustomFieldType
  orgId  String
  
  organization Organization  @relation(fields: [orgId], references: [id])
  values      CustomValue[]
}

model CustomValue {
  id      String @id @default(cuid())
  value   String
  fieldId String
  taskId  String
  
  field CustomField @relation(fields: [fieldId], references: [id])
  task  Task        @relation(fields: [taskId], references: [id])
}

model AuditLog {
  id        String     @id @default(cuid())
  action    String
  entityType String
  entityId  String
  changes   Json?
  userId    String
  orgId     String
  createdAt DateTime   @default(now())
  
  user         User         @relation(fields: [userId], references: [id])
  organization Organization @relation(fields: [orgId], references: [id])
}

model ApiToken {
  id        String   @id @default(cuid())
  name      String
  token     String   @unique
  permissions Json
  orgId     String
  createdAt DateTime @default(now())
  expiresAt DateTime?
  lastUsed  DateTime?
  
  organization Organization @relation(fields: [orgId], references: [id])
}

model Document {
  id          String       @id @default(cuid())
  title       String
  type        DocumentType
  content     Json         // Rich content with sections
  status      DocumentStatus @default(DRAFT)
  templateId  String?
  projectId   String?
  authorId    String
  orgId       String
  version     Int          @default(1)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  
  template     DocumentTemplate? @relation(fields: [templateId], references: [id])
  project      Project?          @relation(fields: [projectId], references: [id])
  author       User              @relation(fields: [authorId], references: [id])
  organization Organization      @relation(fields: [orgId], references: [id])
  versions     DocumentVersion[]
  tasks        Task[]            @relation("DocumentTasks")
  transcripts  MeetingTranscript[]
}

model DocumentTemplate {
  id          String       @id @default(cuid())
  name        String
  type        DocumentType
  structure   Json         // Template structure and sections
  styling     Json         // Colors, fonts, branding
  orgId       String
  isDefault   Boolean      @default(false)
  createdBy   String
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  
  organization Organization @relation(fields: [orgId], references: [id])
  creator      User         @relation(fields: [createdBy], references: [id])
  documents    Document[]
}

model DocumentVersion {
  id         String   @id @default(cuid())
  documentId String
  version    Int
  content    Json
  changes    String?  // Summary of changes
  createdBy  String
  createdAt  DateTime @default(now())
  
  document Document @relation(fields: [documentId], references: [id])
  author   User     @relation(fields: [createdBy], references: [id])
}

model MeetingTranscript {
  id          String   @id @default(cuid())
  filename    String
  content     String   // Raw transcript content
  extractedData Json   // Parsed stakeholders, requirements, decisions
  documentId  String?
  uploadedBy  String
  orgId       String
  createdAt   DateTime @default(now())
  
  document     Document?    @relation(fields: [documentId], references: [id])
  uploader     User         @relation(fields: [uploadedBy], references: [id])
  organization Organization @relation(fields: [orgId], references: [id])
}

model ProcessMetrics {
  id        String   @id @default(cuid())
  boardId   String
  taskId    String?
  metric    String   // cycle_time, lead_time, throughput
  value     Float
  period    String   // daily, weekly, monthly
  date      DateTime
  createdAt DateTime @default(now())
  
  board Board @relation(fields: [boardId], references: [id])
  task  Task? @relation(fields: [taskId], references: [id])
}

enum UserRole {
  ADMIN
  MEMBER
  VIEWER
}

enum BoardType {
  KANBAN
  LIST
}

enum TaskStatus {
  TODO
  IN_PROGRESS
  DONE
  BLOCKED
}

enum Priority {
  LOW
  MEDIUM
  HIGH
  URGENT
}

enum CustomFieldType {
  TEXT
  NUMBER
  DATE
  SELECT
  MULTI_SELECT
}

enum DocumentType {
  PDD  // Process Definition Document (RPA)
  BRD  // Business Requirements Document (Traditional)
  PRD  // Product Requirements Document (Agentic/AI)
  SRS  // Software Requirements Specification
  FRD  // Functional Requirements Document
  TRD  // Technical Requirements Document
}

enum DocumentStatus {
  DRAFT
  REVIEW
  APPROVED
  PUBLISHED
  ARCHIVED
}
```

### Type Generation (packages/types)

TypeScript types are automatically generated from the OpenAPI specification and Prisma schema, ensuring type safety across the entire application.

## Error Handling

### API Error Response Format
```typescript
interface ApiError {
  error: {
    code: string
    message: string
    details?: Record<string, any>
    timestamp: string
    requestId: string
  }
}
```

### Error Categories
- **Authentication Errors** (401): Invalid or expired tokens
- **Authorization Errors** (403): Insufficient permissions
- **Validation Errors** (400): Invalid request data
- **Not Found Errors** (404): Resource doesn't exist
- **Conflict Errors** (409): Data conflicts (e.g., duplicate email)
- **Server Errors** (500): Unexpected system errors

### Frontend Error Handling
- Global error boundary for React components
- Toast notifications for user-facing errors
- Retry mechanisms for network failures
- Graceful degradation when features are unavailable

## Security Implementation

### Authentication & Authorization
- JWT tokens with 24-hour expiry and refresh mechanism
- Argon2 password hashing with salt
- Organization-scoped data access (RLS implementation)
- Role-based permissions (Admin, Member, Viewer)

### File Upload Security
- File type validation and size limits
- Virus scanning for uploaded files
- Signed URLs for secure file access
- Automatic cleanup of orphaned files

### API Security
- Rate limiting on authentication endpoints
- CORS configuration for frontend domains
- Request validation using Zod schemas
- SQL injection prevention through Prisma ORM

## Testing Strategy

### Unit Testing
- **Frontend**: Jest + React Testing Library for component testing
- **Backend**: Jest for API route testing with supertest
- **Database**: In-memory SQLite for test isolation
- **Shared Packages**: Unit tests for utility functions and components

### Integration Testing
- End-to-end API testing with real database
- File upload/download workflow testing
- Authentication flow testing
- Multi-tenant data isolation verification

### AI Feature Testing
- Mock AI providers for testing without external dependencies
- Feature toggle testing (ENABLE_AI environment variable)
- Graceful degradation testing when AI services are unavailable

### Performance Testing
- Database query performance with large datasets
- File upload/download performance testing
- Concurrent user simulation
- Memory usage monitoring

## Deployment Architecture

### Docker Configuration
- **Multi-stage builds** for optimized production images
- **Development compose**: Hot reloading for both frontend and backend
- **Production compose**: Optimized builds with health checks
- **Volume management**: Persistent storage for SQLite and uploads

### Environment Configuration
- **Development**: SQLite with local file storage
- **Production**: PostgreSQL option via DATABASE_URL
- **AI Features**: Optional via ENABLE_AI environment variable
- **File Storage**: Local disk with configurable paths

### Backup Strategy
- **SQLite**: Automated nightly file copies
- **PostgreSQL**: pg_dump scheduled backups
- **File Storage**: Rsync-based backup to external storage
- **Audit Logs**: Separate backup retention policy

## AI Integration Design

### Optional AI Architecture
The AI features are designed to be completely optional and runtime-configurable:

```typescript
interface AIProvider {
  specToTasks(specification: string): Promise<Task[]>
  emailToTask(emailContent: string): Promise<Partial<Task>>
  standupSynthesis(activities: AuditLog[]): Promise<string>
}

class MockAIProvider implements AIProvider {
  // Mock implementations for testing
}

class OpenAIProvider implements AIProvider {
  // Real AI implementations when enabled
}
```

### AI Route Implementation
- Return 501 (Not Implemented) when ENABLE_AI !== "1"
- Graceful fallback to manual processes
- Editable AI outputs before task creation
- No external API dependencies in production by default

This design ensures the system is fully functional without AI services while providing enhanced capabilities when they are available and configured.

## UI/UX Design System - Einstein Creative Mode

### AutoBotZ Signature Color Palette

**Core Brand Colors:**
- **AutoBotZ Navy**: `#1B365D` - Primary navigation, headers, authority elements
- **Robot Orange**: `#FF8C42` - Primary CTAs, progress bars, active states
- **Electric Blue**: `#4A90E2` - Interactive elements, links, secondary actions
- **Golden Spark**: `#FFD700` - Achievements, premium features, success highlights
- **Silver Chrome**: `#B8BCC8` - Borders, dividers, subtle accents

### Intelligent Color Psychology System

**Dashboard & Navigation:**
- **Sidebar**: Deep gradient from AutoBotZ Navy (`#1B365D`) to darker (`#0F1B2E`)
- **Active Menu Items**: Robot Orange with subtle glow effect (`#FF8C42` + `box-shadow`)
- **Hover States**: Electric Blue with 20% opacity overlay
- **Breadcrumbs**: Golden Spark for current page, Silver Chrome for path

**Card System Architecture:**
- **Project Cards**: White base with colored left border (4px) matching project type
- **Task Cards**: Gradient backgrounds based on priority and status
  - **High Priority**: Orange-to-red gradient (`#FF8C42` → `#FF6B35`)
  - **Medium Priority**: Blue-to-teal gradient (`#4A90E2` → `#17A2B8`)
  - **Low Priority**: Gray-to-blue gradient (`#6C757D` → `#4A90E2`)
- **Document Cards**: Sophisticated gradients with subtle patterns
- **AI Insight Cards**: Holographic gradient effect (`#4A90E2` → `#8E44AD` → `#FF8C42`)

### Document Type Color Mastery

**PDD (RPA Documents):**
- **Primary**: Automation Orange (`#FF8C42`)
- **Secondary**: Mechanical Gray (`#5D6D7E`)
- **Accent**: Process Green (`#27AE60`)
- **Background**: Warm white (`#FEFEFE`) with orange undertones
- **Icons**: Gear and robot motifs in orange

**BRD (Business Documents):**
- **Primary**: Corporate Blue (`#4A90E2`)
- **Secondary**: Professional Navy (`#2C3E50`)
- **Accent**: Success Green (`#28A745`)
- **Background**: Cool white (`#F8F9FA`) with blue undertones
- **Icons**: Business and chart motifs in blue

**PRD (Agentic/AI Documents):**
- **Primary**: Innovation Purple (`#8E44AD`)
- **Secondary**: Future Silver (`#95A5A6`)
- **Accent**: Electric Cyan (`#00D4FF`)
- **Background**: Tech white (`#FDFDFD`) with purple undertones
- **Icons**: AI and neural network motifs in purple

### Advanced Kanban Board Color Intelligence

**Column Headers:**
- **Backlog**: Soft gray (`#ECF0F1`) with subtle blue left border
- **To Do**: Energizing orange gradient (`#FF8C42` → `#FFB366`) with white text
- **In Progress**: Dynamic blue pulse (`#4A90E2`) with animated progress indicator
- **Review**: Thoughtful purple (`#8E44AD`) with review icons
- **Testing**: Cautious amber (`#F39C12`) with testing symbols
- **Done**: Satisfying green (`#27AE60`) with celebration micro-animations
- **Blocked**: Alert red (`#E74C3C`) with warning patterns

**Task Card Sophistication:**
- **Assignee Avatars**: Colored rings matching their role
- **Priority Indicators**: Colored dots (Red/Orange/Blue/Gray) with subtle glow
- **Due Date Badges**: Color-coded urgency (Red: overdue, Orange: today, Blue: upcoming)
- **Tag System**: Rounded badges with role-specific colors and icons

### Role-Based Interface Theming

**Product Manager Interface:**
- **Primary Theme**: Navy Blue (`#1B365D`) with Orange accents
- **Dashboard Cards**: Blue-to-navy gradients with orange progress bars
- **Charts**: Orange and blue data visualization
- **Special Elements**: Golden metrics highlights for KPIs

**Business Analyst Interface:**
- **Primary Theme**: Electric Blue (`#4A90E2`) with Golden accents
- **Dashboard Cards**: Blue-to-white gradients with golden highlights
- **Charts**: Blue and green analytical visualizations
- **Special Elements**: Silver borders for requirement sections

**Process Analyst Interface:**
- **Primary Theme**: Process Green (`#27AE60`) with Orange workflow indicators
- **Dashboard Cards**: Green-to-teal gradients with orange flow arrows
- **Charts**: Green and orange process flow visualizations
- **Special Elements**: Animated flow indicators in orange

**Solution Architect Interface:**
- **Primary Theme**: Innovation Purple (`#8E44AD`) with Silver technical elements
- **Dashboard Cards**: Purple-to-blue gradients with silver borders
- **Charts**: Purple and cyan technical diagrams
- **Special Elements**: Holographic effects for architecture views

### Micro-Interaction Color Choreography

**Button States:**
- **Default**: Solid colors with subtle shadows
- **Hover**: 10% brightness increase + gentle scale (1.02x)
- **Active**: 15% brightness decrease + slight inset shadow
- **Loading**: Animated gradient sweep across button surface
- **Success**: Brief green flash before returning to original color

**Form Elements:**
- **Input Focus**: Colored border matching section theme + subtle glow
- **Validation Success**: Green checkmark with fade-in animation
- **Validation Error**: Red shake animation with error message
- **File Upload**: Drag-over state with themed color overlay (50% opacity)

### AI-Powered Visual Intelligence

**AI Suggestion Panels:**
- **Background**: Subtle gradient from white to themed color (5% opacity)
- **Border**: Animated gradient border cycling through brand colors
- **Icons**: AI brain icon with pulsing effect in Electric Blue
- **Text**: Dark gray with colored keywords highlighting

**Predictive Analytics Visualizations:**
- **Trend Lines**: Gradient strokes from current color to predicted color
- **Confidence Intervals**: Opacity-based confidence visualization
- **Risk Indicators**: Red-to-orange heat map styling
- **Opportunity Highlights**: Golden glow effects on positive predictions

### Accessibility & Professional Polish

**High Contrast Mode:**
- All colors meet WCAG AAA standards
- Alternative color schemes for colorblind users
- Focus indicators with 3px colored outlines

**Print & Export Styling:**
- Professional grayscale conversion algorithms
- Maintained hierarchy through typography and spacing
- Corporate letterhead integration for document exports

**Dark Mode Excellence:**
- Inverted color relationships maintaining brand identity
- Reduced eye strain with warmer color temperatures
- Subtle accent glows for better navigation in low light

This Einstein-level color system creates an intuitive, beautiful, and highly functional interface that guides users naturally through their workflows while maintaining the professional AutoBotZ brand identity.