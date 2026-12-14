import type { SkillKey } from '@runedex/contracts';
import Svg, { Path } from 'react-native-svg';
import { SKILL_ICONS, SKILL_ICON_VIEWBOX } from '@/theme/skillIcons';

interface SkillIconProps {
  skill: SkillKey;
  size: number;
  colour: string;
}

/** Original game-icons.net artwork (CC BY 3.0, credited on the Credits screen). Decorative. */
export function SkillIcon({ skill, size, colour }: SkillIconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox={SKILL_ICON_VIEWBOX}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={SKILL_ICONS[skill].path} fill={colour} />
    </Svg>
  );
}
