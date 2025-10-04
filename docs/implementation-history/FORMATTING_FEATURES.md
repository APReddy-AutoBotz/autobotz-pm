# Rich Text Formatting Features

This document describes the rich text formatting features implemented for the Meeting Document Generator.

## Overview

The formatting toolbar and rich text editor provide comprehensive document editing capabilities including:

- **Headings**: H1-H4 with consistent styling
- **Text Formatting**: Bold, italic, underline
- **Lists**: Bullet and numbered lists
- **Tables**: Multi-row, multi-column tables
- **Callouts**: Info, success, warning, and error boxes
- **Code Blocks**: Syntax-highlighted code sections
- **Mermaid Diagrams**: Flowcharts, sequence diagrams, Gantt charts, and class diagrams
- **Formatting Validation**: Automatic consistency checking

## Components

### FormattingToolbar

The main toolbar for applying formatting to document sections.

```tsx
import { FormattingToolbar } from '@autobotz-pm/ui';

<FormattingToolbar
  onFormat={(action, value) => {
    // Handle formatting action
    console.log('Format:', action, value);
  }}
  activeFormats={new Set(['bold', 'italic'])}
  disabled={false}
  compact={false}
/>
```

**Props:**
- `onFormat`: Callback when a formatting action is triggered
- `activeFormats`: Set of currently active formats
- `disabled`: Disable all formatting buttons
- `compact`: Show compact version without text formatting buttons

**Formatting Actions:**
- `heading1`, `heading2`, `heading3`, `heading4`: Insert headings
- `bold`, `italic`, `underline`: Text formatting
- `bulletList`, `numberedList`: Insert lists
- `table`: Insert table with specified dimensions
- `callout`: Insert callout with type (info, success, warning, error)
- `codeBlock`: Insert code block
- `mermaidDiagram`: Insert Mermaid diagram with type
- `link`, `quote`, `divider`: Additional formatting options

### MermaidDiagram

Component for rendering and editing Mermaid diagrams.

```tsx
import { MermaidDiagram, MermaidTemplates } from '@autobotz-pm/ui';

<MermaidDiagram
  code={MermaidTemplates.flowchart}
  onCodeChange={(newCode) => {
    // Handle code change
    console.log('New code:', newCode);
  }}
  editable={true}
  theme="default"
/>
```

**Props:**
- `code`: Mermaid diagram code
- `onCodeChange`: Callback when code is edited
- `editable`: Allow editing the diagram
- `theme`: Diagram theme (default, dark, forest, neutral)

**Templates:**
- `MermaidTemplates.flowchart`: Basic flowchart
- `MermaidTemplates.sequence`: Sequence diagram
- `MermaidTemplates.gantt`: Gantt chart
- `MermaidTemplates.class`: Class diagram

### Callout

Styled callout boxes for highlighting important information.

```tsx
import { Callout } from '@autobotz-pm/ui';

<Callout
  type="info"
  title="Important Note"
  dismissible={true}
  onDismiss={() => console.log('Dismissed')}
>
  This is important information that users should notice.
</Callout>
```

**Props:**
- `type`: Callout type (info, success, warning, error)
- `title`: Optional title
- `children`: Callout content
- `dismissible`: Show dismiss button
- `onDismiss`: Callback when dismissed

### RichTextDocumentEditor

Complete document editor with formatting toolbar and validation.

```tsx
import { RichTextDocumentEditor } from '@autobotz-pm/ui';

<RichTextDocumentEditor
  documentId="doc-123"
  title="My Document"
  sections={sections}
  onDocumentChange={(newSections) => {
    // Handle document changes
  }}
  onTitleChange={(newTitle) => {
    // Handle title change
  }}
  showValidation={true}
  autoValidate={true}
/>
```

**Props:**
- `documentId`: Unique document identifier
- `title`: Document title
- `sections`: Array of document sections
- `onDocumentChange`: Callback when sections change
- `onTitleChange`: Callback when title changes
- `showValidation`: Show validation panel
- `autoValidate`: Automatically validate on changes

## Formatting Validation

The `FormattingValidator` class provides automatic document quality checking.

```tsx
import { FormattingValidator } from '@autobotz-pm/ui';

const validator = new FormattingValidator(sections);
const result = validator.validate();

console.log('Score:', result.score); // 0-100
console.log('Issues:', result.issues);
console.log('Summary:', result.summary);
```

**Validation Checks:**
- Heading hierarchy (H1 → H2 → H3 → H4)
- Multiple H1 headings
- Empty sections
- Heading capitalization
- Empty list items
- Single-item lists
- Empty tables
- Inconsistent table columns
- Empty table cells
- Very long code blocks
- Empty code blocks
- Very long/short paragraphs

**Issue Types:**
- `error`: Critical issues that should be fixed
- `warning`: Important issues that affect quality
- `info`: Suggestions for improvement

**Validation Result:**
```typescript
{
  isValid: boolean;
  issues: FormattingIssue[];
  score: number; // 0-100
  summary: {
    totalSections: number;
    headingCount: number;
    paragraphCount: number;
    listCount: number;
    tableCount: number;
    codeBlockCount: number;
    diagramCount: number;
  };
}
```

## Section Types

### Heading
```typescript
{
  id: string;
  type: 'heading';
  level: 1 | 2 | 3 | 4;
  content: string;
}
```

