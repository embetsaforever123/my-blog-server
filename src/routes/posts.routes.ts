import { Router, Request, Response } from "express";
import { supabase } from "../config/supabase";
import { validate } from "../middleware/validate";
import { createPostSchema, updatePostSchema } from "../schemas/post.schema";
import { authMiddleware, AuthRequest } from "../middleware/auth";

const router = Router();

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

/**
 * @swagger
 * /posts:
 *   get:
 *     summary: Get all posts
 *     tags: [Posts]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: List of posts with author info and like counts
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Post'
 */
router.get("/", async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { data, error, count } = await supabase
    .from("posts")
    .select("*, profiles!posts_profile_fkey(username), likes(id)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  const posts = data.map((post) => ({
    ...post,
    like_count: post.likes?.length || 0,
    likes: undefined,
  }));

  res.json({ posts, total: count, page, limit });
});

/**
 * @swagger
 * /posts/{slug}:
 *   get:
 *     summary: Get a single post by slug
 *     tags: [Posts]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Post with comments and likes
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Post'
 *       404:
 *         description: Post not found
 */
router.get("/:slug", async (req: Request, res: Response) => {
  const { data, error } = await supabase
    .from("posts")
    .select(
      "*, profiles!posts_profile_fkey(username), comments(*, profiles!comments_profile_fkey(username), likes!likes_comment_id_fkey(id, user_id)), likes!likes_post_id_fkey(id, user_id)"
    )
    .eq("slug", req.params.slug)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Post not found" });
    return;
  }

  res.json({
    ...data,
    like_count: data.likes?.length || 0,
  });
});

/**
 * @swagger
 * /posts:
 *   post:
 *     summary: Create a new post
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, content]
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 200
 *               content:
 *                 type: string
 *                 minLength: 10
 *     responses:
 *       201:
 *         description: Post created
 *       400:
 *         description: Validation error
 *       401:
 *         description: Not authenticated
 */
router.post(
  "/",
  authMiddleware,
  validate(createPostSchema),
  async (req: AuthRequest, res: Response) => {
    const { title, content } = req.body;
    const slug = slugify(title) + "-" + Date.now();

    const { data, error } = await req.supabaseClient!
      .from("posts")
      .insert({ title, content, slug, user_id: req.user!.id })
      .select("*, profiles!posts_profile_fkey(username)")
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
 * /posts/{id}:
 *   put:
 *     summary: Update a post (author only)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               content:
 *                 type: string
 *     responses:
 *       200:
 *         description: Post updated
 *       401:
 *         description: Not authenticated
 *       404:
 *         description: Post not found or not authorized
 */
router.put(
  "/:id",
  authMiddleware,
  validate(updatePostSchema),
  async (req: AuthRequest, res: Response) => {
    const { title, content } = req.body;
    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (title) updateData.title = title;
    if (content) updateData.content = content;

    const { data, error } = await req.supabaseClient!
      .from("posts")
      .update(updateData)
      .eq("id", req.params.id)
      .eq("user_id", req.user!.id)
      .select("*, profiles!posts_profile_fkey(username)")
      .single();

    if (error || !data) {
      res.status(404).json({ error: "Post not found or not authorized" });
      return;
    }

    res.json(data);
  }
);

/**
 * @swagger
 * /posts/{id}:
 *   delete:
 *     summary: Delete a post (author only)
 *     tags: [Posts]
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
 *         description: Post deleted
 *       401:
 *         description: Not authenticated
 *       404:
 *         description: Post not found or not authorized
 */
router.delete(
  "/:id",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    const { error } = await req.supabaseClient!
      .from("posts")
      .delete()
      .eq("id", req.params.id)
      .eq("user_id", req.user!.id);

    if (error) {
      res.status(404).json({ error: "Post not found or not authorized" });
      return;
    }

    res.json({ message: "Post deleted" });
  }
);

export default router;
