import { PrismaClient } from '@prisma/client';
import type {
  TranscriptUpload,
  TranscriptAnalysis,
  ExtractedData,
  UpdateTranscript,
  TranscriptQuery
} from './validation';
import type { ExtractedTranscriptData } from '@autobotz-pm/types';

export class TranscriptService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Upload and create a new meeting transcript
   */
  async uploadTranscript(
    data: TranscriptUpload,
    uploadedBy: string,
    orgId: string
  ) {
    // Basic content analysis to extract initial data
    const extractedData = await this.analyzeTranscriptContent(data.content);

    const transcript = await this.prisma.meetingTranscript.create({
      data: {
        filename: data.filename,
        content: data.content,
        extractedData: JSON.stringify(extractedData),
        documentId: data.documentId || null,
        uploadedBy,
        orgId,
      },
      include: {
        uploader: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        document: {
          select: {
            id: true,
            title: true,
            type: true,
          },
        },
      },
    });

    return {
      ...transcript,
      extractedData: JSON.parse(transcript.extractedData),
    };
  }

  /**
   * Get transcript by ID with organization scoping
   */
  async getTranscript(id: string, orgId: string) {
    const transcript = await this.prisma.meetingTranscript.findFirst({
      where: {
        id,
        orgId,
      },
      include: {
        uploader: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        document: {
          select: {
            id: true,
            title: true,
            type: true,
            status: true,
          },
        },
      },
    });

    if (!transcript) {
      throw new Error('Transcript not found');
    }

    return {
      ...transcript,
      extractedData: JSON.parse(transcript.extractedData),
    };
  }

  /**
   * List transcripts with filtering and pagination
   */
  async listTranscripts(query: TranscriptQuery, orgId: string) {
    const { page, limit, search, documentId, uploadedBy, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: any = { orgId };

    if (search) {
      where.OR = [
        { filename: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (documentId) {
      where.documentId = documentId;
    }

    if (uploadedBy) {
      where.uploadedBy = uploadedBy;
    }

    const [transcripts, total] = await Promise.all([
      this.prisma.meetingTranscript.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          uploader: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          document: {
            select: {
              id: true,
              title: true,
              type: true,
            },
          },
        },
      }),
      this.prisma.meetingTranscript.count({ where }),
    ]);

    return {
      data: transcripts.map(transcript => ({
        ...transcript,
        extractedData: JSON.parse(transcript.extractedData),
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: skip + transcripts.length < total,
      },
    };
  }

  /**
   * Update transcript with new extracted data
   */
  async updateTranscript(
    id: string,
    data: UpdateTranscript,
    orgId: string
  ) {
    const updateData: any = {};

    if (data.filename) updateData.filename = data.filename;
    if (data.content) updateData.content = data.content;
    if (data.documentId !== undefined) updateData.documentId = data.documentId;
    if (data.extractedData) {
      updateData.extractedData = JSON.stringify(data.extractedData);
    }

    const transcript = await this.prisma.meetingTranscript.updateMany({
      where: { id, orgId },
      data: updateData,
    });

    if (transcript.count === 0) {
      throw new Error('Transcript not found or access denied');
    }

    return this.getTranscript(id, orgId);
  }

  /**
   * Delete transcript
   */
  async deleteTranscript(id: string, orgId: string) {
    const result = await this.prisma.meetingTranscript.deleteMany({
      where: { id, orgId },
    });

    if (result.count === 0) {
      throw new Error('Transcript not found or access denied');
    }

    return { success: true };
  }

  /**
   * Link transcript to document
   */
  async linkToDocument(transcriptId: string, documentId: string, orgId: string) {
    // Verify both transcript and document belong to the organization
    const [transcript, document] = await Promise.all([
      this.prisma.meetingTranscript.findFirst({
        where: { id: transcriptId, orgId },
      }),
      this.prisma.document.findFirst({
        where: { id: documentId, orgId },
      }),
    ]);

    if (!transcript) {
      throw new Error('Transcript not found');
    }

    if (!document) {
      throw new Error('Document not found');
    }

    await this.prisma.meetingTranscript.update({
      where: { id: transcriptId },
      data: { documentId },
    });

    return this.getTranscript(transcriptId, orgId);
  }

  /**
   * Analyze transcript content and extract structured data
   * This is a basic implementation - in production, this would use AI services
   */
  private async analyzeTranscriptContent(content: string): Promise<ExtractedTranscriptData> {
    // Basic pattern matching for demonstration
    // In production, this would use AI/NLP services
    
    const lines = content.split('\n').filter(line => line.trim());
    const extractedData: ExtractedTranscriptData = {
      stakeholders: [],
      requirements: [],
      decisions: [],
      actionItems: [],
      risks: [],
    };

    let requirementCounter = 1;
    let decisionCounter = 1;
    let actionCounter = 1;
    let riskCounter = 1;

    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Extract stakeholders (basic pattern: "Name: content" or "Name (Role): content")
      const speakerMatch = trimmedLine.match(/^([A-Za-z\s]+)(?:\s*\([^)]+\))?\s*:/);
      if (speakerMatch) {
        const name = speakerMatch[1].trim();
        const roleMatch = trimmedLine.match(/\(([^)]+)\)/);
        const role = roleMatch ? roleMatch[1] : 'Participant';
        
        if (!extractedData.stakeholders.find(s => s.name === name)) {
          extractedData.stakeholders.push({
            name,
            role,
            organization: undefined,
          });
        }
      }

      // Extract requirements (look for keywords like "need", "require", "must", "should")
      const requirementKeywords = ['need to', 'require', 'must', 'should', 'want to'];
      const hasRequirementKeyword = requirementKeywords.some(keyword => 
        trimmedLine.toLowerCase().includes(keyword)
      );
      
      if (hasRequirementKeyword && trimmedLine.length > 20) {
        const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';
        extractedData.requirements.push({
          id: `REQ-${requirementCounter.toString().padStart(3, '0')}`,
          description: trimmedLine.replace(/^[^:]+:\s*/, ''),
          priority: this.determinePriority(trimmedLine),
          category: this.categorizeRequirement(trimmedLine),
          source: speaker,
        });
        requirementCounter++;
      }

      // Extract decisions (look for keywords like "decided", "agree", "will use", "chosen")
      const decisionKeywords = ['decided', 'agree', 'will use', 'chosen', 'selected', 'going with'];
      const hasDecisionKeyword = decisionKeywords.some(keyword => 
        trimmedLine.toLowerCase().includes(keyword)
      );
      
      if (hasDecisionKeyword && trimmedLine.length > 15) {
        const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';
        extractedData.decisions.push({
          id: `DEC-${decisionCounter.toString().padStart(3, '0')}`,
          description: trimmedLine.replace(/^[^:]+:\s*/, ''),
          rationale: 'Discussed in meeting',
          decisionMaker: speaker,
          timestamp: new Date().toISOString(),
        });
        decisionCounter++;
      }

      // Extract action items (look for keywords like "will", "action", "todo", "assign")
      const actionKeywords = ['will', 'action', 'todo', 'assign', 'responsible', 'follow up'];
      const hasActionKeyword = actionKeywords.some(keyword => 
        trimmedLine.toLowerCase().includes(keyword)
      );
      
      if (hasActionKeyword && trimmedLine.length > 15) {
        const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';
        extractedData.actionItems.push({
          id: `ACT-${actionCounter.toString().padStart(3, '0')}`,
          description: trimmedLine.replace(/^[^:]+:\s*/, ''),
          assignee: speaker,
          dueDate: undefined,
          priority: this.determinePriority(trimmedLine),
        });
        actionCounter++;
      }

      // Extract risks (look for keywords like "risk", "concern", "issue", "problem", "challenge")
      const riskKeywords = ['risk', 'concern', 'issue', 'problem', 'challenge', 'worry'];
      const hasRiskKeyword = riskKeywords.some(keyword => 
        trimmedLine.toLowerCase().includes(keyword)
      );
      
      if (hasRiskKeyword && trimmedLine.length > 15) {
        extractedData.risks.push({
          id: `RISK-${riskCounter.toString().padStart(3, '0')}`,
          description: trimmedLine.replace(/^[^:]+:\s*/, ''),
          impact: this.determineImpact(trimmedLine),
          probability: this.determineProbability(trimmedLine),
          mitigation: undefined,
        });
        riskCounter++;
      }
    }

    return extractedData;
  }

  /**
   * Determine priority based on content keywords
   */
  private determinePriority(content: string): 'HIGH' | 'MEDIUM' | 'LOW' {
    const highPriorityKeywords = ['critical', 'urgent', 'immediately', 'asap', 'high priority'];
    const lowPriorityKeywords = ['nice to have', 'optional', 'later', 'future', 'low priority'];
    
    const lowerContent = content.toLowerCase();
    
    if (highPriorityKeywords.some(keyword => lowerContent.includes(keyword))) {
      return 'HIGH';
    }
    
    if (lowPriorityKeywords.some(keyword => lowerContent.includes(keyword))) {
      return 'LOW';
    }
    
    return 'MEDIUM';
  }

  /**
   * Categorize requirement based on content
   */
  private categorizeRequirement(content: string): string {
    const lowerContent = content.toLowerCase();
    
    if (lowerContent.includes('automat') || lowerContent.includes('process')) {
      return 'Process Automation';
    }
    if (lowerContent.includes('integrat') || lowerContent.includes('system')) {
      return 'System Integration';
    }
    if (lowerContent.includes('security') || lowerContent.includes('access')) {
      return 'Security';
    }
    if (lowerContent.includes('report') || lowerContent.includes('dashboard')) {
      return 'Reporting';
    }
    if (lowerContent.includes('user') || lowerContent.includes('interface')) {
      return 'User Interface';
    }
    
    return 'General';
  }

  /**
   * Determine risk impact based on content
   */
  private determineImpact(content: string): 'HIGH' | 'MEDIUM' | 'LOW' {
    const highImpactKeywords = ['critical', 'major', 'significant', 'severe'];
    const lowImpactKeywords = ['minor', 'small', 'negligible'];
    
    const lowerContent = content.toLowerCase();
    
    if (highImpactKeywords.some(keyword => lowerContent.includes(keyword))) {
      return 'HIGH';
    }
    
    if (lowImpactKeywords.some(keyword => lowerContent.includes(keyword))) {
      return 'LOW';
    }
    
    return 'MEDIUM';
  }

  /**
   * Determine risk probability based on content
   */
  private determineProbability(content: string): 'HIGH' | 'MEDIUM' | 'LOW' {
    const highProbabilityKeywords = ['likely', 'probable', 'expected', 'common'];
    const lowProbabilityKeywords = ['unlikely', 'rare', 'improbable'];
    
    const lowerContent = content.toLowerCase();
    
    if (highProbabilityKeywords.some(keyword => lowerContent.includes(keyword))) {
      return 'HIGH';
    }
    
    if (lowProbabilityKeywords.some(keyword => lowerContent.includes(keyword))) {
      return 'LOW';
    }
    
    return 'MEDIUM';
  }

  /**
   * Re-analyze transcript with AI (when AI is enabled)
   */
  async reanalyzeWithAI(transcriptId: string, orgId: string) {
    const transcript = await this.getTranscript(transcriptId, orgId);
    
    // This would integrate with AI service when available
    // For now, return the existing analysis
    if (process.env.ENABLE_AI === '1') {
      // TODO: Integrate with AI service for enhanced analysis
      console.log('AI analysis would be performed here');
    }
    
    return transcript;
  }
}
