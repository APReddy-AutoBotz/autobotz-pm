// SDK Generation Service for multiple programming languages
import { SDKConfig, SDKLanguage } from './types';
import fs from 'fs/promises';
import path from 'path';

export class SDKGenerator {
  
  // Generate SDK for specified language
  async generateSDK(config: SDKConfig, openApiSpec: any): Promise<{
    files: Record<string, string>;
    packageInfo: any;
  }> {
    switch (config.language) {
      case 'typescript':
        return this.generateTypeScriptSDK(config, openApiSpec);
      case 'javascript':
        return this.generateJavaScriptSDK(config, openApiSpec);
      case 'python':
        return this.generatePythonSDK(config, openApiSpec);
      case 'go':
        return this.generateGoSDK(config, openApiSpec);
      default:
        throw new Error(`Unsupported SDK language: ${config.language}`);
    }
  }

  // TypeScript SDK Generation
  private async generateTypeScriptSDK(config: SDKConfig, spec: any): Promise<{
    files: Record<string, string>;
    packageInfo: any;
  }> {
    const files: Record<string, string> = {};

    // Generate types from OpenAPI spec
    files['src/types.ts'] = this.generateTypeScriptTypes(spec);
    
    // Generate API client
    files['src/client.ts'] = this.generateTypeScriptClient(spec, config);
    
    // Generate individual service classes
    const services = this.extractServices(spec);
    for (const [serviceName, endpoints] of Object.entries(services)) {
      files[`src/services/${serviceName}.ts`] = this.generateTypeScriptService(
        serviceName,
        endpoints as any,
        config
      );
    }

    // Generate main index file
    files['src/index.ts'] = this.generateTypeScriptIndex(services);

    // Generate package.json
    const packageInfo = {
      name: config.packageName,
      version: config.version,
      description: config.description || `${config.packageName} TypeScript SDK`,
      main: 'dist/index.js',
      types: 'dist/index.d.ts',
      scripts: {
        build: 'tsc',
        test: 'jest',
        prepublishOnly: 'npm run build'
      },
      dependencies: {
        axios: '^1.0.0'
      },
      devDependencies: {
        '@types/node': '^18.0.0',
        typescript: '^4.9.0',
        jest: '^29.0.0',
        '@types/jest': '^29.0.0'
      },
      author: config.author,
      license: config.license || 'MIT',
      repository: config.repository
    };

    files['package.json'] = JSON.stringify(packageInfo, null, 2);
    files['tsconfig.json'] = this.generateTypeScriptConfig();
    files['README.md'] = this.generateReadme(config, 'typescript');

    return { files, packageInfo };
  }

  // JavaScript SDK Generation
  private async generateJavaScriptSDK(config: SDKConfig, spec: any): Promise<{
    files: Record<string, string>;
    packageInfo: any;
  }> {
    const files: Record<string, string> = {};

    // Generate main client
    files['src/client.js'] = this.generateJavaScriptClient(spec, config);
    
    // Generate individual service classes
    const services = this.extractServices(spec);
    for (const [serviceName, endpoints] of Object.entries(services)) {
      files[`src/services/${serviceName}.js`] = this.generateJavaScriptService(
        serviceName,
        endpoints as any,
        config
      );
    }

    // Generate main index file
    files['src/index.js'] = this.generateJavaScriptIndex(services);

    // Generate package.json
    const packageInfo = {
      name: config.packageName,
      version: config.version,
      description: config.description || `${config.packageName} JavaScript SDK`,
      main: 'src/index.js',
      scripts: {
        test: 'jest'
      },
      dependencies: {
        axios: '^1.0.0'
      },
      devDependencies: {
        jest: '^29.0.0'
      },
      author: config.author,
      license: config.license || 'MIT',
      repository: config.repository
    };

    files['package.json'] = JSON.stringify(packageInfo, null, 2);
    files['README.md'] = this.generateReadme(config, 'javascript');

    return { files, packageInfo };
  }

  // Python SDK Generation
  private async generatePythonSDK(config: SDKConfig, spec: any): Promise<{
    files: Record<string, string>;
    packageInfo: any;
  }> {
    const files: Record<string, string> = {};

    // Generate main client
    files['src/client.py'] = this.generatePythonClient(spec, config);
    
    // Generate individual service classes
    const services = this.extractServices(spec);
    for (const [serviceName, endpoints] of Object.entries(services)) {
      files[`src/services/${serviceName}.py`] = this.generatePythonService(
        serviceName,
        endpoints as any,
        config
      );
    }

    // Generate __init__.py files
    files['src/__init__.py'] = this.generatePythonInit(services);
    files['src/services/__init__.py'] = '';

    // Generate setup.py
    const packageInfo = {
      name: config.packageName.replace(/-/g, '_'),
      version: config.version,
      description: config.description || `${config.packageName} Python SDK`,
      author: config.author,
      license: config.license || 'MIT',
      install_requires: ['requests>=2.25.0'],
      python_requires: '>=3.7'
    };

    files['setup.py'] = this.generatePythonSetup(packageInfo);
    files['requirements.txt'] = 'requests>=2.25.0';
    files['README.md'] = this.generateReadme(config, 'python');

    return { files, packageInfo };
  }

