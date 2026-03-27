import { Router, Response } from "express";
import { validate } from "../middleware/validate";
import { createLikeSchema } from "../schemas/like.schema";
import { authMiddleware, AuthRequest } from "../middleware/auth";

const router = Router();

/**
 * @swagger
 * /likes:
 *   post:
 *     summary: Like a post or comment
 *     tags: [Likes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               post_id:
 *                 type: integer
 *                 description: ID of the post to like (provide either post_id or comment_id)
 *               comment_id:
 *                 type: integer
 *                 description: ID of the comment to like (provide either post_id or comment_id)
 *     responses:
 *       201:
 *         description: Like created
 *       400:
 *         description: Validation error or already liked
 *       401:
 *         description: Not authenticated
 */
router.post(
  "/",
  authMiddleware,
  validate(createLikeSchema),
  async (req: AuthRequest, res: Response) => {
    const { post_id, comment_id } = req.body;

    const { data, error } = await req.supabaseClient!
      .from("likes")
      .insert({ user_id: req.user!.id, post_id, comment_id })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        res.status(400).json({ error: "Already liked" });
        return;
      }
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json(data);
  }
);

/**
 * @swagger
 * /likes/{id}:
 *   delete:
 *     summary: Remove a like
 *     tags: [Likes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Like removed
 *       401:
 *         description: Not authenticated
 */
router.delete(
  "/:id",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    const { error } = await req.supabaseClient!
      .from("likes")
      .delete()
      .eq("id", req.params.id)
      .eq("user_id", req.user!.id);

    if (error) {
      res.status(404).json({ error: "Like not found or not authorized" });
      return;
    }

    res.json({ message: "Like removed" });
  }
);

export default router;