### Paragraph
```typescript
{
  id: string;
  type: 'paragraph';
  content: string;
}
```

### List
```typescript
{
  id: string;
  type: 'list';
  items: string[];
  metadata?: { ordered: boolean };
}
```

### Table
```typescript
{
  id: string;
  type: 'table';
  rows: string[][];
}
```

### Code Block
```typescript
{
  id: string;
  type: 'code';
  content: string;
}
```

### Callout
```typescript
{
  id: string;
  type: 'paragraph';
  calloutType: 'info' | 'success' | 'warning' | 'error';
  content: string;
  metadata: { isCallout: true };
}
```

### Mermaid Diagram
```typescript
{
  id: string;
  type: 'paragraph';
  mermaidCode: string;
  metadata: { type: 'mermaid' };
}
```

### Divider
```typescript
{
  id: string;
  type: 'paragraph';
  content: '---';
  metadata: { type: 'divider' };
}
```

## Usage Examples

### Basic Document with All Features

```tsx
import { RichTextDocumentEditor, RichTextSection } from '@autobotz-pm/ui';

const sections: RichTextSection[] = [
  {
    id: '1',
    type: 'heading',
    level: 1,
    content: 'Document Title',
  },
  {
    id: '2',
    type: 'paragraph',
    content: 'Introduction paragraph with important information.',
  },
  {
    id: '3',
    type: 'paragraph',
    calloutType: 'info',
    content: 'This is an important note.',
    metadata: { isCallout: true },
  },
  {
    id: '4',
    type: 'list',
    items: ['First item', 'Second item', 'Third item'],
  },
  {
    id: '5',
    type: 'table',
    rows: [
      ['Header 1', 'Header 2'],
      ['Data 1', 'Data 2'],
    ],
  },
  {
    id: '6',
    type: 'code',
    content: 'const example = "code";',
  },
  {
    id: '7',
    type: 'paragraph',
    metadata: { type: 'mermaid' },
    mermaidCode: 'graph TD\n  A --> B',
  },
];

function MyEditor() {
  return (
    <RichTextDocumentEditor
      documentId="my-doc"
      title="My Document"
      sections={sections}
      onDocumentChange={(newSections) => {
        console.log('Document updated:', newSections);
      }}
      showValidation={true}
    />
  );
}
```

### Custom Formatting Handler

```tsx
import { FormattingToolbar, FormattingAction } from '@autobotz-pm/ui';

function MyToolbar() {
  const handleFormat = (action: FormattingAction, value?: any) => {
    switch (action) {
      case 'heading1':
        insertSection({ type: 'heading', level: 1, content: 'New Heading' });
        break;
      case 'table':
        insertSection({
          type: 'table',
          rows: Array(value.rows).fill(null).map(() =>
            Array(value.cols).fill('Cell')
          ),
        });
        break;
      case 'mermaidDiagram':
        insertSection({
          type: 'paragraph',
          metadata: { type: 'mermaid' },
          mermaidCode: getMermaidTemplate(value.type),
        });
        break;
      // Handle other actions...
    }
  };

  return <FormattingToolbar onFormat={handleFormat} />;
}
```

### Validation Integration

```tsx
import { FormattingValidator } from '@autobotz-pm/ui';

function DocumentEditor({ sections }) {
  const [validationResult, setValidationResult] = useState(null);

  useEffect(() => {
    const validator = new FormattingValidator(sections);
    const result = validator.validate();
    setValidationResult(result);
  }, [sections]);

  return (
    <div>
      {validationResult && (
        <div className="validation-panel">
          <h3>Quality Score: {validationResult.score}/100</h3>
          {validationResult.issues.map((issue, i) => (
            <div key={i} className={`issue-${issue.type}`}>
              <strong>{issue.message}</strong>
              {issue.suggestion && <p>{issue.suggestion}</p>}
            </div>
          ))}
        </div>
      )}
      {/* Editor content */}
    </div>
  );
}
```

## Keyboard Shortcuts

The formatting toolbar supports keyboard shortcuts for common actions:

- **Ctrl+B**: Bold
- **Ctrl+I**: Italic
- **Ctrl+U**: Underline

Additional shortcuts can be implemented by listening to keyboard events and calling the appropriate formatting actions.

## Styling

All components use Tailwind CSS classes and can be customized using the `className` prop. The components follow the design system defined in the theme configuration.

## Accessibility

All formatting components are built with accessibility in mind:

- Proper ARIA labels and roles
- Keyboard navigation support
- Screen reader friendly
- Focus management
- Color contrast compliance

## Browser Compatibility

The formatting features are compatible with:

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

Mermaid diagrams require JavaScript to be enabled and will fall back to showing the code if the library fails to load.

## Performance Considerations

- Mermaid diagrams are rendered asynchronously to avoid blocking the UI
- Large documents (50+ sections) may experience slight delays during validation
- Code blocks with 1000+ lines should be split for better performance
- Table rendering is optimized for up to 100 rows

## Future Enhancements

Potential future additions:

- Image upload and embedding
- Link management
- Custom color schemes
- Export to additional formats
- Collaborative editing indicators
- Version history visualization
- Advanced table features (merge cells, sorting)
- Math equation support
- Embedded media (video, audio)
