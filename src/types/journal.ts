export type JournalEntry = {
  readonly id: string;
  readonly recipeId: string;
  readonly recipeTitle: string;
  /** Private copy of the photo (relative path), or null without a photo. */
  readonly photoPath: string | null;
  /** ISO 8601 date. */
  readonly date: string;
  readonly rating: number;
  readonly comment: string;
};

export type JournalDraft = Omit<JournalEntry, 'id'>;