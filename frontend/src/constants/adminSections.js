import {
  BadgeCheck,
  BriefcaseBusiness,
  ChartNoAxesColumn,
  CreditCard,
  FileText,
  Globe,
  Menu,
  MessageSquare,
  Newspaper,
  Settings,
  Stamp,
  UserCog,
  Users,
} from 'lucide-react';
import { LEGALIZATION_PAGES } from './legalizationPages.js';

/** Drives the admin menu and routes. Replace a section's empty page when its module is built. */
export const ADMIN_SECTIONS = Object.freeze([
  {
    group: 'Work',
    items: [
      {
        path: 'applications',
        label: 'Applications',
        icon: FileText,
        empty: 'No applications yet',
        purpose: 'Every visa application will be listed here, with its status and assigned staff.',
      },
      {
        path: 'documents',
        label: 'Documents',
        icon: BadgeCheck,
        empty: 'No documents to check',
        purpose: 'Passports and supporting papers will wait here until someone checks them.',
      },
      {
        path: 'payments',
        label: 'Payments',
        icon: CreditCard,
        empty: 'No payments yet',
        purpose: 'Payments, invoices and refund requests will appear here.',
      },
      {
        path: 'enquiries',
        label: 'Enquiries',
        icon: MessageSquare,
        empty: 'No enquiries yet',
        purpose: 'Questions sent from the website will arrive here.',
      },
    ],
  },
  {
    group: 'People',
    items: [
      {
        path: 'partners',
        label: 'Travel partners',
        icon: BriefcaseBusiness,
        empty: 'No travel partners yet',
        purpose: 'Agencies that register will appear here for you to approve.',
      },
      {
        path: 'customers',
        label: 'Customers',
        icon: Users,
        empty: 'No customers yet',
        purpose: 'People who create an account will be listed here with their travellers.',
      },
      {
        path: 'staff',
        label: 'Staff',
        icon: UserCog,
        empty: 'No staff accounts yet',
        purpose: 'You will add team members and choose what each one can do here.',
      },
    ],
  },
  {
    group: 'Manage',
    items: [
      {
        path: 'visas',
        label: 'Countries and visas',
        icon: Globe,
        empty: 'No countries set up yet',
        purpose: 'You will set visa types, required documents and prices for each country here.',
      },
      {
        path: 'legalization',
        label: 'Apostille Management',
        icon: Stamp,
        // Built: the route is set in routes/routes.jsx.
        pages: LEGALIZATION_PAGES,
      },
      {
        path: 'navigation',
        label: 'Navigation Management',
        icon: Menu,
        // Built: the route is set in routes/routes.jsx.
        isBuilt: true,
      },
      {
        path: 'reports',
        label: 'Reports',
        icon: ChartNoAxesColumn,
        empty: 'Nothing to report yet',
        purpose: 'Results by month, country and partner will appear here.',
      },
      {
        path: 'content',
        label: 'Website content',
        icon: Newspaper,
        empty: 'No editable content yet',
        purpose: 'You will edit the text on the public website here.',
      },
      {
        path: 'settings',
        label: 'Settings',
        icon: Settings,
        empty: 'No settings yet',
        purpose: 'Company details, notifications and account security will be managed here.',
      },
    ],
  },
]);
