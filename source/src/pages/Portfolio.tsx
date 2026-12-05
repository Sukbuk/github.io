import { Configurator } from '../components/Configurator';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero } from '../components/ui/PageHero';
import { content } from '../content';

export default function Portfolio() {
  return (
    <>
      <PageHero
        eyebrow="Work"
        title="Selected work"
        lede="Case studies with the problem, the solution, and the measured outcome. Set parameters to filter the list."
      />

      <div className="container-base py-12 md:py-16">
        <Configurator projects={content.projects} openFirst />
      </div>

      <CtaBand
        title="Want a result like these?"
        lede="Tell us the problem and get an itemised price and timeline, or talk it through with the person who would do the work."
      />
    </>
  );
}
