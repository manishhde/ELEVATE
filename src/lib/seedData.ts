import type { GymDatabaseState, MembershipPlan, UserAccount } from '../types/gym';
import { hashPassword } from './crypto';

export const AUTH_HERO_URL = '/src/assets/images/gym_auth_hero_1798279948025.jpg';

export async function createSeedDatabase(): Promise<GymDatabaseState> {
  const nowIso = new Date().toISOString();

  const plans: MembershipPlan[] = [
    {
      id: 'plan-1m',
      name: '1 Month Standard',
      durationMonths: 1,
      price: 2000,
      description: 'Full gym floor access, cardio zone, and locker room.',
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'plan-3m',
      name: '3 Months Strength',
      durationMonths: 3,
      price: 5200,
      description: 'Quarter pass with starter strength plan and body composition check.',
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'plan-6m',
      name: '6 Months Performance',
      durationMonths: 6,
      price: 9500,
      description: 'Half-year membership with monthly coaching check-ins.',
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'plan-12m',
      name: '12 Months Annual Pro',
      durationMonths: 12,
      price: 16500,
      description: 'Best value annual pass with guest passes and priority coaching slots.',
      active: true,
      createdAt: nowIso,
    },
  ];

  const ownerHash = await hashPassword('elevate@2026', 'owner@elevategym.in');

  const users: UserAccount[] = [
    {
      id: 'usr-owner',
      role: 'owner',
      name: 'ELEVATE',
      email: 'owner@elevategym.in',
      phone: '',
      passwordHash: ownerHash,
      createdAt: nowIso,
    },
  ];

  return {
    version: 1,
    users,
    plans,
    students: [],
    payments: [],
    renewalRequests: [],
  };
}
