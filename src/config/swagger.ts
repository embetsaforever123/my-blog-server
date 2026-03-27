import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "My Blog API",
      version: "1.0.0",
      description: "Blog REST API with posts, comments, and likes",
    },
    servers: [{ url: "/api" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        Post: {
          type: "object",
          properties: {
            id: { type: "integer" },
            title: { type: "string" },
            content: { type: "string" },
            slug: { type: "string" },
            user_id: { type: "string", format: "uuid" },
            created_at: { type: "string", format: "date-time" },
            updated_at: { type: "string", format: "date-time" },
            profiles: {
              type: "object",
              properties: { username: { type: "string" } },
            },
          },
        },
        Comment: {
          type: "object",
          properties: {
            id: { type: "integer" },
            contents: { type: "string" },
            user_id: { type: "string", format: "uuid" },
            post_id: { type: "integer" },
            created_at: { type: "string", format: "date-time" },
            profiles: {
              type: "object",
              properties: { username: { type: "string" } },
            },
          },
        },
        Like: {
          type: "object",
          properties: {
            id: { type: "integer" },
            user_id: { type: "string", format: "uuid" },
            post_id: { type: "integer", nullable: true },
            comment_id: { type: "integer", nullable: true },
          },
        },
        Error: {
          type: "object",
          properties: {
            error: { type: "string" },
          },
        },
      },
    },
  },
  apis: ["./src/routes/*.ts"],
};

export const swaggerSpec = swaggerJsdoc(options);
