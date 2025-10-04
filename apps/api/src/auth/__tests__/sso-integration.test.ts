import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { SAMLService } from '../sso/saml-service';
import { OIDCService } from '../sso/oidc-service';
import { UserService } from '../service';
import { AuditService } from '../../audit/service';
import { createSSORoutes } from '../sso/routes';
import express from 'express';

describe('SSO Integration Tests', () => {
  let app: express.Application;
  let prisma: PrismaClient;
  let samlService: SAMLService;
  let oidcService: OIDCService;
  let userService: UserService;
  let auditService: AuditService;
  let testOrgId: string;

  beforeEach(async () => {
    prisma = new PrismaClient();
    userService = new UserService(prisma);
    auditService = new AuditService(prisma);
    samlService = new SAMLService(userService, auditService);
    oidcService = new OIDCService(userService, auditService);

    app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    app.use('/auth/sso', createSSORoutes(samlService, oidcService, userService, auditService));

    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test SSO Org',
        slug: 'test-sso-org'
      }
    });
    testOrgId = org.id;
  });

  afterEach(async () => {
    await prisma.organization.deleteMany();
    await prisma.$disconnect();
  });

  describe('SAML Authentication', () => {
    it('should initiate SAML login', async () => {
      // Mock SAML service
      vi.spyOn(samlService, 'getLoginURL').mockResolvedValue('https://idp.example.com/saml/login?SAMLRequest=...');

      const response = await request(app)
        .get(`/auth/sso/saml/login/${testOrgId}`)
        .query({ relayState: '/dashboard' });

      expect(response.status).toBe(302);
      expect(response.headers.location).toContain('https://idp.example.com/saml/login');
    });

    it('should handle SAML assertion callback', async () => {
      const mockAuthResult = {
        user: {
          id: 'user123',
          email: 'test@example.com',
          name: 'Test User',
          orgId: testOrgId,
          ssoId: 'saml_user_123'
        },
        token: 'jwt_token_here',
        isNewUser: true
      };

      vi.spyOn(samlService, 'handleSAMLResponse').mockResolvedValue(mockAuthResult);

      const response = await request(app)
        .post(`/auth/sso/saml/acs/${testOrgId}`)
        .send({
          SAMLResponse: 'base64_encoded_saml_response',
          RelayState: '/dashboard'
        });

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('/dashboard');
      expect(response.headers['set-cookie']).toBeDefined();
    });

    it('should handle SAML authentication failure', async () => {
      vi.spyOn(samlService, 'handleSAMLResponse').mockRejectedValue(new Error('Invalid SAML response'));

      const response = await request(app)
        .post(`/auth/sso/saml/acs/${testOrgId}`)
        .send({
          SAMLResponse: 'invalid_saml_response'
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('SAML authentication failed');
    });
  });

  describe('OIDC Authentication', () => {
    it('should initiate OIDC login', async () => {
      const mockAuthUrl = {
        url: 'https://oidc.example.com/auth?client_id=...&redirect_uri=...',
        codeVerifier: 'session123'
      };

      vi.spyOn(oidcService, 'getAuthorizationURL').mockResolvedValue(mockAuthUrl);

      const response = await request(app)
        .get(`/auth/sso/oidc/login/${testOrgId}`)
        .query({ state: 'random_state' });

      expect(response.status).toBe(302);
      expect(response.headers.location).toContain('https://oidc.example.com/auth');
    });

    it('should handle OIDC callback', async () => {
      const mockAuthResult = {
        user: {
          id: 'user456',
          email: 'oidc@example.com',
          name: 'OIDC User',
          orgId: testOrgId,
          ssoId: 'oidc_user_456'
        },
        token: 'jwt_token_here',
        isNewUser: false
      };

      vi.spyOn(oidcService, 'handleCallback').mockResolvedValue(mockAuthResult);

      const response = await request(app)
        .get(`/auth/sso/oidc/callback/${testOrgId}`)
        .query({
          code: 'authorization_code',
          state: 'random_state'
        });

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('/dashboard');
      expect(response.headers['set-cookie']).toBeDefined();
    });

    it('should handle missing authorization code', async () => {
      const response = await request(app)
        .get(`/auth/sso/oidc/callback/${testOrgId}`)
        .query({ state: 'random_state' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Authorization code required');
    });
  });

  describe('SSO Configuration Management', () => {
    it('should allow admin to configure SSO', async () => {
      // Create admin user
      const adminUser = await prisma.user.create({
        data: {
          email: 'admin@example.com',
          name: 'Admin User',
          orgId: testOrgId,
          role: 'ADMIN'
        }
      });

      // Mock authentication middleware
      app.use((req, res, next) => {
        req.user = { id: adminUser.id, orgId: testOrgId, role: 'ADMIN' };
        next();
      });

      vi.spyOn(samlService, 'configureSAML').mockResolvedValue();

      const ssoConfig = {
        provider: 'saml',
        entityId: 'https://app.example.com/saml/metadata',
        ssoUrl: 'https://idp.example.com/saml/sso',
        certificate: 'MII...',
        attributeMapping: {
          email: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
          firstName: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname',
          lastName: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname'
        },
        jitProvisioning: true
      };

      const response = await request(app)
        .post(`/auth/sso/config/${testOrgId}`)
        .send(ssoConfig);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(samlService.configureSAML).toHaveBeenCalledWith(testOrgId, ssoConfig);
    });

    it('should return SSO metadata', async () => {
      const response = await request(app)
        .get(`/auth/sso/metadata/${testOrgId}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('entityId');
      expect(response.body).toHaveProperty('acsUrl');
      expect(response.body.acsUrl).toContain(`/auth/sso/saml/acs/${testOrgId}`);
    });
  });

  describe('Just-In-Time Provisioning', () => {
    it('should create new user on first SSO login', async () => {
      const jitUserData = {
        email: 'newuser@example.com',
        firstName: 'New',
        lastName: 'User',
        ssoId: 'sso_new_user',
        organizationId: testOrgId
      };

      vi.spyOn(userService, 'findBySSOId').mockResolvedValue(null);
      vi.spyOn(userService, 'findByEmail').mockResolvedValue(null);
      vi.spyOn(userService, 'createFromSSO').mockResolvedValue({
        id: 'new_user_id',
        email: jitUserData.email,
        name: `${jitUserData.firstName} ${jitUserData.lastName}`,
        orgId: testOrgId,
        ssoId: jitUserData.ssoId,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      const mockAuthResult = {
        user: {
          id: 'new_user_id',
          email: jitUserData.email,
          name: 'New User',
          orgId: testOrgId,
          ssoId: jitUserData.ssoId
        },
        token: 'jwt_token',
        isNewUser: true
      };

      vi.spyOn(samlService, 'handleSAMLResponse').mockResolvedValue(mockAuthResult);

      const response = await request(app)
        .post(`/auth/sso/saml/acs/${testOrgId}`)
        .send({
          SAMLResponse: 'saml_response_for_new_user'
        });

      expect(response.status).toBe(302);
      expect(userService.createFromSSO).toHaveBeenCalledWith(jitUserData);
    });

    it('should link existing user to SSO', async () => {
      const existingUser = await prisma.user.create({
        data: {
          email: 'existing@example.com',
          name: 'Existing User',
          orgId: testOrgId
        }
      });

      vi.spyOn(userService, 'findBySSOId').mockResolvedValue(null);
      vi.spyOn(userService, 'findByEmail').mockResolvedValue(existingUser);
      vi.spyOn(userService, 'linkSSO').mockResolvedValue({
        ...existingUser,
        ssoId: 'linked_sso_id'
      });

      const mockAuthResult = {
        user: {
          id: existingUser.id,
          email: existingUser.email,
          name: existingUser.name,
          orgId: testOrgId,
          ssoId: 'linked_sso_id'
        },
        token: 'jwt_token',
        isNewUser: false
      };

      vi.spyOn(samlService, 'handleSAMLResponse').mockResolvedValue(mockAuthResult);

      const response = await request(app)
        .post(`/auth/sso/saml/acs/${testOrgId}`)
        .send({
          SAMLResponse: 'saml_response_for_existing_user'
        });

      expect(response.status).toBe(302);
      expect(userService.linkSSO).toHaveBeenCalledWith(existingUser.id, 'linked_sso_id');
    });
  });
});