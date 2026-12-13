import {z} from 'zod';
export const waitlistSchema=z.object({email:z.string().trim().email().max(254).transform(value=>value.toLowerCase()),consent:z.literal(true)}).strict();
