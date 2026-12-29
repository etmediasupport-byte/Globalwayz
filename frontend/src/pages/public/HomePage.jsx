import { DocumentsSection } from './home/DocumentsSection.jsx';
import { HeroSection } from './home/HeroSection.jsx';
import { PartnersSection } from './home/PartnersSection.jsx';
import { QuestionsSection } from './home/QuestionsSection.jsx';
import { ServicesSection } from './home/ServicesSection.jsx';
import { StepsSection } from './home/StepsSection.jsx';

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <StepsSection />
      <ServicesSection />
      <DocumentsSection />
      <PartnersSection />
      <QuestionsSection />
    </>
  );
}
