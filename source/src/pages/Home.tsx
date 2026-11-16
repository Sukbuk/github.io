import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import professional from '../data/professional.json';

const Home: React.FC = () => {
  const [yearsExperience, setYearsExperience] = useState(0);

  useEffect(() => {
    // Animate counter
    const interval = setInterval(() => {
      setYearsExperience((prev) => {
        if (prev < 10) return prev + 1;
        clearInterval(interval);
        return prev;
      });
    }, 50);
    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative py-20 md:py-32 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-slate-950 to-teal-900/20" />
        
        <div className="container-base relative z-10">
          <div className="max-w-3xl">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
              Architecting Enterprise Solutions
            </h1>
            <p className="text-xl md:text-2xl text-slate-300 mb-4 font-light">
              {professional.tagline}
            </p>
            <p className="text-lg text-slate-400 mb-8 max-w-2xl">
              {professional.summary}
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <Link to="/contact">
                <Button variant="primary" size="lg">
                  Let's Connect
                </Button>
              </Link>
              <Link to="/portfolio">
                <Button variant="secondary" size="lg">
                  View Projects
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 md:py-24 bg-slate-900/50 border-t border-b border-slate-800">
        <div className="container-base">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
            <div>
              <div className="text-4xl md:text-5xl font-bold text-blue-400 mb-2">
                {yearsExperience}+
              </div>
              <p className="text-slate-400">Years of Experience</p>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-bold text-teal-400 mb-2">
                50+
              </div>
              <p className="text-slate-400">Enterprise Clients Served</p>
            </div>
            <div>
              <div className="text-4xl md:text-5xl font-bold text-blue-400 mb-2">
                3
              </div>
              <p className="text-slate-400">Major Platforms Mastered</p>
            </div>
          </div>
        </div>
      </section>

      {/* Strengths Section */}
      <section className="py-16 md:py-24">
        <div className="container-base">
          <h2 className="text-3xl md:text-4xl font-bold mb-12 text-center">
            Core Strengths
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {professional.strengths.map((strength, idx) => (
              <Card key={idx}>
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-gradient-to-br from-blue-600 to-teal-600 flex items-center justify-center text-white text-xl">
                    {idx + 1}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold mb-2">{strength}</h3>
                    <p className="text-slate-400 text-sm">
                      Proven expertise developed through years of enterprise engagements.
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 md:py-24 bg-gradient-to-r from-blue-900/30 to-teal-900/30 border-y border-slate-800">
        <div className="container-base text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Transform Your Initiative?
          </h2>
          <p className="text-lg text-slate-400 mb-8 max-w-2xl mx-auto">
            Let's discuss how we can deliver expert guidance, custom development, or strategic leadership for your enterprise challenges.
          </p>
          <Link to="/services">
            <Button variant="primary" size="lg">
              Explore Services
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
