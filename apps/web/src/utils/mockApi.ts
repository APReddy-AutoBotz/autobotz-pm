// Mock API responses for development
export const mockApiResponses = {
  '/api/organizations/current': {
    data: {
      id: '1',
      name: 'Demo Organization',
      slug: 'demo-org',
      settings: {
        theme: 'light',
        timezone: 'UTC'
      }
    }
  },
  '/api/templates': {
    data: []
  },
  '/api/branding': {
    data: {
      primaryColor: '#3B82F6',
      secondaryColor: '#6B7280',
      accentColor: '#10B981',
      fontFamily: 'Inter, sans-serif',
      headerStyle: 'modern'
    }
  }
};

export function getMockResponse(url: string) {
  return mockApiResponses[url] || { data: null };
}
