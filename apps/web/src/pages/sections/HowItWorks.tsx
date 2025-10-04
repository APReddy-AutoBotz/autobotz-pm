import React from 'react';
import { ArrowRight } from 'lucide-react';
import content from '../../content/content.json';

export const HowItWorks: React.FC = () => {
  const { howItWorks } = content;

  return (
    <section className="py-20 sm:py-32 bg-white">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-black tracking-tight text-ink sm:text-4xl lg:text-5xl">
            How it works
          </h2>
          <p className="mt-6 text-lg leading-8 text-cool-gray">
            From chaos to clarity in three simple steps. No complex setup, no lengthy onboarding.
          </p>
        </div>

        <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-6xl">
          <div className="grid grid-cols-1 gap-x-8 gap-y-16 lg:grid-cols-3">
            {howItWorks.steps.map((step, index) => (
              <div key={`step-${step.number || index}`} className="relative flex flex-col items-center text-center">
                {/* Step Number */}
                <div className="mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-enterprise-gold to-enterprise-gold/80 shadow-lg">
                  <span className="text-2xl font-black text-deep-navy">
                    {step.number}
                  </span>
                </div>

                {/* Arrow (except for last item) */}
                {index < howItWorks.steps.length - 1 && (
                  <div className="absolute top-10 left-1/2 hidden lg:block lg:left-full lg:-translate-x-1/2 lg:translate-x-8">
                    <ArrowRight className="h-6 w-6 text-cool-gray" />
                  </div>
                )}

                {/* Content */}
                <h3 className="text-xl font-bold leading-7 text-ink mb-4">
                  {step.title}
                </h3>
                <p className="text-base leading-7 text-cool-gray max-w-xs">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="mt-16 text-center">
          <button className="inline-flex items-center justify-center rounded-2xl bg-deep-navy px-8 py-4 text-base font-bold text-white transition-all hover:bg-oxford-blue hover:scale-105 focus:outline-none focus:ring-4 focus:ring-deep-navy/20">
            Start your free trial
            <ArrowRight className="ml-2 h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
};