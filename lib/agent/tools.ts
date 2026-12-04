import { z } from "zod";
import { connectDB } from "@/lib/db";
import { getDashboardStats } from "@/lib/data";
import { money } from "@/lib/format";
import FaqModel from "@/models/Faq";
import KnowledgeDocModel from "@/models/KnowledgeDoc";
import MessageModel from "@/models/Message";
import OrderModel from "@/models/Order";
import ProductModel from "@/models/Product";
import ShippingRateModel from "@/models/ShippingRate";
import type { ToolSchema } from "@/lib/agent/llm";
import type { SessionUser } from "@/types";

/**
 * The assistant's tools. Each one is a normal backend function: it validates
 * its own input, enforces who may see what, and returns plain JSON. The model
 * never touches the database directly — it can only ask for one of these.
 */

export type AgentProduct = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  price: number;
  priceLabel: string;
  compareAtPriceLabel: string | null;
  image: string;
  inStock: boolean;
  stock: number;
  rating: number;
  category: string;
  url: string;
};

/** Things the chat widget renders next to the assistant's reply. */
export type AgentUI = {
  products: AgentProduct[];
  cartSuggestions: { product: AgentProduct; quantity: number }[];
  ticketCreated: boolean;
};

export type ToolContext = {
  session: SessionUser | null;
  ui: AgentUI;
};

type ToolDef = {
  schema: ToolSchema;
  run: (args: unknown, ctx: ToolContext) => Promise<unknown>;
};

/* ---------------------------------------------------------------- helpers -- */

const MAX_TEXT = 1500;

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9؀-ۿ]+/i)
    .filter((t) => t.length > 2);
}

type ProductLean = {
  _id: unknown;
  slug: string;
  name: string;
  shortDescription?: string;
  description?: string;
  price: number;
  compareAtPrice?: number | null;
  images?: string[];
  stock?: number;
  rating?: number;
  category?: string;
  benefits?: string[];
  ingredients?: string[];
};

function toAgentProduct(p: ProductLean): AgentProduct {
  const stock = Math.max(0, Number(p.stock ?? 0));
  return {
    id: String(p._id),
    slug: p.slug,
    name: p.name,
    shortDescription: (p.shortDescription ?? "").slice(0, 240),
    price: p.price,
    priceLabel: money(p.price),
    compareAtPriceLabel:
      p.compareAtPrice && p.compareAtPrice > p.price ? money(p.compareAtPrice) : null,
    image: p.images?.[0] ?? "",
    inStock: stock > 0,
    stock,
    rating: Number(p.rating ?? 0),
    category: p.category ?? "",
    url: `/products/${p.slug}`,
  };
}

function bad(error: z.ZodError) {
  return { error: error.issues[0]?.message ?? "Invalid arguments." };
}

function pushProducts(ctx: ToolContext, list: AgentProduct[]) {
  for (const p of list) {
    if (!ctx.ui.products.some((x) => x.id === p.id)) ctx.ui.products.push(p);
  }
  ctx.ui.products = ctx.ui.products.slice(0, 6);
}

/* ----------------------------------------------------------------- tools -- */

const searchProductsArgs = z.object({
  query: z.string().trim().max(120).optional().default(""),
  category: z.string().trim().max(60).optional(),
  minPrice: z.number().min(0).optional(),
  maxPrice: z.number().min(0).optional(),
  inStockOnly: z.boolean().optional().default(false),
  limit: z.number().int().min(1).max(6).optional().default(4),
});

