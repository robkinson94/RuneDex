import { EQUIPMENT_SLOT_NAMES, type ItemSlot, type ReferenceItem } from '@runedex/contracts';
import { Text, View } from 'react-native';
import { useTheme } from '@/theme';
import { formatQuantity, itemName } from './itemNames';

interface EquipmentListProps {
  slots: ItemSlot[];
  itemsById: ReadonlyMap<number, ReferenceItem>;
}

const SLOT_ORDER = Object.keys(EQUIPMENT_SLOT_NAMES).map(Number);

export function EquipmentList({ slots, itemsById }: EquipmentListProps) {
  const theme = useTheme();
  const { colours } = theme;
  const bySlot = new Map(slots.map((slot) => [slot.slot, slot]));

  return (
    <View
      style={{
        backgroundColor: colours.surface,
        borderRadius: theme.radius.md,
        paddingHorizontal: theme.spacing.md,
      }}
    >
      {SLOT_ORDER.map((index, position) => {
        const label = EQUIPMENT_SLOT_NAMES[index] ?? `Slot ${index}`;
        const slot = bySlot.get(index);
        const value = slot
          ? `${itemName(itemsById, slot.itemId, slot.name)}${slot.quantity > 1 ? ` × ${formatQuantity(slot.quantity)}` : ''}`
          : 'Empty';
        return (
          <View
            key={index}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: theme.spacing.sm,
              paddingVertical: theme.spacing.xs,
              borderTopWidth: position === 0 ? 0 : 1,
              borderTopColor: colours.border,
            }}
          >
            <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
              {label}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                theme.typography.caption,
                { flexShrink: 1, color: slot ? colours.textPrimary : colours.textSecondary },
              ]}
            >
              {value}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
