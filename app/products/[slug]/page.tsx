import { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getAllSlugs, getProductBySlug, getRelatedProducts } from "@/lib/products";
import Button from "@/components/ui/Button";
import ProductDetail from "@/components/ProductDetail";
import ProductCard from "@/components/ProductCard";

export async function generateStaticParams() {
  const slugs = await getAllSlugs();
  return slugs.map((slug) => ({ slug }));
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://jazz-store.vercel.app";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let product = null;
  try {
    product = await getProductBySlug(slug);
  } catch {
    product = null;
  }
  if (!product) {
    return { title: "Product | Jazz" };
  }
  const image = product.variants[0]?.image;
  return {
    title: `${product.name} | Jazz`,
    description: product.description,
    alternates: { canonical: `${SITE_URL}/products/${slug}` },
    openGraph: {
      title: `${product.name} | Jazz`,
      description: product.description,
      images: image ? [{ url: image }] : undefined,
    },
  };
}

async function ProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.variants.map((v) => v.image),
    description: product.description,
    sku: product.slug,
    offers: {
      "@type": "Offer",
      priceCurrency: "LKR",
      price: product.price,
      availability:
        (product.stock ?? 0) > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetail product={product} />
    </>
  );
}

async function RelatedProducts({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let related: Awaited<ReturnType<typeof getRelatedProducts>> = [];
  try {
    related = await getRelatedProducts(slug);
  } catch {
    related = [];
  }
  if (related.length === 0) return null;
  return (
    <section className="mt-16" aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-2xl font-bold text-foreground font-display mb-6">
        Complete the Look
      </h2>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {related.map((p) => (
          <ProductCard key={p.slug} product={p} />
        ))}
      </div>
    </section>
  );
}

export default function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="min-h-[85vh] pt-10 pb-20 px-6 lg:px-12">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Button href="/products" variant="ghost" size="sm">
            ← Back to shop
          </Button>
        </div>
        <Suspense
          fallback={<p className="text-muted-foreground">Loading product...</p>}
        >
          <ProductContent params={params} />
        </Suspense>
        <Suspense fallback={null}>
          <RelatedProducts params={params} />
        </Suspense>
      </div>
    </main>
  );
}