const search_products: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "search_products",
      description:
        "Search the live product catalogue by keywords (name, benefit, ingredient, concern such as 'sensitive teeth'), with optional category and price filters. Returns current price and stock.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Keywords. Empty string lists all products." },
          category: { type: "string" },
          minPrice: { type: "number" },
          maxPrice: { type: "number" },
          inStockOnly: { type: "boolean" },
          limit: { type: "integer", minimum: 1, maximum: 6 },
        },
        required: ["query"],
      },
    },
  },
  async run(raw, ctx) {
    const parsed = searchProductsArgs.safeParse(raw);
    if (!parsed.success) return bad(parsed.error);
    const a = parsed.data;

    await connectDB();
    const filter: Record<string, unknown> = { active: { $ne: false } };
    if (a.category) filter.category = new RegExp(`^${escapeRegex(a.category)}$`, "i");
    if (a.minPrice !== undefined || a.maxPrice !== undefined) {
      filter.price = {
        ...(a.minPrice !== undefined ? { $gte: a.minPrice } : {}),
        ...(a.maxPrice !== undefined ? { $lte: a.maxPrice } : {}),
      };
    }
    if (a.inStockOnly) filter.stock = { $gt: 0 };

    const docs = (await ProductModel.find(filter).limit(200).lean()) as unknown as ProductLean[];

    // Small catalogue → score in memory. Swap for Atlas Search / embeddings
    // once the catalogue grows past a few hundred products.
    const words = tokens(a.query);
    const scored = docs
      .map((p) => {
        if (!words.length) return { p, score: 1 };
        const name = p.name.toLowerCase();
        const hay = [
          p.shortDescription,
          p.description,
          p.category,
          ...(p.benefits ?? []),
          ...(p.ingredients ?? []),
        ]
          .join(" ")
          .toLowerCase();
        let score = 0;
        for (const w of words) {
          if (name.includes(w)) score += 3;
          else if (hay.includes(w)) score += 1;
        }
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((x, y) => y.score - x.score || (y.p.rating ?? 0) - (x.p.rating ?? 0))
      .slice(0, a.limit)
      .map((x) => toAgentProduct(x.p));

    pushProducts(ctx, scored);
    return { count: scored.length, products: scored };
  },
};

const productDetailsArgs = z.object({ slugOrName: z.string().trim().min(1).max(120) });

const get_product_details: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "get_product_details",
      description:
        "Full details for one product: description, benefits, ingredients, live price and stock. Use the slug from search results, or the exact product name.",
      parameters: {
        type: "object",
        properties: { slugOrName: { type: "string" } },
        required: ["slugOrName"],
      },
    },
  },
  async run(raw, ctx) {
    const parsed = productDetailsArgs.safeParse(raw);
    if (!parsed.success) return bad(parsed.error);
    const key = parsed.data.slugOrName;

    await connectDB();
    const doc = (await ProductModel.findOne({
      active: { $ne: false },
      $or: [
        { slug: key.toLowerCase() },
        { name: new RegExp(`^${escapeRegex(key)}$`, "i") },
      ],
    }).lean()) as unknown as ProductLean | null;

    if (!doc) return { found: false };
    const product = toAgentProduct(doc);
    pushProducts(ctx, [product]);
    return {
      found: true,
      product: {
        ...product,
        description: (doc.description ?? "").slice(0, MAX_TEXT),
        benefits: doc.benefits ?? [],
        ingredients: doc.ingredients ?? [],
      },
    };
  },
};

const knowledgeArgs = z.object({ question: z.string().trim().min(2).max(300) });

