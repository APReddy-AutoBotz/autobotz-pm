/**
 * Sample Data Service for Meeting Document Generator
 * Provides realistic sample transcripts and documents for quick start
 */

export interface SampleTranscript {
  id: string;
  filename: string;
  content: string;
  duration: number;
  speakers: string[];
  metadata: {
    meetingType: string;
    date: string;
    participants: number;
  };
}

export interface SampleDocument {
  id: string;
  type: 'BRD' | 'PRD' | 'PDD' | 'SDD' | 'ADLC';
  title: string;
  content: any;
  metadata: {
    author: string;
    created: Date;
    version: string;
  };
}

export class SampleDataService {
  /**
   * Get sample transcript for e-commerce platform project
   */
  getSampleTranscript(): SampleTranscript {
    return {
      id: 'sample-transcript-1',
      filename: 'ecommerce-requirements-meeting.txt',
      content: `Meeting Transcript: E-Commerce Platform Requirements Discussion
Date: January 15, 2024
Duration: 45 minutes
Participants: Sarah Chen (Product Manager), Mike Rodriguez (Business Analyst), Lisa Park (Solution Architect), Tom Wilson (Stakeholder)

[00:00:15] Sarah Chen: Good morning everyone. Thanks for joining today's requirements gathering session for our new e-commerce platform. Let's start by discussing the core business objectives.

[00:00:30] Tom Wilson: From a business perspective, we need to increase our online sales by 40% in the next fiscal year. Our current platform is outdated and losing customers to competitors. We're seeing a 65% cart abandonment rate, which is unacceptable.

[00:01:00] Mike Rodriguez: That's a critical pain point. Can you elaborate on what's causing the high abandonment rate?

[00:01:15] Tom Wilson: Our checkout process takes too long - average of 7 steps. Customers complain about having to create an account before purchasing. We also don't support popular payment methods like Apple Pay or Google Pay.

[00:02:00] Sarah Chen: Excellent. So our first major requirement is streamlining the checkout process. Lisa, from a technical standpoint, what do we need to consider?

[00:02:20] Lisa Park: We should implement a guest checkout option and reduce the checkout to 3 steps maximum. For payment integration, we'll need to integrate with Stripe or similar payment gateway that supports multiple payment methods including digital wallets.

[00:03:00] Mike Rodriguez: Let me capture that as a requirement. WHEN a customer initiates checkout THEN the system SHALL provide a guest checkout option without requiring account creation.

[00:03:30] Sarah Chen: Perfect. What about the product catalog? Tom, what are your requirements there?

[00:03:45] Tom Wilson: We need to support at least 10,000 products initially, with the ability to scale to 50,000. Each product should have multiple images, detailed descriptions, customer reviews, and related product recommendations.

[00:04:30] Lisa Park: For that scale, we'll need a robust search functionality with filters. I recommend implementing Elasticsearch for fast product search and filtering by category, price range, brand, and customer ratings.

[00:05:00] Mike Rodriguez: WHEN a customer searches for products THEN the system SHALL return results in under 2 seconds with relevant filters and sorting options.

[00:05:30] Tom Wilson: We also need a personalized shopping experience. Our competitors are using AI to recommend products, and we're falling behind.

[00:06:00] Sarah Chen: Good point. Lisa, can we implement product recommendations?

[00:06:15] Lisa Park: Yes, we can use collaborative filtering algorithms initially, then enhance with machine learning as we gather more customer data. We should track user behavior - browsing history, cart additions, purchases - to generate personalized recommendations.

[00:07:00] Mike Rodriguez: WHEN a customer views a product THEN the system SHALL display at least 5 relevant product recommendations based on browsing history and similar customer purchases.

[00:07:30] Tom Wilson: Inventory management is another critical area. We've had issues with overselling products that are out of stock.

[00:08:00] Lisa Park: We need real-time inventory tracking integrated with our warehouse management system. The system should reserve inventory when items are added to cart and release it if checkout isn't completed within 15 minutes.

[00:08:45] Mike Rodriguez: WHEN a product is added to cart THEN the system SHALL reserve inventory for 15 minutes and update availability in real-time across all channels.

[00:09:30] Sarah Chen: Let's talk about the customer account features. What do we need beyond basic login?

[00:10:00] Tom Wilson: Customers should be able to save multiple shipping addresses, payment methods, view order history, track shipments, and manage their wishlist. We also want to implement a loyalty program.

[00:11:00] Lisa Park: For security, we'll implement OAuth 2.0 for authentication, encrypt all payment data, and ensure PCI DSS compliance. Customer data should be encrypted at rest and in transit.

[00:11:45] Mike Rodriguez: WHEN a customer creates an account THEN the system SHALL encrypt all personal and payment information using industry-standard encryption protocols.

[00:12:30] Sarah Chen: What about mobile experience? Are we building native apps or responsive web?

[00:13:00] Tom Wilson: We need both. 60% of our traffic comes from mobile devices. The mobile app should support push notifications for order updates and promotional offers.

[00:13:30] Lisa Park: I recommend starting with a responsive web design that works perfectly on mobile, then developing native apps for iOS and Android in phase 2. We can use React Native to share code between platforms.

[00:14:30] Mike Rodriguez: WHEN a customer accesses the platform from mobile THEN the system SHALL provide a fully responsive interface optimized for touch interactions.

[00:15:00] Tom Wilson: We need robust reporting and analytics. I want to see real-time sales data, customer behavior analytics, inventory levels, and marketing campaign performance.

[00:16:00] Lisa Park: We'll implement a data warehouse with ETL pipelines feeding into a business intelligence dashboard. We can use tools like Tableau or Power BI for visualization.

[00:16:45] Sarah Chen: What about integration with our existing systems?

[00:17:00] Tom Wilson: We need to integrate with our ERP system for inventory and order management, our CRM for customer data, and our email marketing platform for campaigns.

[00:17:45] Lisa Park: We'll build RESTful APIs for all integrations. For the ERP, we'll need real-time sync for inventory and orders. CRM integration can be batch-processed nightly. Email marketing will use webhooks for event-driven campaigns.

[00:18:30] Mike Rodriguez: WHEN an order is placed THEN the system SHALL automatically sync order details to the ERP system within 30 seconds.

[00:19:00] Sarah Chen: Let's discuss the admin panel requirements.

[00:19:15] Tom Wilson: Admins need to manage products, process orders, handle returns and refunds, manage customer accounts, configure promotions and discounts, and generate reports.

[00:20:00] Lisa Park: We'll build a comprehensive admin dashboard with role-based access control. Different admin roles will have different permissions - for example, customer service can process orders but can't modify product catalog.

[00:20:45] Mike Rodriguez: WHEN an admin user logs in THEN the system SHALL display only the features and data they have permission to access based on their role.

[00:21:30] Tom Wilson: We need to support promotional campaigns - discount codes, flash sales, buy-one-get-one offers, free shipping thresholds.

[00:22:15] Lisa Park: We'll build a flexible promotion engine that can handle various discount types, apply them automatically at checkout, and track campaign performance.

[00:23:00] Mike Rodriguez: WHEN a customer applies a valid discount code THEN the system SHALL calculate and display the discounted price before payment confirmation.

[00:23:45] Sarah Chen: What about customer support features?

[00:24:00] Tom Wilson: We need a help center with FAQs, live chat support during business hours, and a ticketing system for complex issues.

[00:24:45] Lisa Park: We can integrate a chatbot for common questions and escalate to human agents when needed. The ticketing system should integrate with our customer service platform.

[00:25:30] Mike Rodriguez: WHEN a customer initiates chat support THEN the system SHALL connect them with an available agent within 2 minutes during business hours.

[00:26:00] Sarah Chen: Let's talk about performance requirements.

[00:26:15] Lisa Park: The platform should handle 10,000 concurrent users initially, with the ability to scale to 50,000. Page load time should be under 3 seconds. The system should have 99.9% uptime.

[00:27:00] Mike Rodriguez: WHEN the platform experiences high traffic THEN the system SHALL automatically scale resources to maintain performance with page load times under 3 seconds.

[00:27:45] Tom Wilson: What about data backup and disaster recovery?

[00:28:00] Lisa Park: We'll implement automated daily backups with 30-day retention. For disaster recovery, we'll have a hot standby in a different region that can take over within 1 hour if the primary system fails.

[00:29:00] Sarah Chen: Security is critical. What measures do we need?

[00:29:15] Lisa Park: Beyond encryption and PCI compliance, we need regular security audits, penetration testing, DDoS protection, and a web application firewall. We should also implement fraud detection for suspicious transactions.

[00:30:00] Mike Rodriguez: WHEN a suspicious transaction is detected THEN the system SHALL flag it for manual review and notify the fraud prevention team.

[00:30:45] Tom Wilson: We need to comply with GDPR and CCPA for customer data privacy.

[00:31:15] Lisa Park: We'll implement consent management, data export capabilities, and the right to be forgotten. Customers should be able to download their data and request deletion.

[00:32:00] Mike Rodriguez: WHEN a customer requests data deletion THEN the system SHALL permanently remove all personal information within 30 days while retaining anonymized transaction data for compliance.

[00:32:45] Sarah Chen: Let's discuss the timeline and phases.

[00:33:00] Tom Wilson: We need to launch MVP in 6 months with core features: product catalog, search, checkout, and basic account management. Phase 2 in 9 months adds recommendations, loyalty program, and mobile apps.

[00:34:00] Lisa Park: That's aggressive but achievable. We'll need to prioritize features and potentially use some third-party services to accelerate development.

[00:34:45] Sarah Chen: What are the must-have features for MVP?

[00:35:00] Tom Wilson: Product catalog with search and filters, streamlined checkout with guest option, payment processing, order management, basic customer accounts, and admin panel for product and order management.

[00:36:00] Mike Rodriguez: I'll document these as high-priority requirements. Everything else can be phase 2.

[00:36:30] Sarah Chen: Any other critical requirements we haven't covered?

[00:37:00] Tom Wilson: Yes - we need comprehensive testing before launch. Load testing, security testing, usability testing with real customers.

[00:37:45] Lisa Park: We'll implement automated testing throughout development - unit tests, integration tests, and end-to-end tests. We'll also do beta testing with a select group of customers before public launch.

[00:38:30] Mike Rodriguez: WHEN code changes are deployed THEN the system SHALL run automated test suites and require 90% test coverage before production release.

[00:39:00] Sarah Chen: Excellent. Let's talk about success metrics.

[00:39:15] Tom Wilson: We want to reduce cart abandonment to under 30%, increase conversion rate by 25%, achieve average order value of $75, and maintain customer satisfaction score above 4.5 out of 5.

[00:40:00] Lisa Park: We'll implement analytics tracking for all these metrics with real-time dashboards.

[00:40:45] Sarah Chen: Any questions or concerns before we wrap up?

[00:41:00] Tom Wilson: Just want to emphasize the importance of the timeline. We're losing market share every day we delay.

[00:41:30] Lisa Park: Understood. We'll work in agile sprints with bi-weekly demos to ensure we're on track.

[00:42:00] Mike Rodriguez: I'll have the detailed requirements document ready for review by end of week.

[00:42:30] Sarah Chen: Perfect. Thanks everyone for a productive session. Let's schedule a follow-up in two weeks to review the requirements document and technical architecture.

[00:43:00] All: Thank you!

[END OF TRANSCRIPT]`,
      duration: 45,
      speakers: ['Sarah Chen', 'Mike Rodriguez', 'Lisa Park', 'Tom Wilson'],
      metadata: {
        meetingType: 'Requirements Gathering',
        date: '2024-01-15',
        participants: 4,
      },
    };
  }

