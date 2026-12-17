import { z } from 'zod';

export const cartBookIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/);
