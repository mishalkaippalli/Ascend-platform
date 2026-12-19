import { z } from 'zod';

export const orderIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/);
