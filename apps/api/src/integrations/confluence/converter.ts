/**
 * Document to Confluence Converter
 * Converts internal document format to Confluence storage format
 */

export interface DocumentSection {
  id: string;
  title: string;
  content: string;
  order: number;
  subsections?: DocumentSection[];
}

export interface Document {
  id: string;
  title: string;
  type: string;
  content: any;
  metadata?: {
    author?: string;
    created?: Date;
    updated?: Date;
    version?: string;
  };
}

export class ConfluenceConverter {
  /**
   * Convert document to Confluence storage format
   */
  convertToConfluenceFormat(document: Document): string {
    const content = typeof document.content === 'string' 
      ? JSON.parse(document.content) 
      : document.content;

    let html = '';

    // Add document metadata panel
    if (document.metadata) {
      html += this.createInfoPanel(document);
    }

    // Add table of contents for large documents
    if (content.sections && content.sections.length > 5) {
      html += this.createTableOfContents(content.sections);
    }

    // Convert sections
    if (content.sections && Array.isArray(content.sections)) {
      html += content.sections.map((section: DocumentSection) => 
        this.convertSection(section)
      ).join('\n');
    } else if (content.body) {
      html += this.convertMarkdownToStorage(content.body);
    }

    // Add source linkback
    html += this.createSourceLinkback(document.id);

    return html;
  }

  /**
   * Convert a single section to Confluence format
   */
  private convertSection(section: DocumentSection, level: number = 2): string {
    let html = `<h${level}>${this.escapeHtml(section.title)}</h${level}>\n`;
    
    if (section.content) {
      html += this.convertMarkdownToStorage(section.content);
    }

    // Handle subsections recursively
    if (section.subsections && section.subsections.length > 0) {
      html += section.subsections.map(subsection => 
        this.convertSection(subsection, Math.min(level + 1, 6))
      ).join('\n');
    }

    return html;
  }

  /**
   * Convert markdown-like content to Confluence storage format
   */
  private convertMarkdownToStorage(content: string): string {
    if (!content) return '';

    let html = content;

    // Convert headers (if not already converted)
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // Convert bold
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/__(.*?)__/g, '<strong>$1</strong>');

    // Convert italic
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    html = html.replace(/_(.*?)_/g, '<em>$1</em>');

