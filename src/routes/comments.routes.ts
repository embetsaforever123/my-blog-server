import { Router, Request, Response } from "express";
import { supabase } from "../config/supabase";
import { validate } from "../middleware/validate";
import { createCommentSchema } from "../schemas/comment.schema";
import { authMiddleware, AuthRequest } from "../middleware/auth";

const router = Router();

/**
 * @swagger
 * /posts/{postId}/comments:
 *   get:
 *     summary: Get all comments for a post
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: List of comments with author info
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Comment'
 */
router.get("/posts/:postId/comments", async (req: Request, res: Response) => {
  const { data, error } = await supabase
    .from("comments")
    .select("*, profiles!comments_profile_fkey(username), likes(id, user_id)")
    .eq("post_id", req.params.postId)
    .order("created_at", { ascending: true });

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  const comments = data.map((comment) => ({
    ...comment,
    like_count: comment.likes?.length || 0,
  }));

  res.json(comments);
});

/**
 * @swagger
 * /posts/{postId}/comments:
 *   post:
 *     summary: Add a comment to a post
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contents]
 *             properties:
 *               contents:
 *                 type: string
 *                 minLength: 1
 *     responses:
 *       201:
 *         description: Comment created
 *       400:
 *         description: Validation error
 *       401:
 *         description: Not authenticated
 */
router.post(
  "/posts/:postId/comments",
  authMiddleware,
  validate(createCommentSchema),
  async (req: AuthRequest, res: Response) => {
    const { contents } = req.body;
    const postId = parseInt(req.params.postId as string);

    const { data, error } = await req.supabaseClient!
      .from("comments")
      .insert({ contents, post_id: postId, user_id: req.user!.id })
      .select("*, profiles!comments_profile_fkey(username)")
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json(data);
  }
);

/**
 * @swagger
 * /comments/{id}:
 *   delete:
 *     summary: Delete a comment (author only)
 *     tags: [Comments]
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
 *         description: Comment deleted
 *       401:
 *         description: Not authenticated
 */
router.delete(
  "/comments/:id",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    const { error } = await req.supabaseClient!
      .from("comments")
      .delete()
      .eq("id", req.params.id)
      .eq("user_id", req.user!.id);

    if (error) {
      res.status(404).json({ error: "Comment not found or not authorized" });
      return;
    }

    res.json({ message: "Comment deleted" });
  }
);

export default router;