  // Go SDK Generation
  private async generateGoSDK(config: SDKConfig, spec: any): Promise<{
    files: Record<string, string>;
    packageInfo: any;
  }> {
    const files: Record<string, string> = {};

    // Generate main client
    files['client.go'] = this.generateGoClient(spec, config);
    
    // Generate types
    files['types.go'] = this.generateGoTypes(spec);

    // Generate individual service files
    const services = this.extractServices(spec);
    for (const [serviceName, endpoints] of Object.entries(services)) {
      files[`${serviceName.toLowerCase()}.go`] = this.generateGoService(
        serviceName,
        endpoints as any,
        config
      );
    }

    // Generate go.mod
    const packageInfo = {
      module: config.packageName,
      version: config.version,
      goVersion: '1.19'
    };

    files['go.mod'] = this.generateGoMod(packageInfo);
    files['README.md'] = this.generateReadme(config, 'go');

    return { files, packageInfo };
  }

  // Helper methods for TypeScript generation
  private generateTypeScriptTypes(spec: any): string {
    let types = `// Generated types from OpenAPI specification\n\n`;
    
    // Generate interfaces from schemas
    if (spec.components?.schemas) {
      for (const [name, schema] of Object.entries(spec.components.schemas)) {
        types += this.generateTypeScriptInterface(name, schema as any);
      }
    }

    return types;
  }

  private generateTypeScriptInterface(name: string, schema: any): string {
    let interface_ = `export interface ${name} {\n`;
    
    if (schema.properties) {
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        const optional = !schema.required?.includes(propName) ? '?' : '';
        const type = this.mapOpenAPITypeToTypeScript(propSchema as any);
        interface_ += `  ${propName}${optional}: ${type};\n`;
      }
    }
    
