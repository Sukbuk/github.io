import React from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import services from '../data/services.json';

const Services: React.FC = () => {
  return (
    <div>
      {/* Header */}
      <section className="py-16 md:py-24 bg-gradient-to-b from-teal-900/20 to-slate-950">
        <div className="container-base">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Services & Offerings</h1>
          <p className="text-lg text-slate-400 max-w-2xl">
            Tailored consulting, development, and strategic guidance for enterprise-scale initiatives
          </p>
        </div>
      </section>

      <div className="container-base py-16 md:py-24">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
          {services.map((service) => (
            <Card key={service.id}>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-2xl font-bold">{service.name}</h3>
                  <p className="text-teal-400 font-semibold mt-1">Tier {service.tier}</p>
                </div>
              </div>
              
              <p className="text-xl font-bold text-blue-400 mb-6">{service.priceRange}</p>
              
              <div className="space-y-3 mb-6">
                {service.includes.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 text-sm">
                    <span className="text-teal-400 text-lg">✓</span>
                    <span className="text-slate-300">{item}</span>
                  </div>
                ))}
              </div>
              
              <Button variant="primary" className="w-full text-center">
                Learn More
              </Button>
            </Card>
          ))}
        </div>

        {/* FAQ Section */}
        <section className="border-t border-slate-800 pt-16">
          <h2 className="text-3xl font-bold mb-12 text-center">Frequently Asked Questions</h2>
          
          <div className="max-w-3xl mx-auto space-y-6">
            {[
              {
                q: "How do we get started?",
                a: "Contact me with details about your initiative, and we'll schedule a discovery call to discuss needs, timeline, and engagement structure."
              },
              {
                q: "What's your engagement model?",
                a: "I offer flexible arrangements: project-based, time & materials, retainer, or equity partnerships depending on the opportunity."
              },
              {
                q: "Do you work with remote teams?",
                a: "Absolutely. I'm based in San Francisco but work with teams globally. All communication is async-friendly with regular sync meetings as needed."
              },
              {
                q: "Can you work on existing projects?",
                a: "Yes. I regularly join ongoing initiatives as a technical lead, architect, or team member to provide expertise and accelerate delivery."
              }
            ].map((faq, idx) => (
              <Card key={idx}>
                <h3 className="text-lg font-semibold mb-3">{faq.q}</h3>
                <p className="text-slate-400">{faq.a}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mt-16 text-center">
          <h2 className="text-3xl font-bold mb-6">Ready to Discuss Your Initiative?</h2>
          <p className="text-lg text-slate-400 mb-8 max-w-2xl mx-auto">
            Let's talk about your specific needs and how I can help deliver success.
          </p>
          <a href="/contact">
            <Button variant="primary" size="lg">
              Schedule a Discovery Call
            </Button>
          </a>
        </section>
      </div>
    </div>
  );
};

export default Services;
