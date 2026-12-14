import { INVENTORY_SLOTS, type ItemSlot, type ReferenceItem } from '@runedex/contracts';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';
import { formatQuantity, itemName } from './itemNames';

interface InventoryGridProps {
  slots: ItemSlot[];
  itemsById: ReadonlyMap<number, ReferenceItem>;
}

const SLOT_INDEXES = Array.from({ length: INVENTORY_SLOTS }, (_, index) => index);

/** 28-slot inventory in the game's 4-column layout. Text only; no game artwork. */
export function InventoryGrid({ slots, itemsById }: InventoryGridProps) {
  const theme = useTheme();
  const { colours } = theme;
  const bySlot = new Map(slots.map((slot) => [slot.slot, slot]));

  return (
    <View
      accessibilityLabel={`Inventory, ${slots.length} of ${INVENTORY_SLOTS} slots used`}
      style={[styles.grid, { gap: theme.spacing.xxs }]}
    >
      {SLOT_INDEXES.map((index) => {
        const slot = bySlot.get(index);
        const name = slot ? itemName(itemsById, slot.itemId, slot.name) : null;
        return (
          <View
            key={index}
            accessible
            accessibilityLabel={
              slot && name
                ? `Slot ${index + 1}: ${name}, quantity ${slot.quantity}`
                : `Slot ${index + 1}: empty`
            }
            style={[
              styles.cell,
              {
                backgroundColor: slot ? colours.surfaceRaised : colours.surface,
                borderColor: colours.border,
                borderRadius: theme.radius.sm,
                padding: theme.spacing.xxs,
              },
            ]}
          >
            {slot && name ? (
              <>
                <Text
                  numberOfLines={2}
                  style={[theme.typography.micro, { color: colours.textPrimary }]}
                >
                  {name}
                </Text>
                {slot.quantity > 1 ? (
                  <Text
                    style={[theme.typography.micro, styles.quantity, { color: colours.accent }]}
                  >
                    {formatQuantity(slot.quantity)}
                  </Text>
                ) : null}
              </>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Four per row: the basis leaves room for the gaps and flexGrow fills the rest exactly
  // (28 slots = 7 full rows, so every cell ends up the same width).
  cell: {
    flexBasis: '22%',
    flexGrow: 1,
    aspectRatio: 1,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'space-between',
  },
  // Same family as micro text; tabular figures keep stack sizes aligned.
  quantity: { fontVariant: ['tabular-nums'] },
});
