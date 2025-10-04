import React from 'react';
import { Zap, FileText, GitBranch, Shield } from 'lucide-react';
import content from '../../content/content.json';

const iconMap = {
  rocket: Zap,
  document: FileText,
  flow: GitBranch,
  analytics: Shield
};

export const ValuePillars: React.FC = () => {
  const { valuePillars } = content;

  return (
    <section id="features" className="py-20 sm:py-32 bg-off-white">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-black tracking-tight text-ink sm:text-4xl lg:text-5xl">
            Built for how teams actually work
          </h2>
          <p className="mt-6 text-lg leading-8 text-cool-gray">
            Stop wrestling with tools that don't understand your workflow. AutoBotZ PM adapts to your process, not the other way around.
          </p>
        </div>

        <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
          <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-4">
            {valuePillars.map((pillar, index) => {
              const Icon = iconMap[pillar.icon as keyof typeof iconMap];
              
              return (
                <div 
                  key={index} 
                  className="group relative flex flex-col items-start p-8 bg-white rounded-2xl shadow-sm ring-1 ring-gray-900/5 transition-all hover:shadow-lg hover:-translate-y-1"
                >
                  {/* Icon */}
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-enterprise-gold to-enterprise-gold/80 shadow-lg">
                    <Icon className="h-8 w-8 text-ink" />
                  </div>

                  {/* Content */}
                  <dt className="text-xl font-bold leading-7 text-ink mb-4">
                    {pillar.title}
                  </dt>
                  <dd className="text-base leading-7 text-cool-gray">
                    {pillar.description}
                  </dd>

                  {/* Hover Effect */}
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-enterprise-gold/5 to-oxford-blue/5 opacity-0 transition-opacity group-hover:opacity-100"></div>
                </div>
              );
            })}
          </dl>
        </div>
      </div>
    </section>
  );
};