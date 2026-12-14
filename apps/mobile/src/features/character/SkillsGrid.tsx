import { SKILLS, type HiscoresSkill, type SkillKey } from '@runedex/contracts';
import { levelProgress } from '@runedex/domain';
import { StyleSheet, Text, View } from 'react-native';
import { Frame } from '@/components/Frame';
import { SkillIcon } from '@/components/SkillIcon';
import { useTheme } from '@/theme';

interface SkillsGridProps {
  skills: Partial<Record<SkillKey, HiscoresSkill>>;
  /** XP gained this RuneLite session, per skill (synced characters only). */
  gainedBySkill?: Partial<Record<SkillKey, number>>;
}

interface SkillTileProps {
  skillKey: SkillKey;
  name: string;
  skill: HiscoresSkill | undefined;
  gained: number | undefined;
}

const numberFormat = new Intl.NumberFormat('en-GB');
const compactFormat = new Intl.NumberFormat('en-GB', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

function SkillTile({ skillKey, name, skill, gained }: SkillTileProps) {
  const theme = useTheme();
  const { colours } = theme;
  const known = skill?.level != null;
  const progress = skill?.xp != null ? levelProgress(skill.xp).fraction : 0;
  const gainedLabel = gained ? `, ${numberFormat.format(gained)} XP gained this session` : '';
  const label = known
    ? `${name}, level ${skill.level}${skill.xp != null ? `, ${numberFormat.format(skill.xp)} XP` : ''}${gainedLabel}`
    : `${name}, unranked on the Hiscores`;

  return (
    <Frame
      variant={gained ? 'gold' : 'bronze'}
      padding={theme.spacing.sm}
      accessible
      accessibilityLabel={label}
      style={styles.tile}
    >
      <View style={{ gap: theme.spacing.xxs }}>
        <View style={styles.titleRow}>
          <SkillIcon
            skill={skillKey}
            size={18}
            colour={known ? colours.accent : colours.textSecondary}
          />
          <Text
            numberOfLines={1}
            style={[theme.typography.caption, styles.name, { color: colours.textSecondary }]}
          >
            {name}
          </Text>
        </View>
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
        {gained ? (
          <Text style={[theme.typography.caption, { color: colours.accent }]}>
            +{compactFormat.format(gained)} XP
          </Text>
        ) : null}
      </View>
    </Frame>
  );
}

/** All skills in Hiscores order. Unknown values are shown as unknown, never as level 1. */
export function SkillsGrid({ skills, gainedBySkill }: SkillsGridProps) {
  const theme = useTheme();
  return (
    <View style={[styles.grid, { gap: theme.spacing.xs }]}>
      {SKILLS.map(({ key, name }) => (
        <View key={key} style={styles.cell}>
          <SkillTile skillKey={key} name={name} skill={skills[key]} gained={gainedBySkill?.[key]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Three per row: the basis leaves room for gaps and flexGrow fills the rest.
  cell: { flexBasis: '30%', flexGrow: 1 },
  tile: { minHeight: 100 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  fill: { height: 4 },
});