const search_store_knowledge: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "search_store_knowledge",
      description:
        "Search the store's FAQs and policy documents (shipping, returns, refunds, how to use, safety, brand). Always use this before answering a policy or how-to question.",
      parameters: {
        type: "object",
        properties: { question: { type: "string" } },
        required: ["question"],
      },
    },
  },
  async run(raw) {
    const parsed = knowledgeArgs.safeParse(raw);
    if (!parsed.success) return bad(parsed.error);

    await connectDB();
    const [docs, faqs] = await Promise.all([
      KnowledgeDocModel.find({ active: { $ne: false } }).lean(),
      FaqModel.find().lean(),
    ]);

    type Entry = { source: string; title: string; text: string };
    const entries: Entry[] = [
      ...(docs as unknown as { title: string; category: string; content: string }[]).map((d) => ({
        source: `policy:${d.category}`,
        title: d.title,
        text: d.content,
      })),
      ...(faqs as unknown as { question: string; answer: string }[]).map((f) => ({
        source: "faq",
        title: f.question,
        text: f.answer,
      })),
    ];

    const words = tokens(parsed.data.question);
    const results = entries
      .map((e) => {
        const title = e.title.toLowerCase();
        const body = e.text.toLowerCase();
        let score = 0;
        for (const w of words) {
          if (title.includes(w)) score += 3;
          if (body.includes(w)) score += 1;
        }
        return { e, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ e }) => ({ ...e, text: e.text.slice(0, MAX_TEXT) }));

    return results.length
      ? { results }
      : { results: [], note: "Nothing in the knowledge base matches. Do not guess." };
  },
};

const get_shipping_options: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "get_shipping_options",
      description: "Current shipping methods with price, delivery time and free-shipping threshold.",
      parameters: { type: "object", properties: {} },
    },
  },
  async run() {
    await connectDB();
    const rates = (await ShippingRateModel.find({ active: { $ne: false } })
      .sort({ sortOrder: 1, price: 1 })
      .lean()) as unknown as {
      label: string;
      description?: string;
      price: number;
      minDays: number;
      maxDays: number;
      freeOver?: number | null;
    }[];
    return {
      options: rates.map((r) => ({
        label: r.label,
        description: r.description ?? "",
        priceLabel: money(r.price),
        deliveryDays: `${r.minDays}–${r.maxDays} days`,
        freeOverLabel: r.freeOver != null ? money(r.freeOver) : null,
      })),
    };
  },
};

type OrderLean = {
  orderNumber: string;
  email: string;
  userId?: string | null;
  status: string;
  paymentStatus: string;
  items: { name: string; quantity: number; price: number }[];
  total: number;
  trackingNumber?: string | null;
  shippingMethod?: { label: string } | null;
  timeline?: { status: string; note?: string; at: Date }[];
  createdAt?: Date;
};

function publicOrder(o: OrderLean) {
  return {
    orderNumber: o.orderNumber,
    placedAt: o.createdAt,
    status: o.status,
    paymentStatus: o.paymentStatus,
    items: o.items.map((i) => ({ name: i.name, quantity: i.quantity })),
    totalLabel: money(o.total),
    shippingMethod: o.shippingMethod?.label ?? null,
    trackingNumber: o.trackingNumber ?? null,
    lastUpdates: (o.timeline ?? []).slice(-3).map((t) => ({
      status: t.status,
      note: t.note ?? "",
      at: t.at,
    })),
  };
}

const get_my_orders: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "get_my_orders",
      description: "The signed-in customer's 5 most recent paid orders. Fails if not signed in.",
      parameters: { type: "object", properties: {} },
    },
  },
  async run(_raw, ctx) {
    if (!ctx.session) return { error: "not_signed_in" };
    await connectDB();
    const orders = (await OrderModel.find({
      $or: [{ userId: ctx.session.id }, { email: ctx.session.email.toLowerCase() }],
      paymentStatus: { $ne: "unpaid" },
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean()) as unknown as OrderLean[];
    return { orders: orders.map(publicOrder) };
  },
};

const orderStatusArgs = z.object({
  orderNumber: z.string().trim().toUpperCase().regex(/^DV-[A-Z0-9]{4,12}$/, "Order numbers look like DV-8F2K91."),
  email: z.string().trim().toLowerCase().optional(),
});

const get_order_status: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "get_order_status",
      description:
        "Status, tracking and recent updates for one order. Signed-in customers only need the order number. Guests must also give the checkout email.",
      parameters: {
        type: "object",
        properties: {
          orderNumber: { type: "string", description: "e.g. DV-8F2K91" },
          email: { type: "string", description: "Checkout email (required for guests)." },
        },
        required: ["orderNumber"],
      },
    },
  },
  async run(raw, ctx) {
    const parsed = orderStatusArgs.safeParse(raw);
    if (!parsed.success) return bad(parsed.error);
    const { orderNumber, email } = parsed.data;

    await connectDB();
    const order = (await OrderModel.findOne({ orderNumber }).lean()) as unknown as OrderLean | null;

    // Same answer for "doesn't exist" and "not yours", so order numbers
    // can't be probed.
    const notFound = { found: false, note: "No order matches those details." };
    if (!order) return notFound;

    const s = ctx.session;
    const allowed = s
      ? String(order.userId ?? "") === s.id ||
        order.email === s.email.toLowerCase() ||
        s.role === "admin"
      : Boolean(email) && order.email === email;

    if (!allowed) {
      return s ? notFound : { ...notFound, hint: "Guests need the order number AND the checkout email." };
    }
    return { found: true, order: publicOrder(order) };
  },
};

