import { z } from 'zod';

export const appInfoSchema = z.strictObject({
  name: z.string(),
  version: z.string(),
  isPackaged: z.boolean(),
  platform: z.string(),
  arch: z.string(),
  versions: z.strictObject({
    electron: z.string(),
    chrome: z.string(),
    node: z.string(),
    sqlite: z.string(),
  }),
});

export type AppInfo = z.infer<typeof appInfoSchema>;
