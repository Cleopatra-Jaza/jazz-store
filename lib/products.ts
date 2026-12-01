import { prisma } from "@/lib/prisma";
import { products as seedProducts } from "@/data/products";
import type { Product } from "@/data/products";
import { slugify } from "@/lib/slug";
import { pickRelated } from "@/lib/related";

export async function getAllSlugs(): Promise<string[]> {
  try {
    const rows = await prisma.product.findMany({
      where: { active: true },
      select: { slug: true },
    });
    const slugs = rows.map((r) => r.slug);
    if (slugs.length > 0) return slugs;
  } catch {
    // DB unreachable at build time; fall back to seed data.
  }
  return seedProducts.map((p) => p.slug);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  try {
    const p = await prisma.product.findUnique({
      where: { slug },
      include: { variants: true },
    });
    if (!p || !p.active) return null;

    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      gender: p.gender,
      price: Number(p.price),
      sizes: p.sizes,
      stock: p.stock,
      description: p.description,
      variants: p.variants.map((v) => ({
        color: v.color,
        hex: v.hex,
        image: v.image,
      })),
    };
  } catch {
    console.error("Failed to load product");
    const p = seedProducts.find((s) => s.slug === slug);
    return p ? (p as Product) : null;
  }
}

export async function getAllProducts(): Promise<Product[]> {
  const rows = await prisma.product.findMany({
    where: { active: true },
    include: { variants: true },
    orderBy: { id: "asc" },
  });

  return rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    category: p.category,
    gender: p.gender,
    price: Number(p.price),
    sizes: p.sizes,
    stock: p.stock,
    description: p.description,
    variants: p.variants.map((v) => ({
      color: v.color,
      hex: v.hex,
      image: v.image,
    })),
  }));
}

export async function getRelatedProducts(slug: string): Promise<Product[]> {
  let all: Product[] = [];
  try {
    const rows = await prisma.product.findMany({
      where: { active: true },
      include: { variants: true },
      orderBy: { name: "asc" },
    });
    all = rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      gender: p.gender,
      price: Number(p.price),
      sizes: p.sizes,
      stock: p.stock,
      description: p.description,
      variants: p.variants.map((v) => ({
        color: v.color,
        hex: v.hex,
        image: v.image,
      })),
    }));
    if (all.length === 0) all = seedProducts;
  } catch {
    all = seedProducts;
  }

  const current = all.find((p) => p.slug === slug);
  if (!current) return [];
  return pickRelated(current, all, 4);
}

export async function generateUniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || "product";
  let slug = base;
  let i = 2;
  while (await prisma.product.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${i}`;
    i += 1;
  }
  return slug;
}