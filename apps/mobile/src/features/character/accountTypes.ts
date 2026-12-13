import type { AccountType } from '@runedex/contracts';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  normal: 'Standard',
  ironman: 'Ironman',
  hardcoreIronman: 'Hardcore Ironman',
  ultimateIronman: 'Ultimate Ironman',
  groupIronman: 'Group Ironman',
  hardcoreGroupIronman: 'Hardcore Group Ironman',
};