  /**
   * Get sample BRD document
   */
  getSampleBRD(): SampleDocument {
    return {
      id: 'sample-brd-1',
      type: 'BRD',
      title: 'Business Requirements Document - E-Commerce Platform',
      content: {
        sections: [
          {
            id: 'executive-summary',
            title: 'Executive Summary',
            content: `This Business Requirements Document outlines the requirements for developing a modern e-commerce platform to replace our outdated system. The primary business objective is to increase online sales by 40% in the next fiscal year by addressing critical pain points including a 65% cart abandonment rate and lack of modern payment options.

The platform will support 10,000 products initially with scalability to 50,000, provide a streamlined 3-step checkout process, integrate with multiple payment gateways, and deliver personalized shopping experiences through AI-powered recommendations.`,
            citations: [
              {
                source: 'ecommerce-requirements-meeting.txt',
                timestamp: '00:00:30',
                text: 'we need to increase our online sales by 40% in the next fiscal year',
                confidence: 0.95,
              },
            ],
          },
          {
            id: 'business-objectives',
            title: 'Business Objectives',
            content: `**Primary Objectives:**
1. Increase online sales by 40% within 12 months
2. Reduce cart abandonment rate from 65% to under 30%
3. Improve customer satisfaction score to above 4.5 out of 5
4. Increase average order value to $75
5. Achieve 25% improvement in conversion rate

**Success Metrics:**
- Cart abandonment rate < 30%
- Conversion rate increase of 25%
- Average order value of $75
- Customer satisfaction score > 4.5/5
- 99.9% platform uptime`,
            citations: [
              {
                source: 'ecommerce-requirements-meeting.txt',
                timestamp: '00:00:30',
                text: 'increase our online sales by 40% in the next fiscal year',
                confidence: 0.95,
              },
              {
                source: 'ecommerce-requirements-meeting.txt',
                timestamp: '00:39:15',
                text: 'reduce cart abandonment to under 30%, increase conversion rate by 25%',
                confidence: 0.92,
              },
            ],
          },
          {
            id: 'stakeholders',
            title: 'Stakeholders',
            content: `**Key Stakeholders:**
- Tom Wilson - Business Stakeholder & Executive Sponsor
- Sarah Chen - Product Manager (Accountable)
- Mike Rodriguez - Business Analyst (Responsible)
- Lisa Park - Solution Architect (Consulted)
- Customer Service Team (Informed)
- Marketing Team (Informed)`,
            citations: [
              {
                source: 'ecommerce-requirements-meeting.txt',
                timestamp: '00:00:00',
                text: 'Participants: Sarah Chen (Product Manager), Mike Rodriguez (Business Analyst), Lisa Park (Solution Architect), Tom Wilson (Stakeholder)',
                confidence: 0.98,
              },
            ],
          },
          {
            id: 'functional-requirements',
            title: 'Functional Requirements',
            content: `**FR-1: Checkout Process**
WHEN a customer initiates checkout THEN the system SHALL provide a guest checkout option without requiring account creation.
- Priority: High
- Source: Requirements Meeting, 00:03:00

**FR-2: Product Search**
WHEN a customer searches for products THEN the system SHALL return results in under 2 seconds with relevant filters and sorting options.
- Priority: High
- Source: Requirements Meeting, 00:05:00

**FR-3: Product Recommendations**
WHEN a customer views a product THEN the system SHALL display at least 5 relevant product recommendations based on browsing history and similar customer purchases.
- Priority: Medium
- Source: Requirements Meeting, 00:07:00

**FR-4: Inventory Management**
WHEN a product is added to cart THEN the system SHALL reserve inventory for 15 minutes and update availability in real-time across all channels.
- Priority: High
- Source: Requirements Meeting, 00:08:45

**FR-5: Data Security**
WHEN a customer creates an account THEN the system SHALL encrypt all personal and payment information using industry-standard encryption protocols.
- Priority: Critical
- Source: Requirements Meeting, 00:11:45`,
            citations: [
              {
                source: 'ecommerce-requirements-meeting.txt',
                timestamp: '00:03:00',
                text: 'WHEN a customer initiates checkout THEN the system SHALL provide a guest checkout option',
                confidence: 0.98,
              },
            ],
          },
          {
            id: 'non-functional-requirements',
            title: 'Non-Functional Requirements',
            content: `**NFR-1: Performance**
- Support 10,000 concurrent users initially, scalable to 50,000
- Page load time under 3 seconds
- Search results returned in under 2 seconds
- 99.9% uptime SLA

**NFR-2: Scalability**
- Support 10,000 products initially, scalable to 50,000
- Auto-scaling capability for traffic spikes
- Horizontal scaling for database and application tiers

**NFR-3: Security**
- PCI DSS compliance for payment processing
- GDPR and CCPA compliance for data privacy
- Regular security audits and penetration testing
- DDoS protection and WAF implementation

**NFR-4: Reliability**
- Automated daily backups with 30-day retention
- Hot standby in different region for disaster recovery
- Recovery Time Objective (RTO) of 1 hour
- Recovery Point Objective (RPO) of 15 minutes`,
          },
          {
            id: 'constraints',
            title: 'Constraints and Assumptions',
            content: `**Constraints:**
- MVP must launch within 6 months
- Budget constraints require use of some third-party services
- Must integrate with existing ERP and CRM systems
- Must support legacy customer data migration

**Assumptions:**
- Adequate development resources will be available
- Third-party APIs (payment, shipping) will remain stable
- Customer adoption rate will meet projections
- Infrastructure costs will remain within budget`,
          },
          {
            id: 'risks',
            title: 'Risks and Mitigation',
            content: `**Risk 1: Aggressive Timeline**
- Impact: High
- Probability: Medium
- Mitigation: Agile development with bi-weekly demos, prioritize MVP features

**Risk 2: Integration Complexity**
- Impact: Medium
- Probability: High
- Mitigation: Early integration testing, dedicated integration team

**Risk 3: Security Vulnerabilities**
- Impact: Critical
- Probability: Low
- Mitigation: Regular security audits, automated security testing, penetration testing

**Risk 4: Performance Issues at Scale**
- Impact: High
- Probability: Medium
- Mitigation: Load testing throughout development, auto-scaling infrastructure`,
          },
        ],
      },
      metadata: {
        author: 'Mike Rodriguez',
        created: new Date('2024-01-20'),
        version: '1.0',
      },
    };
  }

