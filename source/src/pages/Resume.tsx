import React, { useState } from 'react';
import { Card } from '../components/Card';
import { SkillBadge } from '../components/SkillBadge';
import experience from '../data/experience.json';
import skills from '../data/skills.json';

const Resume: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  return (
    <div>
      {/* Header */}
      <section className="py-16 md:py-24 bg-gradient-to-b from-blue-900/20 to-slate-950">
        <div className="container-base">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Professional Resume</h1>
          <p className="text-lg text-slate-400">
            10+ years of enterprise software expertise
          </p>
        </div>
      </section>

      <div className="container-base py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-12">
            {/* Experience */}
            <section>
              <h2 className="text-3xl font-bold mb-8">Experience</h2>
              
              <div className="space-y-6">
                {experience.map((job, idx) => (
                  <Card key={job.id}>
                    <div className="relative">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-xl font-semibold">{job.position}</h3>
                          <p className="text-teal-400 font-medium">{job.company}</p>
                        </div>
                        <span className="text-sm text-slate-400 bg-slate-800 px-3 py-1 rounded">
                          {job.startDate}
                          {job.endDate ? ` – ${job.endDate}` : ' – Present'}
                        </span>
                      </div>
                      
                      <p className="text-sm text-slate-400 mb-4">{job.location}</p>
                      <p className="text-slate-300 mb-4">{job.description}</p>
                      
                      <div>
                        <p className="text-sm font-semibold text-slate-300 mb-2">Key Achievements:</p>
                        <ul className="space-y-2">
                          {job.highlights.map((highlight, hIdx) => (
                            <li key={hIdx} className="text-slate-400 text-sm flex items-start gap-2">
                              <span className="text-teal-400 mt-1">▸</span>
                              <span>{highlight}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>

            {/* Skills by Category */}
            <section>
              <h2 className="text-3xl font-bold mb-8">Technical Skills</h2>
              
              <div className="space-y-6">
                {skills.categories.map((category) => (
                  <div key={category.name}>
                    <button
                      onClick={() =>
                        setSelectedCategory(
                          selectedCategory === category.name ? null : category.name
                        )
                      }
                      className="w-full text-left p-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors mb-4 flex justify-between items-center"
                    >
                      <h3 className="text-lg font-semibold">{category.name}</h3>
                      <span className="text-slate-400">
                        {selectedCategory === category.name ? '−' : '+'}
                      </span>
                    </button>
                    
                    {selectedCategory === category.name && (
                      <div className="space-y-4 pl-4 border-l-2 border-slate-800">
                        {category.skills.map((skill) => (
                          <div key={skill.name} className="flex justify-between items-center">
                            <div>
                              <p className="font-medium text-slate-100">{skill.name}</p>
                              <p className="text-sm text-slate-400">
                                {skill.years} years • {skill.level}
                              </p>
                            </div>
                            <SkillBadge skill={skill.name} level={skill.level} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick Stats */}
            <Card>
              <h3 className="text-lg font-semibold mb-4">Quick Stats</h3>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-slate-400">Total Experience</p>
                  <p className="text-xl font-bold text-teal-400">10+ Years</p>
                </div>
                <div className="border-t border-slate-700 pt-3">
                  <p className="text-slate-400">Specialization</p>
                  <p className="font-semibold">Enterprise Software</p>
                </div>
                <div className="border-t border-slate-700 pt-3">
                  <p className="text-slate-400">Current Role</p>
                  <p className="font-semibold">Senior Technical Consultant</p>
                </div>
              </div>
            </Card>

            {/* Technologies */}
            <Card>
              <h3 className="text-lg font-semibold mb-4">Core Technologies</h3>
              <div className="space-y-2 flex flex-wrap gap-2">
                {['Revit API', 'APS', 'C#', '.NET', 'Python', 'React', 'TypeScript', 'SQL Server'].map((tech) => (
                  <span
                    key={tech}
                    className="px-3 py-1 bg-blue-900/50 border border-blue-700 rounded-full text-xs font-medium text-blue-200"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </Card>

            {/* Call to Action */}
            <Card>
              <h3 className="text-lg font-semibold mb-3">Interested?</h3>
              <p className="text-sm text-slate-400 mb-4">
                Let's discuss how my expertise can contribute to your initiative.
              </p>
              <a
                href="/contact"
                className="block w-full text-center px-4 py-2 bg-blue-800 text-white rounded-md font-medium hover:bg-blue-900 transition-colors"
              >
                Get in Touch
              </a>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Resume;
