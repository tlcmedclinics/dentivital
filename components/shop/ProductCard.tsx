"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useUI } from "@/context/UIContext";
import Rating from "@/components/shop/Rating";
import { money } from "@/lib/format";
import type { Product } from "@/types";

export default function ProductCard({ product }: { product: Product }) {
  const { addItem, openDrawer } = useCart();
  const { toast } = useUI();
  const [added, setAdded] = useState(false);

  const soldOut = product.stock <= 0;
  const onSale = Boolean(product.compareAtPrice && product.compareAtPrice > product.price);
  const savings = onSale
    ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
    : 0;
  const [primary, secondary] = product.images ?? [];

  function handleAdd() {
    if (soldOut) return;
    addItem({
      productId: product._id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: primary ?? "",
      stock: product.stock,
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
    toast.success("Added to cart", product.name);
    openDrawer();
  }

  return (
    <article className="group flex h-full flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-white sm:rounded-[1.75rem] ring-1 ring-dv-line transition-shadow duration-500 group-hover:shadow-float">
        <Link href={`/products/${product.slug}`} className="absolute inset-0" aria-label={product.name}>
          {primary ? (
            <>
              <Image
                src={primary}
                alt={product.name}
                fill
                sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 300px"
                className={`object-contain p-3 transition-all sm:p-6 duration-700 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.06] ${
                  secondary ? "group-hover:opacity-0" : ""
                }`}
              />
              {secondary && (
                <Image
                  src={secondary}
                  alt=""
                  aria-hidden
                  fill
                  sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 300px"
                  className="scale-105 object-cover opacity-0 transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-100 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-dv-ink-soft">
              No image yet
            </div>
          )}
        </Link>

        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1.5 sm:left-4 sm:top-4">
          {onSale && (
            <span className="rounded-full bg-dv-plum-500 px-3 py-1 text-xs font-semibold text-white">
              Save {savings}%
            </span>
          )}
          {product.featured && !onSale && (
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-dv-teal-900 shadow-soft backdrop-blur">
              Best seller
            </span>
          )}
          {soldOut && (
            <span className="rounded-full bg-dv-ink px-3 py-1 text-xs font-semibold text-white">
              Sold out
            </span>
          )}
        </div>

        {/* Quick add: always visible on touch screens, slides up on hover elsewhere */}
        <button
          onClick={handleAdd}
          disabled={soldOut}
          className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-full bg-dv-teal-900 py-2.5 text-xs font-semibold sm:inset-x-4 sm:bottom-4 sm:gap-2 sm:py-3 sm:text-sm text-white shadow-lift transition-all duration-500 ease-[cubic-bezier(.22,1,.36,1)] hover:bg-dv-plum-500 disabled:cursor-not-allowed disabled:bg-dv-ink/40 [@media(hover:hover)]:translate-y-[140%] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100"
        >
          {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {soldOut ? "Sold out" : added ? "Added to cart" : "Add to cart"}
        </button>
      </div>

      <div className="flex flex-1 flex-col px-1 pt-3 sm:pt-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <Link
            href={`/products/${product.slug}`}
            className="font-display text-[15px] leading-tight text-dv-teal-900 sm:text-lg transition-colors hover:text-dv-plum-500"
          >
            {product.name}
          </Link>
          <div className="shrink-0 sm:text-right">
            <span className="block text-sm font-semibold text-dv-teal-900 sm:text-base">{money(product.price)}</span>
            {onSale && (
              <span className="block text-xs text-dv-ink-soft line-through">
                {money(product.compareAtPrice!)}
              </span>
            )}
          </div>
        </div>

        <Rating value={product.rating} count={product.reviewCount} className="mt-2" />

        {product.shortDescription && (
          <p className="mt-2 hidden text-sm leading-relaxed text-dv-ink-soft sm:line-clamp-2">
            {product.shortDescription}
          </p>
        )}

        {product.stock > 0 && product.stock <= 10 && (
          <p className="mt-2 text-xs font-medium text-dv-warning">Only {product.stock} left</p>
        )}
      </div>
    </article>
  );
}
