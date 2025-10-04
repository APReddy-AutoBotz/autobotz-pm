import React from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui';
import content from '../../content/content.json';

export const Hero: React.FC = () => {
  const { hero } = content;
  const navigate = useNavigate();

  const handleGetDemo = () => {
    // Route to login page with demo intent
    navigate('/app/login?intent=demo');
  };

  const handleLiveTour = () => {
    // Route to login page with tour intent
    navigate('/app/login?intent=tour');
  };

  return (
    <section className="py-20 lg:py-32 bg-gradient-to-br from-brand-paper to-brand-primary/5">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-20" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.05'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
      }}></div>
      
      <div className="max-w-8xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left Column - Content */}
          <div className="max-w-2xl">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-brand-primary leading-tight mb-6">
              {hero.headline}
            </h1>
            <p className="text-lg sm:text-xl text-brand-gray mb-8 leading-relaxed">
              {hero.subheadline}
            </p>
            
            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-4">
              <Button
                onClick={handleGetDemo}
                variant="primary"
                size="lg"
                rightIcon={ArrowRight}
                className="text-lg px-8 py-4"
              >
                {hero.primaryCta}
              </Button>
              <Button 
                onClick={handleLiveTour}
                variant="secondary"
                size="lg"
                leftIcon={Play}
                className="text-lg px-8 py-4"
              >
                {hero.secondaryCta}
              </Button>
            </div>
          </div>

          {/* Right Column - Visual */}
          <div className="relative">
            <div className="relative bg-gradient-to-br from-brand-primary to-brand-elevated rounded-2xl p-8 shadow-elev-2">
              {/* Abstract UI Frame */}
              <div className="space-y-4">
                {/* Window 1 */}
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 border border-white/20">
                  <div className="flex items-center space-x-2 mb-3">
                    <div className="w-3 h-3 bg-state-danger rounded-full"></div>
                    <div className="w-3 h-3 bg-state-warn rounded-full"></div>
                    <div className="w-3 h-3 bg-state-success rounded-full"></div>
                  </div>
                  <div className="space-y-2">
                    <div className="h-2 bg-brand-accent/60 rounded w-3/4"></div>
                    <div className="h-2 bg-white/40 rounded w-1/2"></div>
                    <div className="h-2 bg-white/40 rounded w-2/3"></div>
                  </div>
                </div>

                {/* Window 2 */}
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 border border-white/20 transform translate-x-4">
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <div className="h-2 bg-state-success/60 rounded"></div>
                    <div className="h-2 bg-state-warn/60 rounded"></div>
                    <div className="h-2 bg-brand-accent/60 rounded"></div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1 bg-white/30 rounded w-full"></div>
                    <div className="h-1 bg-white/30 rounded w-4/5"></div>
                    <div className="h-1 bg-white/30 rounded w-3/5"></div>
                  </div>
                </div>

                {/* Window 3 */}
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 border border-white/20 transform translate-x-8">
                  <div className="flex justify-between items-center mb-3">
                    <div className="h-2 bg-brand-accent/60 rounded w-1/3"></div>
                    <div className="w-6 h-6 bg-state-success/60 rounded-full"></div>
                  </div>
                  <div className="space-y-2">
                    <div className="h-1 bg-white/30 rounded w-full"></div>
                    <div className="h-1 bg-white/30 rounded w-2/3"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};