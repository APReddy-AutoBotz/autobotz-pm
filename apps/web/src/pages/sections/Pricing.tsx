import React from 'react';
import { Check, ArrowRight, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import content from '../../content/content.json';

export const Pricing: React.FC = () => {
  const { pricing } = content;
  const navigate = useNavigate();

  const handlePlanSelect = (planName: string) => {
    if (planName === 'Community') {
      navigate('/app/register?plan=community');
    } else {
      navigate('/app/login?intent=sales');
    }
  };

  return (
    <section id="pricing" className="py-20 sm:py-32 bg-off-white">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-black tracking-tight text-ink sm:text-4xl lg:text-5xl">
            Simple, transparent pricing
          </h2>
          <p className="mt-6 text-lg leading-8 text-cool-gray">
            Choose the plan that fits your team. Start free, scale when you're ready.
          </p>
        </div>

        <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-6xl">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {pricing.plans.map((plan: any, index: number) => (
              <div 
                key={index}
                className={`relative flex flex-col rounded-2xl p-8 shadow-sm ring-1 transition-all hover:shadow-lg hover:-translate-y-1 ${
                  plan.popular 
                    ? 'bg-deep-navy ring-deep-navy text-white scale-105' 
                    : 'bg-white ring-gray-900/5'
                }`}
              >
                {/* Popular Badge */}
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <div className="inline-flex items-center rounded-full bg-enterprise-gold px-4 py-2 text-sm font-bold text-deep-navy">
                      <Star className="mr-1 h-4 w-4" />
                      Most Popular
                    </div>
                  </div>
                )}

                {/* Plan Header */}
                <div className="mb-8">
                  <h3 className={`text-2xl font-bold ${plan.popular ? 'text-white' : 'text-ink'}`}>
                    {plan.name}
                  </h3>
                  <p className={`mt-2 text-sm ${plan.popular ? 'text-gray-300' : 'text-cool-gray'}`}>
                    {plan.description}
                  </p>
                  <div className="mt-6">
                    <span className={`text-4xl font-black ${plan.popular ? 'text-white' : 'text-ink'}`}>
                      {plan.price}
                    </span>
                  </div>
                </div>

                {/* Features */}
                <ul className="mb-8 flex-1 space-y-4">
                  {plan.features.map((feature: string, featureIndex: number) => (
                    <li key={featureIndex} className="flex items-start">
                      <Check className={`mr-3 h-5 w-5 flex-shrink-0 ${
                        plan.popular ? 'text-enterprise-gold' : 'text-success'
                      }`} />
                      <span className={`text-sm ${plan.popular ? 'text-gray-300' : 'text-cool-gray'}`}>
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <button 
                  onClick={() => handlePlanSelect(plan.name)}
                  className={`group inline-flex h-12 w-full items-center justify-center rounded-2xl px-6 py-3 text-base font-bold transition-all focus:outline-none focus:ring-4 ${
                    plan.popular
                      ? 'bg-enterprise-gold text-deep-navy hover:bg-enterprise-gold/90 hover:scale-105 focus:ring-enterprise-gold/20'
                      : 'bg-deep-navy text-white hover:bg-oxford-blue hover:scale-105 focus:ring-deep-navy/20'
                  }`}
                >
                  {plan.cta}
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Note */}
        <div className="mt-16 text-center">
          <p className="text-sm text-cool-gray">
            Questions about pricing? <a href="#contact" className="font-semibold text-enterprise-gold hover:text-enterprise-gold/80">Contact our sales team</a> for custom enterprise packages.
          </p>
        </div>
      </div>
    </section>
  );
};