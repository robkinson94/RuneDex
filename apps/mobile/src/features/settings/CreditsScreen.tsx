import { SKILLS } from '@runedex/contracts';
import { useRouter } from 'expo-router';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Screen } from '@/components/Screen';
import { SkillIcon } from '@/components/SkillIcon';
import { useTheme } from '@/theme';
import { SKILL_ICONS } from '@/theme/skillIcons';

interface FontCredit {
  name: string;
  use: string;
  source: string;
}

const FONTS: readonly FontCredit[] = [
  { name: 'Cinzel', use: 'Headings', source: 'https://github.com/NDISCOVER/Cinzel' },
  { name: 'Inter', use: 'Body text', source: 'https://github.com/rsms/inter' },
];

const ICON_AUTHORS = [...new Set(Object.values(SKILL_ICONS).map((icon) => icon.author))].sort();

/** Attribution required by the CC BY 3.0 icon licence and the SIL OFL fonts. */
export function CreditsScreen() {
  const theme = useTheme();
  const { colours } = theme;
  const router = useRouter();

  return (
    <Screen
      title="Credits"
      action={<Button variant="ghost" label="Done" onPress={() => router.back()} />}
    >
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
      >
        <Frame variant="bronze" innerStyle={{ gap: theme.spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.subtitle, { color: colours.accent }]}
          >
            Skill icons
          </Text>
          <Text style={[theme.typography.body, { color: colours.textPrimary }]}>
            Icons made by {ICON_AUTHORS.join(', ')}. Available on game-icons.net under the Creative
            Commons Attribution 3.0 licence.
          </Text>
          <View style={{ gap: theme.spacing.xxs }}>
            {SKILLS.map(({ key, name }) => (
              <View
                key={key}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}
              >
                <SkillIcon skill={key} size={16} colour={colours.accent} />
                <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
                  {name}: {SKILL_ICONS[key].author}
                </Text>
              </View>
            ))}
          </View>
          <Button
            variant="secondary"
            label="Open game-icons.net"
            onPress={() => void Linking.openURL('https://game-icons.net')}
          />
        </Frame>

        <Frame variant="bronze" innerStyle={{ gap: theme.spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.subtitle, { color: colours.accent }]}
          >
            Fonts
          </Text>
          {FONTS.map((font) => (
            <Text key={font.name} style={[theme.typography.body, { color: colours.textPrimary }]}>
              {font.name} ({font.use}), SIL Open Font License 1.1. {font.source}
            </Text>
          ))}
        </Frame>

        <Frame variant="bronze" innerStyle={{ gap: theme.spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.subtitle, { color: colours.accent }]}
          >
            Data
          </Text>
          <Text style={[theme.typography.body, { color: colours.textPrimary }]}>
            Item data from the Old School RuneScape Wiki, licensed CC BY-NC-SA 3.0. Player levels
            from the public Old School RuneScape Hiscores.
          </Text>
        </Frame>

        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          RuneDex is an independent fan project and is not affiliated with, endorsed by or sponsored
          by Jagex Ltd, RuneLite or the Old School RuneScape Wiki. Old School RuneScape is a
          trademark of Jagex Ltd.
        </Text>
      </ScrollView>
    </Screen>
  );
}
