export interface SSOConfig {
  provider: 'saml' | 'oidc';
  entityId: string;
  ssoUrl: string;
  certificate: string;
  attributeMapping: {
    email: string;
    firstName: string;
    lastName: string;
    groups?: string;
  };
  jitProvisioning: boolean;
  organizationId: string;
  enabled: boolean;
}

export interface SAMLResponse {
  nameId: string;
  attributes: Record<string, string | string[]>;
  sessionIndex?: string;
  issuer: string;
}

export interface OIDCTokens {
  accessToken: string;
  idToken: string;
  refreshToken?: string;
  expiresIn: number;
}

export interface OIDCUserInfo {
  sub: string;
  email: string;
  given_name?: string;
  family_name?: string;
  groups?: string[];
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    name: string;
    orgId: string;
    ssoId?: string;
  };
  token: string;
  refreshToken?: string;
  isNewUser: boolean;
}

export interface JITProvisioningData {
  email: string;
  firstName: string;
  lastName: string;
  groups?: string[];
  ssoId: string;
  organizationId: string;
}