  /**
   * Get all sample documents
   */
  getAllSampleDocuments(): SampleDocument[] {
    return [
      this.getSampleBRD(),
      // Additional sample documents can be added here
    ];
  }

  /**
   * Get quick start workflow steps
   */
  getQuickStartWorkflow() {
    return {
      steps: [
        {
          id: 'upload',
          title: 'Upload Meeting Recording or Transcript',
          description: 'Drag and drop your meeting recording (audio/video) or transcript file',
          action: 'Upload Sample Transcript',
          estimatedTime: '30 seconds',
        },
        {
          id: 'template',
          title: 'Choose Document Template',
          description: 'Select the type of document you want to generate (BRD, PRD, PDD, SDD, or ADLC)',
          action: 'Select BRD Template',
          estimatedTime: '10 seconds',
        },
        {
          id: 'generate',
          title: 'AI Processing',
          description: 'Our AI analyzes your content and extracts requirements with citations',
          action: 'Generate Document',
          estimatedTime: '2-3 minutes',
        },
        {
          id: 'edit',
          title: 'Review and Edit',
          description: 'Review the generated document in split-view editor with inline citations',
          action: 'Open Editor',
          estimatedTime: '5-10 minutes',
        },
        {
          id: 'export',
          title: 'Export and Share',
          description: 'Export to PDF/DOCX or integrate with Confluence/Jira',
          action: 'Export Document',
          estimatedTime: '30 seconds',
        },
      ],
      totalEstimatedTime: '10-15 minutes',
    };
  }

