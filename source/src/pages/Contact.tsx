import React, { useState } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import professional from '../data/professional.json';

const Contact: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Simulate form submission
    console.log('Form submitted:', formData);
    setSubmitted(true);
    
    setTimeout(() => {
      setFormData({ name: '', email: '', company: '', message: '' });
      setSubmitted(false);
    }, 3000);
  };

  return (
    <div>
      {/* Header */}
      <section className="py-16 md:py-24 bg-gradient-to-b from-teal-900/20 to-slate-950">
        <div className="container-base">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Get in Touch</h1>
          <p className="text-lg text-slate-400 max-w-2xl">
            Ready to discuss your initiative? Let's connect.
          </p>
        </div>
      </section>

      <div className="container-base py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Contact Form */}
          <div>
            <h2 className="text-2xl font-bold mb-8">Send a Message</h2>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-300 mb-2">
                  Name
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="input-field"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-300 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className="input-field"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <label htmlFor="company" className="block text-sm font-medium text-slate-300 mb-2">
                  Company
                </label>
                <input
                  type="text"
                  id="company"
                  name="company"
                  value={formData.company}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="Your company"
                />
              </div>

              <div>
                <label htmlFor="message" className="block text-sm font-medium text-slate-300 mb-2">
                  Message
                </label>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  required
                  rows={5}
                  className="input-field resize-none"
                  placeholder="Tell me about your initiative..."
                />
              </div>

              {submitted ? (
                <div className="p-4 bg-green-900/20 border border-green-700 rounded-lg text-green-300">
                  ✓ Thank you! I'll be in touch soon.
                </div>
              ) : (
                <Button variant="primary" size="lg" type="submit" className="w-full">
                  Send Message
                </Button>
              )}
            </form>
          </div>

          {/* Contact Info */}
          <div className="space-y-6">
            <Card>
              <h3 className="text-xl font-bold mb-4">Direct Contact</h3>
              
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-slate-400 mb-1">Email</p>
                  <a
                    href={`mailto:${professional.email}`}
                    className="text-lg font-semibold text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    {professional.email}
                  </a>
                </div>

                <div className="border-t border-slate-700 pt-4">
                  <p className="text-sm text-slate-400 mb-1">Phone</p>
                  <a
                    href={`tel:${professional.phone.replace(/[^\d]/g, '')}`}
                    className="text-lg font-semibold text-teal-400 hover:text-teal-300 transition-colors"
                  >
                    {professional.phone}
                  </a>
                </div>

                <div className="border-t border-slate-700 pt-4">
                  <p className="text-sm text-slate-400 mb-1">Location</p>
                  <p className="text-lg font-semibold">
                    {professional.location} {professional.remote && '(Remote)'}
                  </p>
                </div>
              </div>
            </Card>

            <Card>
              <h3 className="text-xl font-bold mb-4">Connect Online</h3>
              <div className="space-y-3">
                <a
                  href={professional.social.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 hover:bg-slate-800 rounded transition-colors"
                >
                  <span className="text-2xl">in</span>
                  <div>
                    <p className="font-semibold text-blue-400">LinkedIn</p>
                    <p className="text-xs text-slate-400">Connect and follow</p>
                  </div>
                </a>
              </div>
            </Card>

            <Card>
              <h3 className="text-xl font-bold mb-4">Response Time</h3>
              <p className="text-slate-300">
                I typically respond to inquiries within <span className="font-semibold text-teal-400">24 hours</span>.
              </p>
            </Card>
          </div>
        </div>

        {/* Availability */}
        <section className="mt-16 bg-blue-900/20 border border-blue-800 rounded-lg p-8">
          <h2 className="text-2xl font-bold mb-4">Availability</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <p className="text-sm text-slate-400 mb-2">Current Status</p>
              <p className="text-lg font-semibold text-teal-400">Available for Engagements</p>
            </div>
            <div>
              <p className="text-sm text-slate-400 mb-2">Engagement Types</p>
              <ul className="space-y-1 text-slate-300">
                <li>• Full-time engagements</li>
                <li>• Part-time / advisory roles</li>
                <li>• Project-based work</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Contact;
