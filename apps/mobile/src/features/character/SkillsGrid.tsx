import { SKILLS, type HiscoresSkill, type SkillKey } from '@runedex/contracts';
import { levelProgress } from '@runedex/domain';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';

interface SkillsGridProps {
  skills: Partial<Record<SkillKey, HiscoresSkill>>;
}

interface SkillTileProps {
  name: string;
  skill: HiscoresSkill | undefined;
}

const numberFormat = new Intl.NumberFormat('en-GB');

function SkillTile({ name, skill }: SkillTileProps) {
  const theme = useTheme();
  const { colours } = theme;
  const known = skill?.level != null;
  const progress = skill?.xp != null ? levelProgress(skill.xp).fraction : 0;
  const label = known
    ? `${name}, level ${skill.level}${skill.xp != null ? `, ${numberFormat.format(skill.xp)} XP` : ''}`
    : `${name}, unranked on the Hiscores`;

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.tile,
        {
          backgroundColor: colours.surface,
          borderColor: colours.border,
          borderRadius: theme.radius.md,
          padding: theme.spacing.sm,
          gap: theme.spacing.xxs,
        },
      ]}
    >
      <Text numberOfLines={1} style={[theme.typography.caption, { color: colours.textSecondary }]}>
        {name}
      </Text>
      <Text
        style={[
          theme.typography.title,
          { color: known ? colours.textPrimary : colours.textSecondary },
        ]}
      >
        {known ? skill.level : '–'}
      </Text>
      {known ? (
        <View style={[styles.track, { backgroundColor: colours.surfaceRaised }]}>
          <View
            style={[
              styles.fill,
              { width: `${Math.round(progress * 100)}%`, backgroundColor: colours.accent },
            ]}
          />
        </View>
      ) : (
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>Unranked</Text>
      )}
    </View>
  );
}

/** All skills in Hiscores order. Unknown values are shown as unknown, never as level 1. */
export function SkillsGrid({ skills }: SkillsGridProps) {
  const theme = useTheme();
  return (
    <View style={[styles.grid, { gap: theme.spacing.xs }]}>
      {SKILLS.map(({ key, name }) => (
        <View key={key} style={styles.cell}>
          <SkillTile name={name} skill={skills[key]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Three columns; gap is subtracted via flexBasis slightly under a third.
  cell: { flexBasis: '31%', flexGrow: 1 },
  tile: { borderWidth: StyleSheet.hairlineWidth, minHeight: 92 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  fill: { height: 4 },
});
