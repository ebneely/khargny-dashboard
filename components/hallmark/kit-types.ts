// The reference's API types (E:\GE\ge_ticker\web\src\api\schemas.ts), trimmed to exactly the fields
// the kit components read. The dashboard has no schemas for these, so the kit owns the shape.
export type KitUser = {
  id: string;
  name: string;
  photoUrl?: string | null;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
  roles?: string[];
};

export type KitListItem = { id: string; name: string; nameAr?: string | null; icon?: string };

export type StepState = 'pending' | 'done' | 'reverted' | 'not_applicable';

/** The escalation fields the kit's gate/step marks read. */
export type EscalationSummary = {
  id: string;
  kind: 'dev_bug' | 'it_task';
  number: string;
  status: string;
  fixed: boolean;
  productionState: StepState | null;
};
