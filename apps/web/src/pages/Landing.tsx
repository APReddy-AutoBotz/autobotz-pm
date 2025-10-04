import React from 'react';
import { Hero } from './sections/Hero';
import { ValuePillars } from './sections/ValuePillars';
import { HowItWorks } from './sections/HowItWorks';
import { Security } from './sections/Security';
import { Pricing } from './sections/Pricing';
import { Footer } from './sections/Footer';
import { Navigation } from './sections/Navigation';

export const Landing: React.FC = () => {
  return (
    <div className="min-h-screen bg-brand-paper">
      <Navigation />
      <main>
        <Hero />
        <ValuePillars />
        <HowItWorks />
        <Security />
        <Pricing />
      </main>
      <Footer />
    </div>
  );
};