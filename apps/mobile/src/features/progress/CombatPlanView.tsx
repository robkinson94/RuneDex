import { REFERENCE_LICENCE, wikiPageUrl } from '@runedex/contracts';
import { COMBAT_XP_RULES, damageToGoal, type DamageTrainedSkill } from '@runedex/domain';
import { Linking, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { useTheme } from '@/theme';

interface CombatPlanViewProps {
  skill: DamageTrainedSkill;
  skillName: string;
  currentLevel: number;
  targetLevel: number;
  xpRemaining: number;
  /** From the player's own session rate; null when there is nothing to say. */
  estimate: string | null;
}

const numberFormat = new Intl.NumberFormat('en-GB');

function xpPerDamageText(skill: DamageTrainedSkill): string {
  return skill === 'hitpoints' ? '1⅓' : String(COMBAT_XP_RULES[skill].xpPerDamage);
}

/** Combat skills have no action catalogue: XP comes from damage dealt, at a fixed rate. */
export function CombatPlanView({
  skill,
  skillName,
  currentLevel,
  targetLevel,
  xpRemaining,
  estimate,
}: CombatPlanViewProps) {
  const theme = useTheme();
  const { colours } = theme;
  const damage = damageToGoal(skill, xpRemaining);
  const rule = COMBAT_XP_RULES[skill];
  const hitpointsNote =
    skill === 'hitpoints' ? '' : ' You also gain 1⅓ Hitpoints XP for each point of damage.';

  return (
    <View style={{ gap: theme.spacing.md }}>
      <Frame
        variant="gold"
        accessible
        accessibilityLabel={`Level ${currentLevel} to ${targetLevel}. ${numberFormat.format(xpRemaining)} XP to go.${estimate ? ` ${estimate}` : ''}`}
        innerStyle={{ gap: theme.spacing.xxs }}
      >
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          Level {currentLevel} → {targetLevel}
        </Text>
        <Text style={[theme.typography.display, { color: colours.accent }]}>
          {numberFormat.format(xpRemaining)} XP
        </Text>
        {estimate ? (
          <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
            {estimate}
          </Text>
        ) : null}
      </Frame>

      <Frame
        variant="parchment"
        accessible
        accessibilityLabel={`About ${numberFormat.format(damage)} damage to deal. Train on ${rule.styles}: each point of damage gives ${xpPerDamageText(skill)} ${skillName} XP.${hitpointsNote}`}
        innerStyle={{ gap: theme.spacing.xxs }}
      >
        <Text style={[theme.typography.caption, { color: colours.onParchmentMuted }]}>
          Damage to deal
        </Text>
        <Text style={[theme.typography.display, { color: colours.onParchment }]}>
          {numberFormat.format(damage)}
        </Text>
        <Text style={[theme.typography.body, { color: colours.onParchment }]}>
          Train on {rule.styles}: each point of damage gives {xpPerDamageText(skill)} {skillName}{' '}
          XP.{hitpointsNote}
        </Text>
      </Frame>

      <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
        The count assumes no XP bonus: some monsters give extra XP per point of damage (see each
        monster&apos;s wiki page), which lowers it. Combat XP rules from the Old School RuneScape
        Wiki, licensed {REFERENCE_LICENCE}.
      </Text>
      <Button
        variant="secondary"
        label="Combat styles on the OSRS Wiki"
        accessibilityHint="Opens the wiki page in your browser"
        onPress={() => void Linking.openURL(wikiPageUrl('Combat Options'))}
      />
    </View>
  );
}