    interface_ += `}\n\n`;
    return interface_;
  }

  private generateTypeScriptClient(spec: any, config: SDKConfig): string {
    return `// Generated API client
import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

export class ${this.toPascalCase(config.packageName)}Client {
  private client: AxiosInstance;

  constructor(baseURL: string, apiKey?: string) {
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey && { 'Authorization': \`Bearer \${apiKey}\` })
      }
    });
  }

  async request<T>(config: AxiosRequestConfig): Promise<T> {
    const response = await this.client.request(config);
    return response.data;
  }
}
`;
  }

  private generateTypeScriptService(serviceName: string, endpoints: any[], config: SDKConfig): string {
    let service = `// Generated ${serviceName} service
import { ${this.toPascalCase(config.packageName)}Client } from '../client';

export class ${this.toPascalCase(serviceName)}Service {
  constructor(private client: ${this.toPascalCase(config.packageName)}Client) {}

`;

    for (const endpoint of endpoints) {
      service += this.generateTypeScriptMethod(endpoint);
    }

    service += `}\n`;
    return service;
  }

  private generateTypeScriptMethod(endpoint: any): string {
    const methodName = this.generateMethodName(endpoint.operationId || endpoint.path);
    const params = this.extractParameters(endpoint);
    
    return `  async ${methodName}(${params}): Promise<any> {
    return this.client.request({
      method: '${endpoint.method.toUpperCase()}',
      url: '${endpoint.path}',
      ${endpoint.method !== 'get' ? 'data: body,' : ''}
    });
  }

`;
  }

  private generateTypeScriptIndex(services: Record<string, any>): string {
    let index = `// Generated SDK index
export * from './types';
export * from './client';

`;

    for (const serviceName of Object.keys(services)) {
      index += `export * from './services/${serviceName}';\n`;
    }

    return index;
  }

  private generateTypeScriptConfig(): string {
    return `{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}`;
  }

  // Helper methods for other languages would be similar...
  private generateJavaScriptClient(spec: any, config: SDKConfig): string {
    return `// Generated JavaScript API client
const axios = require('axios');

class ${this.toPascalCase(config.packageName)}Client {
  constructor(baseURL, apiKey) {
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey && { 'Authorization': \`Bearer \${apiKey}\` })
      }
    });
  }

  async request(config) {
    const response = await this.client.request(config);
    return response.data;
  }
}

module.exports = { ${this.toPascalCase(config.packageName)}Client };
`;
  }

  private generateJavaScriptService(serviceName: string, endpoints: any[], config: SDKConfig): string {
    // Similar to TypeScript but without types
    return `// Generated ${serviceName} service (JavaScript implementation)`;
  }

  private generateJavaScriptIndex(services: Record<string, any>): string {
    return `// Generated JavaScript SDK index`;
  }

  // Python generation helpers
  private generatePythonClient(spec: any, config: SDKConfig): string {
    return `"""Generated Python API client"""
import requests
from typing import Dict, Any, Optional

class ${this.toPascalCase(config.packageName)}Client:
    def __init__(self, base_url: str, api_key: Optional[str] = None):
        self.base_url = base_url
        self.session = requests.Session()
        if api_key:
            self.session.headers.update({'Authorization': f'Bearer {api_key}'})
        self.session.headers.update({'Content-Type': 'application/json'})

    def request(self, method: str, path: str, **kwargs) -> Dict[str, Any]:
        url = f"{self.base_url}{path}"
        response = self.session.request(method, url, **kwargs)
        response.raise_for_status()
        return response.json()
`;
  }

  private generatePythonService(serviceName: string, endpoints: any[], config: SDKConfig): string {
    return `"""Generated ${serviceName} service"""`;
  }

  private generatePythonInit(services: Record<string, any>): string {
    return `"""Generated Python SDK"""`;
  }

  private generatePythonSetup(packageInfo: any): string {
    return `from setuptools import setup, find_packages

setup(
    name="${packageInfo.name}",
    version="${packageInfo.version}",
    description="${packageInfo.description}",
    author="${packageInfo.author}",
    license="${packageInfo.license}",
    packages=find_packages(),
    install_requires=${JSON.stringify(packageInfo.install_requires)},
    python_requires="${packageInfo.python_requires}"
)`;
  }

  // Go generation helpers
  private generateGoClient(spec: any, config: SDKConfig): string {
    return `// Generated Go API client
package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "net/http"
)

type Client struct {
    BaseURL string
    APIKey  string
    client  *http.Client
}

func NewClient(baseURL, apiKey string) *Client {
    return &Client{
        BaseURL: baseURL,
        APIKey:  apiKey,
        client:  &http.Client{},
    }
}
`;
  }

  private generateGoTypes(spec: any): string {
    return `// Generated Go types`;
  }

  private generateGoService(serviceName: string, endpoints: any[], config: SDKConfig): string {
    return `// Generated ${serviceName} service`;
  }

  private generateGoMod(packageInfo: any): string {
    return `module ${packageInfo.module}

go ${packageInfo.goVersion}
`;
  }

  // Utility methods
  private extractServices(spec: any): Record<string, any[]> {
    const services: Record<string, any[]> = {};
    
    if (spec.paths) {
      for (const [path, methods] of Object.entries(spec.paths)) {
        for (const [method, operation] of Object.entries(methods as any)) {
          if (typeof operation === 'object' && operation.tags) {
            const serviceName = operation.tags[0] || 'default';
            if (!services[serviceName]) {
              services[serviceName] = [];
            }
            services[serviceName].push({
              path,
              method,
              ...operation
            });
          }
        }
      }
    }
    
    return services;
  }

  private generateMethodName(operationId: string): string {
    return operationId.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  }

  private extractParameters(endpoint: any): string {
    // Extract and format parameters for method signature
    return 'params?: any, body?: any';
  }

  private mapOpenAPITypeToTypeScript(schema: any): string {
    switch (schema.type) {
      case 'string': return 'string';
      case 'number': return 'number';
      case 'integer': return 'number';
      case 'boolean': return 'boolean';
      case 'array': return `${this.mapOpenAPITypeToTypeScript(schema.items)}[]`;
      case 'object': return 'Record<string, any>';
      default: return 'any';
    }
  }

  private toPascalCase(str: string): string {
    return str.replace(/(^\w|[-_]\w)/g, (match) => 
      match.replace(/[-_]/, '').toUpperCase()
    );
  }

  private generateReadme(config: SDKConfig, language: SDKLanguage): string {
    return `# ${config.packageName}

${config.description || `${config.packageName} SDK for ${language}`}

## Installation

${this.getInstallationInstructions(language, config.packageName)}

## Usage

${this.getUsageExample(language, config.packageName)}

## License

${config.license || 'MIT'}
`;
  }

  private getInstallationInstructions(language: SDKLanguage, packageName: string): string {
    switch (language) {
      case 'typescript':
      case 'javascript':
        return `\`\`\`bash
npm install ${packageName}
\`\`\``;
      case 'python':
        return `\`\`\`bash
pip install ${packageName.replace(/-/g, '_')}
\`\`\``;
      case 'go':
        return `\`\`\`bash
go get ${packageName}
\`\`\``;
      default:
        return 'Installation instructions not available';
    }
  }

  private getUsageExample(language: SDKLanguage, packageName: string): string {
    const className = this.toPascalCase(packageName);
    
    switch (language) {
      case 'typescript':
        return `\`\`\`typescript
import { ${className}Client } from '${packageName}';

const client = new ${className}Client('https://api.example.com', 'your-api-key');
\`\`\``;
      case 'javascript':
        return `\`\`\`javascript
const { ${className}Client } = require('${packageName}');

const client = new ${className}Client('https://api.example.com', 'your-api-key');
\`\`\``;
      case 'python':
        return `\`\`\`python
from ${packageName.replace(/-/g, '_')} import ${className}Client

client = ${className}Client('https://api.example.com', 'your-api-key')
\`\`\``;
      case 'go':
        return `\`\`\`go
import "${packageName}"

client := NewClient("https://api.example.com", "your-api-key")
\`\`\``;
      default:
        return 'Usage example not available';
    }
  }
}