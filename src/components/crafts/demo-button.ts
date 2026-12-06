/* The one primary button the craft demos share (Sign up, Order): a 28px
   blue pill with a medium label, so every demo's button is the same.
   Order draws its fill on layers of its own, so it takes the label part
   alone. */
export const DEMO_BUTTON_LABEL = "text-sm font-medium text-primary-foreground";
export const DEMO_BUTTON = `h-7 rounded-pill bg-primary-4 shadow-control ${DEMO_BUTTON_LABEL}`;