const cartArgs = z.object({
  slug: z.string().trim().min(1).max(120),
  quantity: z.number().int().min(1).max(10).optional().default(1),
});

const suggest_add_to_cart: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "suggest_add_to_cart",
      description:
        "Show the customer an 'Add to cart' button for a product. The customer must click it — this does not change the cart by itself. Only use when the customer wants to buy.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          quantity: { type: "integer", minimum: 1, maximum: 10 },
        },
        required: ["slug"],
      },
    },
  },
  async run(raw, ctx) {
    const parsed = cartArgs.safeParse(raw);
    if (!parsed.success) return bad(parsed.error);

    await connectDB();
    const doc = (await ProductModel.findOne({
      slug: parsed.data.slug.toLowerCase(),
      active: { $ne: false },
    }).lean()) as unknown as ProductLean | null;
    if (!doc) return { ok: false, error: "Product not found." };

    const product = toAgentProduct(doc);
    if (!product.inStock) return { ok: false, error: "Out of stock.", product };
    const quantity = Math.min(parsed.data.quantity, product.stock);
    ctx.ui.cartSuggestions.push({ product, quantity });
    return { ok: true, shownButtonFor: product.name, quantity };
  },
};

const ticketArgs = z.object({
  summary: z.string().trim().min(10).max(2000),
  email: z.string().trim().optional(),
  name: z.string().trim().max(80).optional(),
  orderNumber: z.string().trim().max(20).optional(),
});

const create_support_ticket: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "create_support_ticket",
      description:
        "Hand the conversation to the human support team (refunds, cancellations, damaged items, complaints, anything you can't resolve, or when the customer asks for a person). Guests must give an email so the team can reply. Summarise the issue clearly.",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string", description: "What the customer needs, with key details." },
          email: { type: "string" },
          name: { type: "string" },
          orderNumber: { type: "string" },
        },
        required: ["summary"],
      },
    },
  },
  async run(raw, ctx) {
    const parsed = ticketArgs.safeParse(raw);
    if (!parsed.success) return bad(parsed.error);
    const a = parsed.data;

    const email = (ctx.session?.email ?? a.email ?? "").toLowerCase();
    if (!z.email().safeParse(email).success) {
      return { ok: false, error: "need_email", note: "Ask the customer for their email address first." };
    }

    await connectDB();
    await MessageModel.create({
      name: ctx.session?.name ?? a.name ?? "Chat customer",
      email,
      subject: `[AI assistant]${a.orderNumber ? ` ${a.orderNumber}` : ""} Customer needs help`,
      message: a.summary,
    });
    ctx.ui.ticketCreated = true;
    return { ok: true, note: "Ticket created. The support team will reply by email." };
  },
};

/* ------------------------------------------------------ admin-only tools -- */
// Only offered to the model when the signed-in user is an admin, and each one
// checks the role again, so a customer can never reach store-wide data.