  /**
   * Get onboarding tour steps
   */
  getOnboardingTour() {
    return {
      tours: [
        {
          id: 'welcome',
          title: 'Welcome to AutoBotZ PM',
          description: 'Transform meeting recordings into professional requirements documents in minutes',
          highlights: [
            'AI-powered requirement extraction',
            'Professional document templates',
            'Real-time collaboration',
            'Export to multiple formats',
          ],
        },
        {
          id: 'upload',
          title: 'Upload Your Content',
          description: 'Start by uploading a meeting recording, transcript, or existing document',
          target: '#file-upload-zone',
          position: 'bottom',
        },
        {
          id: 'templates',
          title: 'Choose Your Template',
          description: 'Select from BRD, PRD, PDD, SDD, or ADLC templates',
          target: '#template-selector',
          position: 'right',
        },
        {
          id: 'processing',
          title: 'Watch the Magic Happen',
          description: 'Our AI extracts requirements, identifies stakeholders, and generates citations',
          target: '#processing-status',
          position: 'left',
        },
        {
          id: 'editor',
          title: 'Split-View Editor',
          description: 'Review AI-generated content on the left, edit on the right with inline citations',
          target: '#split-view-editor',
          position: 'top',
        },
        {
          id: 'export',
          title: 'Export and Integrate',
          description: 'Export to PDF/DOCX or push directly to Confluence and Jira',
          target: '#export-menu',
          position: 'bottom',
        },
      ],
    };
  }
}
