import type { QuestPath } from '@runedex/domain';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme';
import { questName, skillName } from '@/utils/questView';
import { RequirementRow } from './RequirementRow';

interface QuestPathViewProps {
  path: QuestPath;
  onOpenQuest: (title: string) => void;
  /** Whether RuneLite reports the quest as started. */
  isStarted?: (title: string) => boolean;
}

const SHORT_LIST = 6;
const numberFormat = new Intl.NumberFormat('en-GB');

/** What stands between the player and a quest, prerequisites first (SPEC §12). */
export function QuestPathView({ path, onOpenQuest, isStarted = () => false }: QuestPathViewProps) {
  const theme = useTheme();
  const { colours } = theme;
  const [showAll, setShowAll] = useState(false);
  const { questsToDo, skillGaps, questPoints, uncheckedCount, unknownRequirements } = path;
  if (
    questsToDo.length === 0 &&
    skillGaps.length === 0 &&
    !questPoints &&
    unknownRequirements.length === 0
  ) {
    return null;
  }
  const shown = showAll ? questsToDo : questsToDo.slice(0, SHORT_LIST);
  const pointsShort = questPoints
    ? Math.max(0, questPoints.required - questPoints.current - questPoints.fromPath)
    : 0;

  return (
    <View style={{ gap: theme.spacing.md }}>
      {questsToDo.length > 0 ? (
        <View>
          <Text
            accessibilityRole="header"
            style={[theme.typography.subtitle, { color: colours.textPrimary }]}
          >
            Quests to do first
          </Text>
          <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
            {questsToDo.length} not done yet, in an order that works: each comes after the quests it
            needs.
          </Text>
          {shown.map((quest, index) => {
            const { name, partOf } = questName(quest);
            return (
              <RequirementRow
                key={quest.title}
                status="unmet"
                title={`${index + 1}. ${name}`}
                detail={
                  [isStarted(quest.title) ? 'Started' : null, partOf ? `Part of ${partOf}` : null]
                    .filter((part): part is string => part !== null)
                    .join(' · ') || null
                }
                onPress={() => onOpenQuest(quest.title)}
              />
            );
          })}
          {questsToDo.length > shown.length ? (
            <Button
              variant="ghost"
              label={`Show all ${questsToDo.length}`}
              onPress={() => setShowAll(true)}
            />
          ) : null}
        </View>
      ) : null}

      {skillGaps.length > 0 || questPoints ? (
        <View>
          <Text
            accessibilityRole="header"
            style={[theme.typography.subtitle, { color: colours.textPrimary }]}
          >
            Levels needed on the way
          </Text>
          {skillGaps.map((gap) => (
            <RequirementRow
              key={gap.skill}
              status={gap.current === null ? 'unknown' : 'unmet'}
              title={`Level ${gap.level} ${skillName(gap.skill)}`}
              detail={[
                gap.current === null ? 'Your level is unknown' : `You have ${gap.current}`,
                `for ${questName({ title: gap.quest, partOf: null }).name}`,
                gap.boostable === true ? 'boostable' : null,
              ]
                .filter((part): part is string => part !== null)
                .join(' · ')}
            />
          ))}
          {questPoints ? (
            <RequirementRow
              status="unmet"
              title={`${numberFormat.format(questPoints.required)} quest points`}
              detail={
                `You have ${numberFormat.format(questPoints.current)}; the quests above give ` +
                `${numberFormat.format(questPoints.fromPath)} more` +
                (pointsShort > 0
                  ? `, so you need ${numberFormat.format(pointsShort)} from other quests`
                  : '')
              }
            />
          ) : null}
        </View>
      ) : null}

      {unknownRequirements.length > 0 ? (
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          The wiki has no requirements data for{' '}
          {unknownRequirements.map((title) => questName({ title, partOf: null }).name).join(', ')},
          so they may need more.
        </Text>
      ) : null}
      {uncheckedCount > 0 ? (
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          {uncheckedCount} text requirement{uncheckedCount === 1 ? '' : 's'} on the way (combat
          ability, items, access) {uncheckedCount === 1 ? 'is' : 'are'} not checked. Open each quest
          to read {uncheckedCount === 1 ? 'it' : 'them'}.
        </Text>
      ) : null}
    </View>
  );
}
