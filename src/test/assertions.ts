import { expect } from "vitest";

export const assertEquals = <T>(actual: T, expected: T): void => {
  expect(actual).toEqual(expected);
};

export const assertMatch = (actual: string, expected: RegExp): void => {
  expect(actual).toMatch(expected);
};

export const assertStringIncludes = (
  actual: string,
  expected: string,
): void => {
  expect(actual).toContain(expected);
};

export const assertRejects = async (
  action: () => Promise<unknown>,
  errorType: new (...args: never[]) => Error,
): Promise<void> => {
  await expect(action).rejects.toBeInstanceOf(errorType);
};
