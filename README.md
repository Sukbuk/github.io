# Suko Sulaimon - Professional Portfolio Website

A modern, interactive static website showcasing Senior Technical Consultant expertise in enterprise software, Revit API, and Autodesk APS.

## 🚀 Features

- **Fully responsive** design with Tailwind CSS
- **Interactive components** with Framer Motion animations
- **Dark theme** (default) with light mode toggle
- **Multiple pages**: Home, Resume, Services, Portfolio, Contact
- **Optimized for performance** with Vite bundling
- **SEO-ready** structure
- **Deployment-ready** with GitHub Pages setup

## 📁 Project Structure

```
/source           - React + TypeScript application
├── src/
│   ├── components/     - Reusable UI components
│   ├── pages/          - Page components (Home, Resume, Services, Portfolio, Contact)
│   ├── data/           - JSON data files (professional, experience, skills, projects, services)
│   ├── hooks/          - Custom React hooks (useTheme)
│   ├── styles/         - Global styles and component classes
│   └── App.tsx         - Main app with routing
├── tailwind.config.js  - Design system configuration
├── vite.config.js      - Vite bundler configuration
└── package.json        - Dependencies and scripts

/docs/plan         - Planning and strategy documents
├── 00-START-HERE.md
├── IMPLEMENTATION_PLAN.md
├── DESIGN_SYSTEM.md
├── DEPLOYMENT_CHECKLIST.md
├── CONTENT_STRATEGY.md
└── ...

/.github/workflows - GitHub Actions for deployment
└── deploy.yml      - Automated build and deploy workflow
```

## 🛠 Development

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
cd source
npm install
```

### Development Server

```bash
npm run dev
```

Opens at `http://localhost:5173/github.io/`

### Build for Production

```bash
npm run build
```

Output in `source/dist/`

## 📦 Dependencies

### Core
- **React 18** - UI library
- **TypeScript** - Type-safe development
- **React Router v6** - Routing
- **Vite** - Build tool and dev server

### Styling
- **Tailwind CSS v4** - Utility-first CSS
- **PostCSS** - CSS processing
- **@tailwindcss/postcss** - Tailwind PostCSS plugin

### Animation
- **Framer Motion** - React animation library

## 🎨 Design System

The design system is defined in `/docs/plan/DESIGN_SYSTEM.md` and implemented in `tailwind.config.js`:

- **Primary Color**: #1E40AF (Brand Blue)
- **Secondary Color**: #0D9488 (Teal)
- **Dark Theme**: Default with slate-950 background
- **Typography**: System font stack with careful hierarchy
- **Spacing**: 4px unit scale
- **Transitions**: 200ms for smooth interactions

## 📋 Pages

### Home (`/`)
- Hero section with value proposition
- Key statistics (10+ years experience)
- Core strengths showcase
- Call-to-action buttons

### Resume (`/resume`)
- Interactive career timeline
- Expandable skill categories
- Professional experience with dates
- Key technologies and tools

### Services (`/services`)
- Service tier descriptions
- Pricing ranges
- Feature highlights
- FAQ section

### Portfolio (`/portfolio`)
- Case studies with metrics
- Challenge → Solution → Outcome format
- Client information
- Technology stack for each project

### Contact (`/contact`)
- Contact form with validation
- Direct email/phone links
- Social media connections
- Availability status

## 🚀 Deployment

### GitHub Pages Setup

1. **Automatic deployment**: Commits to `main` branch trigger GitHub Actions
2. **Build**: Node dependencies installed, build runs
3. **Deploy**: Built files pushed to GitHub Pages

### GitHub Actions Workflow

The `.github/workflows/deploy.yml` workflow:
- Runs on every push to `main`
- Installs dependencies with `npm ci`
- Builds with `npm run build`
- Deploys to GitHub Pages using `peaceiris/actions-gh-pages@v3`
- Sets CNAME to `suko.dev` (optional, requires DNS setup)

### Manual Deployment

```bash
cd source
npm run build
# Deploy dist/ folder to GitHub Pages or web host
```

### GitHub Pages Configuration

1. Go to repository Settings → Pages
2. Set source to `gh-pages` branch
3. Choose custom domain if needed (requires CNAME DNS record)

## 🔧 Configuration

### Vite Config
- Base path set to `/github.io/` for subdirectory deployment
- Can be adjusted if deploying to root domain

### Tailwind Config
- Custom theme tokens match brand identity
- Dark mode enabled by default
- Responsive breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px)

### React Router
- Basename set to `/github.io/` for GitHub Pages subdirectory routing
- Adjust basename based on deployment location

## 📝 Content Management

All content is stored in JSON files for easy updates:

- `data/professional.json` - Profile, contact info, social links
- `data/experience.json` - Career history and positions
- `data/skills.json` - Skills organized by category
- `data/projects.json` - Case studies and project details
- `data/services.json` - Service offerings and pricing

Edit these files to update website content without modifying components.

## 🎯 Next Steps / Future Enhancements

- [ ] Add Google Analytics 4 tracking
- [ ] Implement email form submission (Formspree, Netlify Forms, etc.)
- [ ] Add blog section with Markdown support
- [ ] SEO optimization (meta tags, sitemap, robots.txt)
- [ ] Add testimonials/references section
- [ ] Performance optimization (code splitting, lazy loading)
- [ ] Accessibility audit (WCAG 2.1)
- [ ] E2E testing with Cypress or Playwright
- [ ] Add dark mode media query support
- [ ] Internationalization (i18n) support

## 📊 Performance

Build output with Vite:
- HTML: 0.48 kB (gzip: 0.29 kB)
- CSS: 4.10 kB (gzip: 1.47 kB)
- JS: 222.47 kB (gzip: 69.28 kB)
- Total: ~75 kB gzipped

## 🤝 Contributing

This is a personal portfolio site. For suggestions or improvements, please create an issue.

## 📄 License

MIT License - Feel free to use as a template for your own portfolio.

## 📞 Contact

- Email: [from professional.json]
- LinkedIn: [from professional.json]
- GitHub: [from professional.json]

---

Built with React, TypeScript, Tailwind CSS, and deployed on GitHub Pages.
