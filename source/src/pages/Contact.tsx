import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { SpecList, SpecRow } from '../components/SpecRow';
import professional from '../data/professional.json';

type Values = { name: string; email: string; company: string; message: string };
type Errors = Partial<Record<keyof Values, string>>;

const EMPTY: Values = { name: '', email: '', company: '', message: '' };
const FIELD_ORDER: Array<keyof Values> = ['name', 'email', 'company', 'message'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(v: Values): Errors {
  const e: Errors = {};
  if (!v.name.trim()) e.name = 'Enter your name.';
  if (!v.email.trim()) e.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Enter an email address like name@company.com.';
  if (!v.message.trim()) e.message = 'Tell me a little about your initiative.';
  return e;
}

const tel = professional.phone.replace(/[^\d+]/g, '');

export default function Contact() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [composed, setComposed] = useState(false);

  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setValues((p) => ({ ...p, [name]: value }));
    // Clear a field's error as soon as the user starts correcting it.
    if (errors[name as keyof Values]) setErrors((p) => ({ ...p, [name]: undefined }));
    setComposed(false);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    const first = FIELD_ORDER.find((k) => found[k]);
    if (first) {
      document.getElementById(`contact-${first}`)?.focus();
      return;
    }
    // There is no form backend yet, so this opens the visitor's email client with the message prefilled.
    const subject = `Enquiry from ${values.name.trim()}${values.company.trim() ? `, ${values.company.trim()}` : ''}`;
    const body = `${values.message.trim()}\n\n${values.name.trim()}\n${values.email.trim()}`;
    window.location.href = `mailto:${professional.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setComposed(true);
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative py-16 md:py-20">
          <p className="spec-label mb-3">Contact</p>
          <h1>Get in touch</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-muted">Ready to discuss your initiative? Let's connect.</p>
        </div>
      </section>

      <div className="container-base grid gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-14">
        <section aria-labelledby="form-heading">
          <h2 id="form-heading" className="mb-8 text-2xl">Send a message</h2>
          <form onSubmit={onSubmit} noValidate className="space-y-6">
            <Field id="contact-name" name="name" label="Name" required autoComplete="name" value={values.name} onChange={onChange} error={errors.name} />
            <Field id="contact-email" name="email" type="email" label="Email" required autoComplete="email" value={values.email} onChange={onChange} error={errors.email} />
            <Field id="contact-company" name="company" label="Company" autoComplete="organization" value={values.company} onChange={onChange} />
            <Field
              id="contact-message"
              name="message"
              multiline
              label="Message"
              required
              hint="What are you trying to achieve, and by when?"
              value={values.message}
              onChange={onChange}
              error={errors.message}
            />

            <Button type="submit" size="lg" icon="mail" className="w-full sm:w-auto">
              Compose email
            </Button>

            <p role="status" className="text-sm text-ink-muted">
              {composed
                ? `Your email app should open with the message ready to send. If it doesn't, write to ${professional.email}.`
                : 'This opens your email app with the message prefilled.'}
            </p>
          </form>
        </section>

        <aside aria-label="Contact details" className="space-y-6">
          <Panel>
            <h2 className="spec-label mb-2">Direct contact</h2>
            <SpecList>
              <SpecRow label="Email" stacked>
                <a href={`mailto:${professional.email}`} className="break-all font-semibold text-accent-ink">{professional.email}</a>
              </SpecRow>
              <SpecRow label="Phone" stacked>
                <a href={`tel:${tel}`} className="font-semibold text-accent-ink">{professional.phone}</a>
              </SpecRow>
              <SpecRow label="Location" stacked>
                {professional.location}{professional.remote && ' · Remote'}
              </SpecRow>
              <SpecRow label="Response" stacked>Typically within 24 hours</SpecRow>
            </SpecList>
          </Panel>

          <Panel>
            <h2 className="spec-label mb-4">Connect online</h2>
            <Button href={professional.social.linkedin} target="_blank" rel="noopener noreferrer" variant="secondary" icon="linkedin" iconRight="arrow-up-right" className="w-full">
              LinkedIn<span className="sr-only"> (opens in a new tab)</span>
            </Button>
          </Panel>

          <Panel tone="alt">
            <h2 className="spec-label mb-3">Availability</h2>
            <p className="flex items-center gap-2 font-semibold text-success-ink">
              <Icon name="check" />
              Available for engagements
            </p>
            <ul className="mt-3 space-y-1 text-sm text-ink-muted">
              <li>Full-time engagements</li>
              <li>Part-time or advisory roles</li>
              <li>Project-based work</li>
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}
