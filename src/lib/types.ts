export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string };

export type FormState = { ok?: boolean; error?: string; message?: string } | null;
