import type { Metadata } from 'next';
import { MembershipView } from '@/components/billing/MembershipView';
export const metadata: Metadata = { title: 'Membership | Dark Charts' };
export default function MembershipPage() { return <MembershipView />; }
