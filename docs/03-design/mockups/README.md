# TutorFinder UI/UX Mockup Package

This is a responsive, static HTML/CSS design concept based on the TutorFinder PRD and technical stack.

## Pages
- `index.html` — public landing page
- `find-tutors.html` — map + tutor list discovery
- `tutor-profile.html` — tutor profile and enquiry panel
- `login.html` — login
- `register.html` — role selection and registration
- `tutor-onboarding.html` — multi-step tutor profile setup concept
- `tutor-dashboard.html` — tutor workspace
- `parent-dashboard.html` — parent workspace
- `admin-dashboard.html` — admin verification console

## Preview
Open `index.html` in a browser. The pages link to one another. The map is a visual placeholder, not a connected map provider. Forms and dashboard data are mockups; they are not connected to an API or database.

## Design direction
- Indigo/violet primary, light neutral surfaces, Plus Jakarta Sans + DM Sans.
- Responsive desktop/mobile layouts.
- Map-first discovery, tutor cards, clear fees, privacy notice, role-specific dashboards.

## Next implementation step
Replace placeholder data and interactions with Angular components and connect the NestJS REST APIs described in the PRD. Implement authentication, permissions, geospatial search, validation, and privacy controls server-side; these mockups are not production security controls.
