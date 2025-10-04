import { Router } from 'express';
import { SCIMService } from './service';
import { SCIM_SCHEMAS } from './types';
import { requireSCIMAuth } from './middleware';
import { logger } from '../../lib/logger';

export function createSCIMRoutes(scimService: SCIMService): Router {
  const router = Router();

  // Apply SCIM authentication to all routes
  router.use(requireSCIMAuth);

  // Service Provider Configuration
  router.get('/ServiceProviderConfig', (req, res) => {
    res.json({
      schemas: ['urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig'],
      documentationUri: 'https://docs.autobotz.com/scim',
      patch: {
        supported: true
      },
      bulk: {
        supported: false,
        maxOperations: 0,
        maxPayloadSize: 0
      },
      filter: {
        supported: true,
        maxResults: 100
      },
      changePassword: {
        supported: false
      },
      sort: {
        supported: false
      },
      etag: {
        supported: false
      },
      authenticationSchemes: [{
        type: 'httpbasic',
        name: 'HTTP Basic',
        description: 'Authentication scheme using HTTP Basic',
        specUri: 'http://www.rfc-editor.org/info/rfc2617',
        documentationUri: 'https://docs.autobotz.com/scim/auth'
      }],
      meta: {
        location: '/scim/v2/ServiceProviderConfig',
        resourceType: 'ServiceProviderConfig'
      }
    });
  });

  // Resource Types
  router.get('/ResourceTypes', (req, res) => {
    res.json({
      schemas: [SCIM_SCHEMAS.LIST_RESPONSE],
      totalResults: 2,
      startIndex: 1,
      itemsPerPage: 2,
      Resources: [
        {
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'],
          id: 'User',
          name: 'User',
          endpoint: '/Users',
          description: 'User Account',
          schema: SCIM_SCHEMAS.USER,
          meta: {
            location: '/scim/v2/ResourceTypes/User',
            resourceType: 'ResourceType'
          }
        },
        {
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'],
          id: 'Group',
          name: 'Group',
          endpoint: '/Groups',
          description: 'Group',
          schema: SCIM_SCHEMAS.GROUP,
          meta: {
            location: '/scim/v2/ResourceTypes/Group',
            resourceType: 'ResourceType'
          }
        }
      ]
    });
  });

  // Schemas
  router.get('/Schemas', (req, res) => {
    res.json({
      schemas: [SCIM_SCHEMAS.LIST_RESPONSE],
      totalResults: 2,
      startIndex: 1,
      itemsPerPage: 2,
      Resources: [
        {
          id: SCIM_SCHEMAS.USER,
          name: 'User',
          description: 'User Account',
          attributes: [
            {
              name: 'userName',
              type: 'string',
              multiValued: false,
              description: 'Unique identifier for the User',
              required: true,
              caseExact: false,
              mutability: 'readWrite',
              returned: 'default',
              uniqueness: 'server'
            },
            {
              name: 'name',
              type: 'complex',
              multiValued: false,
              description: 'The components of the user\'s real name',
              required: false,
              subAttributes: [
                {
                  name: 'formatted',
                  type: 'string',
                  multiValued: false,
                  description: 'The full name',
                  required: false,
                  caseExact: false,
                  mutability: 'readWrite',
                  returned: 'default',
                  uniqueness: 'none'
                },
                {
                  name: 'familyName',
                  type: 'string',
                  multiValued: false,
                  description: 'The family name',
                  required: false,
                  caseExact: false,
                  mutability: 'readWrite',
                  returned: 'default',
                  uniqueness: 'none'
                },
                {
                  name: 'givenName',
                  type: 'string',
                  multiValued: false,
                  description: 'The given name',
                  required: false,
                  caseExact: false,
                  mutability: 'readWrite',
                  returned: 'default',
                  uniqueness: 'none'
                }
              ],
              mutability: 'readWrite',
              returned: 'default',
              uniqueness: 'none'
            },
            {
              name: 'emails',
              type: 'complex',
              multiValued: true,
              description: 'Email addresses for the user',
              required: false,
              subAttributes: [
                {
                  name: 'value',
                  type: 'string',
                  multiValued: false,
                  description: 'Email addresses for the user',
                  required: false,
                  caseExact: false,
                  mutability: 'readWrite',
                  returned: 'default',
                  uniqueness: 'none'
                },
                {
                  name: 'type',
                  type: 'string',
                  multiValued: false,
                  description: 'A label indicating the attribute\'s function',
                  required: false,
                  caseExact: false,
                  mutability: 'readWrite',
                  returned: 'default',
                  uniqueness: 'none'
                },
                {
                  name: 'primary',
                  type: 'boolean',
                  multiValued: false,
                  description: 'A Boolean value indicating the \'primary\' or preferred attribute value',
                  required: false,
                  mutability: 'readWrite',
                  returned: 'default',
                  uniqueness: 'none'
                }
              ],
              mutability: 'readWrite',
              returned: 'default',
              uniqueness: 'none'
            },
            {
              name: 'active',
              type: 'boolean',
              multiValued: false,
              description: 'A Boolean value indicating the User\'s administrative status',
              required: false,
              mutability: 'readWrite',
              returned: 'default',
              uniqueness: 'none'
            }
          ],
          meta: {
            resourceType: 'Schema',
            location: `/scim/v2/Schemas/${SCIM_SCHEMAS.USER}`
          }
        },
        {
          id: SCIM_SCHEMAS.GROUP,
          name: 'Group',
          description: 'Group',
          attributes: [
            {
              name: 'displayName',
              type: 'string',
              multiValued: false,
              description: 'A human-readable name for the Group',
              required: true,
              caseExact: false,
              mutability: 'readWrite',
              returned: 'default',
              uniqueness: 'none'
            },
            {
              name: 'members',
              type: 'complex',
              multiValued: true,
              description: 'A list of members of the Group',
              required: false,
              subAttributes: [
                {
                  name: 'value',
                  type: 'string',
                  multiValued: false,
                  description: 'Identifier of the member of this Group',
                  required: false,
                  caseExact: false,
                  mutability: 'immutable',
                  returned: 'default',
                  uniqueness: 'none'
                },
                {
                  name: 'display',
                  type: 'string',
                  multiValued: false,
                  description: 'A human-readable name for the Group member',
                  required: false,
                  caseExact: false,
                  mutability: 'immutable',
                  returned: 'default',
                  uniqueness: 'none'
                }
              ],
              mutability: 'readWrite',
              returned: 'default',
              uniqueness: 'none'
            }
          ],
          meta: {
            resourceType: 'Schema',
            location: `/scim/v2/Schemas/${SCIM_SCHEMAS.GROUP}`
          }
        }
      ]
    });
  });

  // Users endpoint
  router.get('/Users', async (req, res) => {
    try {
      const { startIndex = 1, count = 20, filter } = req.query;
      const organizationId = req.scimOrg.id;

      const result = await scimService.listUsers(
        organizationId,
        parseInt(startIndex as string),
        parseInt(count as string),
        filter as string
      );

      res.json(result);
    } catch (error) {
      logger.error('SCIM list users failed', { error: error.message });
      res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
    }
  });

  router.post('/Users', async (req, res) => {
    try {
      const organizationId = req.scimOrg.id;
      const scimUser = req.body;

      const createdUser = await scimService.createUser(scimUser, organizationId);
      res.status(201).json(createdUser);
    } catch (error) {
      logger.error('SCIM create user failed', { error: error.message });
      
      if (error.message.includes('already exists')) {
        res.status(409).json(scimService.createSCIMError('409', 'User already exists', 'uniqueness'));
      } else if (error.message.includes('required')) {
        res.status(400).json(scimService.createSCIMError('400', error.message, 'invalidValue'));
      } else {
        res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
      }
    }
  });

  router.get('/Users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = req.scimOrg.id;

      const user = await scimService.getUser(id, organizationId);
      res.json(user);
    } catch (error) {
      logger.error('SCIM get user failed', { error: error.message });
      
      if (error.message.includes('not found')) {
        res.status(404).json(scimService.createSCIMError('404', 'User not found'));
      } else {
        res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
      }
    }
  });

  router.put('/Users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = req.scimOrg.id;
      const scimUser = req.body;

      const updatedUser = await scimService.updateUser(id, scimUser, organizationId);
      res.json(updatedUser);
    } catch (error) {
      logger.error('SCIM update user failed', { error: error.message });
      
      if (error.message.includes('not found')) {
        res.status(404).json(scimService.createSCIMError('404', 'User not found'));
      } else {
        res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
      }
    }
  });

  router.patch('/Users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = req.scimOrg.id;
      const patchRequest = req.body;

      const updatedUser = await scimService.patchUser(id, patchRequest, organizationId);
      res.json(updatedUser);
    } catch (error) {
      logger.error('SCIM patch user failed', { error: error.message });
      
      if (error.message.includes('not found')) {
        res.status(404).json(scimService.createSCIMError('404', 'User not found'));
      } else {
        res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
      }
    }
  });

  router.delete('/Users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = req.scimOrg.id;

      await scimService.deleteUser(id, organizationId);
      res.status(204).send();
    } catch (error) {
      logger.error('SCIM delete user failed', { error: error.message });
      
      if (error.message.includes('not found')) {
        res.status(404).json(scimService.createSCIMError('404', 'User not found'));
      } else {
        res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
      }
    }
  });

  // Groups endpoint
  router.get('/Groups', async (req, res) => {
    try {
      const { startIndex = 1, count = 20 } = req.query;
      const organizationId = req.scimOrg.id;

      const result = await scimService.listGroups(
        organizationId,
        parseInt(startIndex as string),
        parseInt(count as string)
      );

      res.json(result);
    } catch (error) {
      logger.error('SCIM list groups failed', { error: error.message });
      res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
    }
  });

  router.post('/Groups', async (req, res) => {
    try {
      const organizationId = req.scimOrg.id;
      const scimGroup = req.body;

      const createdGroup = await scimService.createGroup(scimGroup, organizationId);
      res.status(201).json(createdGroup);
    } catch (error) {
      logger.error('SCIM create group failed', { error: error.message });
      res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
    }
  });

  router.get('/Groups/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = req.scimOrg.id;

      const group = await scimService.getGroup(id, organizationId);
      res.json(group);
    } catch (error) {
      logger.error('SCIM get group failed', { error: error.message });
      
      if (error.message.includes('not found')) {
        res.status(404).json(scimService.createSCIMError('404', 'Group not found'));
      } else {
        res.status(500).json(scimService.createSCIMError('500', 'Internal server error'));
      }
    }
  });

  return router;
}