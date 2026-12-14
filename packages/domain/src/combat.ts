/**
 * Combat XP per point of damage, from the OSRS Wiki "Combat Options" page (revision 15366072,
 * checked 14 December 2026): Accurate, Aggressive and Defensive melee give 4 XP in Attack,
 * Strength or Defence; Accurate and Rapid Ranged give 4 Ranged XP; every one of these styles
 * also gives 1.33 (4/3) Hitpoints XP. Shared styles (Controlled, Longrange) split the XP and are
 * not used for planning one skill.
 */
export type DamageTrainedSkill = 'attack' | 'strength' | 'defence' | 'ranged' | 'hitpoints';

export interface CombatXpRule {
  xpPerDamage: number;
  /** Combat styles that put all of their XP into this skill (plus Hitpoints). */
  styles: string;
}

export const COMBAT_XP_RULES: Readonly<Record<DamageTrainedSkill, CombatXpRule>> = {
  attack: { xpPerDamage: 4, styles: 'Accurate (melee)' },
  strength: { xpPerDamage: 4, styles: 'Aggressive (melee)' },
  defence: { xpPerDamage: 4, styles: 'Defensive (melee)' },
  ranged: { xpPerDamage: 4, styles: 'Accurate or Rapid (Ranged)' },
  hitpoints: { xpPerDamage: 4 / 3, styles: 'any melee or Ranged style' },
};

export function isDamageTrainedSkill(skill: string): skill is DamageTrainedSkill {
  return Object.hasOwn(COMBAT_XP_RULES, skill);
}

/** Damage to deal to earn `xpRemaining` in a combat skill. Rounded up: XP comes per hit. */
export function damageToGoal(skill: DamageTrainedSkill, xpRemaining: number): number {
  if (xpRemaining <= 0) return 0;
  // Integer maths for Hitpoints avoids 4/3 floating-point error (XP × 3 / 4).
  if (skill === 'hitpoints') return Math.ceil((xpRemaining * 3) / 4);
  return Math.ceil(xpRemaining / COMBAT_XP_RULES[skill].xpPerDamage);
}