const get_store_stats: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "get_store_stats",
      description:
        "ADMIN ONLY. Store overview: total revenue, paid and pending orders, number of customers and products, low-stock count, average order value, best-selling products with units sold, and revenue for the last 14 days.",
      parameters: { type: "object", properties: {} },
    },
  },
  async run(_raw, ctx) {
    if (ctx.session?.role !== "admin") return { error: "admin_only" };
    const s = await getDashboardStats();
    return {
      revenueLabel: money(s.revenue),
      paidOrders: s.paidOrders,
      pendingOrders: s.pendingOrders,
      ordersCounted: s.orders,
      customers: s.customers,
      products: s.products,
      lowStockProducts: s.lowStock,
      averageOrderValueLabel: money(s.averageOrderValue),
      topProducts: s.topProducts.map((p) => ({
        name: p.name,
        unitsSold: p.quantity,
        revenueLabel: money(p.revenue),
      })),
      last14DaysRevenueLabel: money(s.revenueByDay.reduce((sum, d) => sum + d.total, 0)),
      note: "Revenue counts paid orders only (up to the latest 500).",
    };
  },
};

const recentOrdersArgs = z.object({
  limit: z.number().int().min(1).max(20).optional().default(10),
});

const get_recent_orders: ToolDef = {
  schema: {
    type: "function",
    function: {
      name: "get_recent_orders",
      description:
        "ADMIN ONLY. The most recent paid orders with order number, customer name, items, total, status and date.",
      parameters: {
        type: "object",
        properties: { limit: { type: "integer", minimum: 1, maximum: 20 } },
      },
    },
  },
  async run(raw, ctx) {
    if (ctx.session?.role !== "admin") return { error: "admin_only" };
    const parsed = recentOrdersArgs.safeParse(raw ?? {});
    if (!parsed.success) return bad(parsed.error);
    await connectDB();
    const orders = (await OrderModel.find({ paymentStatus: { $ne: "unpaid" } })
      .sort({ createdAt: -1 })
      .limit(parsed.data.limit)
      .lean()) as unknown as (OrderLean & { customerName?: string })[];
    return {
      orders: orders.map((o) => ({
        orderNumber: o.orderNumber,
        customer: o.customerName || o.email,
        items: o.items.map((i) => `${i.quantity} × ${i.name}`),
        totalLabel: money(o.total),
        status: o.status,
        paymentStatus: o.paymentStatus,
        placedAt: o.createdAt,
      })),
    };
  },
};

/* --------------------------------------------------------------- registry -- */

const TOOLS: ToolDef[] = [
  search_products,
  get_product_details,
  search_store_knowledge,
  get_shipping_options,
  get_my_orders,
  get_order_status,
  suggest_add_to_cart,
  create_support_ticket,
];

const ADMIN_TOOLS: ToolDef[] = [get_store_stats, get_recent_orders];

function toolsFor(session: SessionUser | null): ToolDef[] {
  return session?.role === "admin" ? [...TOOLS, ...ADMIN_TOOLS] : TOOLS;
}

/** The tool list the model is offered; admins get the store-wide tools too. */
export function toolSchemasFor(session: SessionUser | null): ToolSchema[] {
  return toolsFor(session).map((t) => t.schema);
}

export async function runTool(name: string, rawArgs: string, ctx: ToolContext): Promise<unknown> {
  const tool = toolsFor(ctx.session).find((t) => t.schema.function.name === name);
  if (!tool) return { error: `Unknown tool ${name}` };
  let args: unknown = {};
  try {
    args = rawArgs ? JSON.parse(rawArgs) : {};
  } catch {
    return { error: "Arguments were not valid JSON." };
  }
  try {
    return await tool.run(args, ctx);
  } catch (err) {
    console.error(`[agent:tool:${name}]`, err);
    return { error: "This lookup failed. Tell the customer and offer a support ticket." };
  }
}
