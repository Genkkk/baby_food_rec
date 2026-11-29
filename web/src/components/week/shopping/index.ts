/**
 * Reusable shopping list (Week + Today's tomorrow card).
 *
 *   const rows = buildShoppingRows([plan], state.pantryFoodIds, profile.units);
 *   <ShoppingFlow rows={rows} checked={keys} onToggle={toggle}
 *     heading="Mia's shopping for tomorrow" from="tomorrow" title="Shopping for tomorrow" />
 */
export { AISLE_ORDER, buildShoppingRows, displayNames, groupRows, shoppingListText, type ShopGroup, type ShopRow } from "./model";
export {
  ShoppingFlow,
  ShoppingListBody,
  ShoppingPanel,
  ShoppingSheet,
  ShoppingSummaryCard,
  useShoppingActions,
  type ShoppingActionsInput,
  type ShoppingSheetProps,
} from "./shopping-list";
