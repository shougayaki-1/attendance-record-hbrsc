// src/types/action-result.ts (新規作成推奨)

export type ActionSuccess<T = void> = {
  success: true;
  data?: T;
};

export type ActionFailure = {
  success: false;
  error: string;
  fieldErrors?: Record<string, string[]>;
};

export type ActionResponse<T = void> = ActionSuccess<T> | ActionFailure;