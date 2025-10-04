import React from 'react';
import { Shield, Download, Server, Lock, Database, CheckCircle } from 'lucide-react';
import content from '../../content/content.json';

export const Security: React.FC = () => {
  const { security } = content;

  const securityFeatures = [
    {
      icon: Server,
      title: "Self-hosted by design",
      description: "Docker or single binary; bring your own domain.",
      details: ["Docker Compose ready", "Single binary deployment", "Custom domain support", "No vendor lock-in"]
    },
    {
      icon: Database,
      title: "Own your data", 
      description: "Export everything (CSV/JSON/BPMN/Markdown).",
      details: ["Complete data export", "Multiple formats", "No proprietary formats", "Migration friendly"]
    },
    {
      icon: Shield,
      title: "Operational safeguards",
      description: "Backups, restore runbook, health checks, audit trails.",
      details: ["Automated backups", "Disaster recovery", "Health monitoring", "Audit logging"]
    }
  ];

  return (
    <section id="security" className="py-20 sm:py-32 bg-gradient-to-br from-deep-navy to-oxford-blue">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-8 inline-flex items-center rounded-full bg-enterprise-gold/10 px-4 py-2 text-sm font-medium text-enterprise-gold ring-1 ring-enterprise-gold/20">
            <Lock className="mr-2 h-4 w-4" />
            <span>Enterprise Security</span>
          </div>
          
          <h2 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
            {security.title}
          </h2>
          <p className="mt-6 text-lg leading-8 text-gray-300">
            Built for organizations that take security seriously. Your data stays on your infrastructure, under your control.
          </p>
        </div>

        <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
          <div className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-3">
            {securityFeatures.map((feature, index) => {
              const Icon = feature.icon;
              
              return (
                <div 
                  key={index}
                  className="group relative flex flex-col items-start p-8 bg-white/5 backdrop-blur-sm rounded-2xl ring-1 ring-white/10 transition-all hover:bg-white/10 hover:-translate-y-1"
                >
                  {/* Icon */}
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-enterprise-gold to-enterprise-gold/80 shadow-lg">
                    <Icon className="h-8 w-8 text-deep-navy" />
                  </div>

                  {/* Content */}
                  <h3 className="text-xl font-bold leading-7 text-white mb-4">
                    {feature.title}
                  </h3>
                  <p className="text-base leading-7 text-gray-300 mb-6">
                    {feature.description}
                  </p>

                  {/* Feature List */}
                  <ul className="space-y-2">
                    {feature.details.map((detail, detailIndex) => (
                      <li key={detailIndex} className="flex items-center text-sm text-gray-400">
                        <CheckCircle className="mr-2 h-4 w-4 text-success" />
                        {detail}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compliance Badges */}
        <div className="mt-16 text-center">
          <p className="text-sm text-gray-400 mb-8">Designed for compliance with enterprise standards</p>
          <div className="flex flex-wrap justify-center gap-8 opacity-60">
            <div className="flex items-center gap-2 text-gray-400">
              <Shield className="h-5 w-5" />
              <span className="text-sm font-medium">SOC 2 Ready</span>
            </div>
            <div className="flex items-center gap-2 text-gray-400">
              <Lock className="h-5 w-5" />
              <span className="text-sm font-medium">GDPR Compliant</span>
            </div>
            <div className="flex items-center gap-2 text-gray-400">
              <Database className="h-5 w-5" />
              <span className="text-sm font-medium">Data Residency</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};