import type { Metadata } from 'next';
import { DesignShowcaseClient } from './DesignShowcaseClient';

export const metadata: Metadata = {
  title: 'Design System & Component Showcase | Texas-Florida Golf Majors Showdown',
  description:
    'Living visual catalog of design tokens, typography, spacing, and UI components for the Texas-Florida Golf Majors Showdown web app.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function DesignPage() {
  return <DesignShowcaseClient />;
}