    // Convert code blocks
    html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
      return `<ac:structured-macro ac:name="code">
        ${lang ? `<ac:parameter ac:name="language">${lang}</ac:parameter>` : ''}
        <ac:plain-text-body><![CDATA[${code.trim()}]]></ac:plain-text-body>
      </ac:structured-macro>`;
    });

    // Convert inline code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Convert unordered lists
    html = html.replace(/^\* (.+)$/gim, '<li>$1</li>');
    html = html.replace(/^- (.+)$/gim, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

    // Convert ordered lists
    html = html.replace(/^\d+\. (.+)$/gim, '<li>$1</li>');

    // Convert links
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

    // Convert paragraphs
    html = html.split('\n\n').map(para => {
      if (para.trim() && !para.match(/^<[^>]+>/)) {
        return `<p>${para.trim()}</p>`;
      }
      return para;
    }).join('\n');

    return html;
  }

  /**
   * Create info panel with document metadata
   */
  private createInfoPanel(document: Document): string {
    const metadata = document.metadata || {};
    
    return `<ac:structured-macro ac:name="info">
      <ac:rich-text-body>
        <p><strong>Document Type:</strong> ${this.escapeHtml(document.type)}</p>
        ${metadata.version ? `<p><strong>Version:</strong> ${this.escapeHtml(metadata.version)}</p>` : ''}
        ${metadata.author ? `<p><strong>Author:</strong> ${this.escapeHtml(metadata.author)}</p>` : ''}
        ${metadata.created ? `<p><strong>Created:</strong> ${new Date(metadata.created).toLocaleDateString()}</p>` : ''}
        ${metadata.updated ? `<p><strong>Last Updated:</strong> ${new Date(metadata.updated).toLocaleDateString()}</p>` : ''}
      </ac:rich-text-body>
    </ac:structured-macro>\n`;
  }

  /**
   * Create table of contents
   */
  private createTableOfContents(sections: DocumentSection[]): string {
    return `<ac:structured-macro ac:name="toc">
      <ac:parameter ac:name="maxLevel">3</ac:parameter>
      <ac:parameter ac:name="minLevel">2</ac:parameter>
    </ac:structured-macro>\n`;
  }

  /**
   * Create source linkback to original document
   */
  private createSourceLinkback(documentId: string): string {
    const sourceUrl = `${process.env.APP_BASE_URL || 'http://localhost:3000'}/documents/${documentId}`;
    
    return `\n<hr/>
<ac:structured-macro ac:name="note">
  <ac:rich-text-body>
    <p>This document was automatically generated from AutoBotZ PM. 
    <a href="${sourceUrl}">View source document</a></p>
  </ac:rich-text-body>
</ac:structured-macro>`;
  }

  /**
   * Convert Confluence storage format back to internal format
   */
  convertFromConfluenceFormat(confluenceHtml: string): any {
    // Remove Confluence-specific macros for cleaner content
    let content = confluenceHtml;
    
    // Remove info panels
    content = content.replace(/<ac:structured-macro ac:name="info">[\s\S]*?<\/ac:structured-macro>/g, '');
    
    // Remove TOC
    content = content.replace(/<ac:structured-macro ac:name="toc">[\s\S]*?<\/ac:structured-macro>/g, '');
    
    // Remove source linkback
    content = content.replace(/<hr\/>\s*<ac:structured-macro ac:name="note">[\s\S]*?<\/ac:structured-macro>/g, '');
    
    // Convert code blocks back
    content = content.replace(
      /<ac:structured-macro ac:name="code">[\s\S]*?<ac:plain-text-body><!\[CDATA\[([\s\S]*?)\]\]><\/ac:plain-text-body>[\s\S]*?<\/ac:structured-macro>/g,
      '```\n$1\n```'
    );

    // Basic HTML to markdown conversion
    content = content.replace(/<h(\d)>(.*?)<\/h\1>/g, (match, level, text) => {
      return '#'.repeat(parseInt(level)) + ' ' + text;
    });
    
    content = content.replace(/<strong>(.*?)<\/strong>/g, '**$1**');
    content = content.replace(/<em>(.*?)<\/em>/g, '*$1*');
    content = content.replace(/<code>(.*?)<\/code>/g, '`$1`');
    content = content.replace(/<a href="([^"]+)">(.*?)<\/a>/g, '[$2]($1)');
    content = content.replace(/<p>(.*?)<\/p>/g, '$1\n\n');
    content = content.replace(/<li>(.*?)<\/li>/g, '- $1\n');
    content = content.replace(/<\/?ul>/g, '');

    return {
      body: content.trim(),
      sections: this.extractSections(confluenceHtml),
    };
  }

  /**
   * Extract sections from Confluence HTML
   */
  private extractSections(html: string): DocumentSection[] {
    const sections: DocumentSection[] = [];
    const headerRegex = /<h2>(.*?)<\/h2>([\s\S]*?)(?=<h2>|$)/g;
    
    let order = 0;
    let match = headerRegex.exec(html);
    
    while (match !== null) {
      sections.push({
        id: `section-${order}`,
        title: this.stripHtml(match[1] || ''),
        content: (match[2] || '').trim(),
        order: order++,
      });
      match = headerRegex.exec(html);
    }
    
    return sections;
  }

  /**
   * Escape HTML special characters
   */
  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, m => map[m] || m);
  }

  /**
   * Strip HTML tags
   */
  private stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '');
  }

  /**
   * Create page hierarchy based on document type
   */
  getPageHierarchy(documentType: string): { parentTitle: string | undefined; spaceKey: string } {
    const hierarchyMap: Record<string, { parentTitle: string; spaceKey: string }> = {
      'BRD': { parentTitle: 'Business Requirements', spaceKey: 'DOCS' },
      'PRD': { parentTitle: 'Product Requirements', spaceKey: 'DOCS' },
      'PDD': { parentTitle: 'Process Design', spaceKey: 'DOCS' },
      'SDD': { parentTitle: 'Solution Design', spaceKey: 'DOCS' },
      'ADLC': { parentTitle: 'Agent Design', spaceKey: 'DOCS' },
    };

    return hierarchyMap[documentType] || { parentTitle: undefined, spaceKey: 'DOCS' };
  }
}
