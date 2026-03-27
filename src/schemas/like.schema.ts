import { z } from "zod";

export const createLikeSchema = z
  .object({
    post_id: z.number().int().positive().optional(),
    comment_id: z.number().int().positive().optional(),
  })
  .refine((data) => (data.post_id && !data.comment_id) || (!data.post_id && data.comment_id), {
    message: "Provide either post_id or comment_id, not both",
  });

export type CreateLikeInput = z.infer<typeof createLikeSchema>;
