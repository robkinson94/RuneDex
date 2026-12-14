import type { ReferenceItem } from '@runedex/contracts';
import { render, screen } from '@testing-library/react-native';
import { InventoryGrid } from '@/features/character/InventoryGrid';
import { ThemeProvider } from '@/theme';

const coins: ReferenceItem = {
  id: 995,
  name: 'Coins',
  examine: '',
  members: false,
  value: 1,
  highAlch: null,
  lowAlch: null,
  buyLimit: null,
};

describe('InventoryGrid', () => {
  it('labels all 28 slots, naming items and falling back to the item ID', async () => {
    await render(
      <ThemeProvider>
        <InventoryGrid
          slots={[
            { slot: 0, itemId: 995, quantity: 250_000 },
            { slot: 27, itemId: 99999, quantity: 1 },
          ]}
          itemsById={new Map([[995, coins]])}
        />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText('Inventory, 2 of 28 slots used')).toBeTruthy();
    expect(screen.getByLabelText('Slot 1: Coins, quantity 250000')).toBeTruthy();
    expect(screen.getByText('250K')).toBeTruthy();
    expect(screen.getByLabelText('Slot 28: Item 99999, quantity 1')).toBeTruthy();
    expect(screen.getByLabelText('Slot 2: empty')).toBeTruthy();
  });
});
