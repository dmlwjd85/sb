import { describe, expect, it } from 'vitest';
import config from '../vite.config';

describe('GitHub Pages 경로', () => {
  it("base가 '/sb/'로 설정되어 있다", () => {
    expect((config as { base?: string }).base).toBe('/sb/');
  });
});
