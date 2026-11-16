import React from 'react';
import { Card } from '../components/Card';
import projects from '../data/projects.json';

const Portfolio: React.FC = () => {
  return (
    <div>
      {/* Header */}
      <section className="py-16 md:py-24 bg-gradient-to-b from-blue-900/20 to-slate-950">
        <div className="container-base">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Project Portfolio</h1>
          <p className="text-lg text-slate-400 max-w-2xl">
            Featured case studies demonstrating impact, expertise, and delivery excellence
          </p>
        </div>
      </section>

      <div className="container-base py-16 md:py-24">
        <div className="space-y-8">
          {projects.map((project, idx) => (
            <Card key={project.id} className="hover:shadow-xl">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Content */}
                <div className="md:col-span-2">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-2xl font-bold">{project.title}</h3>
                      <p className="text-teal-400 font-medium mt-1">{project.subtitle}</p>
                    </div>
                    <span className="text-sm bg-blue-900/50 text-blue-200 px-3 py-1 rounded">
                      {project.date}
                    </span>
                  </div>

                  <div className="space-y-4 mb-6">
                    <div>
                      <p className="text-sm text-slate-400 font-semibold mb-1">Challenge</p>
                      <p className="text-slate-300">{project.challenge}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-400 font-semibold mb-1">Solution</p>
                      <p className="text-slate-300">{project.solution}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-400 font-semibold mb-1">Outcome</p>
                      <p className="text-slate-300 text-lg font-semibold text-teal-400">
                        {project.outcome}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm text-slate-400 font-semibold mb-3">Key Highlights</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {project.highlights.map((highlight, hIdx) => (
                        <p
                          key={hIdx}
                          className="text-sm text-slate-300 flex items-start gap-2"
                        >
                          <span className="text-teal-400 text-lg leading-none">✓</span>
                          <span>{highlight}</span>
                        </p>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sidebar */}
                <div className="bg-slate-800/50 rounded-lg p-6">
                  <div className="space-y-6">
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase mb-2">
                        Client
                      </p>
                      <p className="text-lg font-semibold">{project.company}</p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase mb-2">
                        Impact
                      </p>
                      <p className="text-sm text-teal-400 font-semibold">{project.impact}</p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase mb-2">
                        Technologies
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {project.technologies.map((tech) => (
                          <span
                            key={tech}
                            className="text-xs bg-blue-900/50 text-blue-200 px-2 py-1 rounded"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* CTA */}
        <section className="mt-16 text-center">
          <h2 className="text-3xl font-bold mb-6">Interested in Similar Results?</h2>
          <p className="text-lg text-slate-400 mb-8 max-w-2xl mx-auto">
            Let's discuss your initiative and explore how similar approaches can deliver impact for your organization.
          </p>
          <a href="/contact" className="inline-block px-8 py-3 bg-blue-800 text-white rounded-md font-medium hover:bg-blue-900 transition-colors">
            Start a Conversation
          </a>
        </section>
      </div>
    </div>
  );
};

export default Portfolio;
