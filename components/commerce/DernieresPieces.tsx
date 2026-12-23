"use client";
/**
 * « Vos dernières pièces regardées » (23/12) : la cliente retrouve en un geste les pièces qu'elle
 * vient de voir, au bas d'une fiche et de ses envies. Seulement avec son accord « personnalisation »,
 * qui les retient sur son appareil (lib/personalization/seen.ts). Trois pièces au plus, sans celles
 * que la page montre déjà ; rien du tout s'il n'y en a pas.
 */
import { useEffect, useId, useState } from "react";
import { useConsent } from "@/components/consent/ConsentProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Section } from "@/components/ui/Section";
import type { Product } from "@/lib/commerce/types";
import { readSeen } from "@/lib/personalization/seen";
import { ProductCard } from "./ProductCard";
import { useWishlist } from "./WishlistProvider";
import s from "./DernieresPieces.module.css";

const AU_PLUS = 3;

export function DernieresPieces({ titre, sauf = [], sansEnvies }: { titre: string; sauf?: string[]; sansEnvies?: boolean }) {
  const { has } = useConsent();
  const accord = has("personalization");
  const locale = useLocale();
  const { handles: envies } = useWishlist();
  const id = useId();
  const [pieces, setPieces] = useState<Product[]>([]);

  useEffect(() => {
    if (!accord) return;
    const vues = readSeen().flatMap((v) => (v.kind === "view" && v.handle ? [v.handle] : []));
    if (!vues.length) return;
    let ici = true;
    fetch(`/api/products?handles=${vues.join(",")}&langue=${locale}`)
      .then((r) => r.json())
      // de la dernière regardée à la plus ancienne, dans la langue de la page
      .then((j: { products: Product[] }) => ici && setPieces(vues.flatMap((h) => j.products.find((p) => p.handle === h) ?? [])))
      .catch(() => {});
    return () => {
      ici = false;
    };
  }, [accord, locale]);

  const montrees = accord ? pieces.filter((p) => !sauf.includes(p.handle) && !(sansEnvies && envies.includes(p.handle))).slice(0, AU_PLUS) : [];
  if (!montrees.length) return null;
  return (
    <Section theme="pearl" className="section" labelledBy={id}>
      <div className="container">
        <h2 id={id} className={`t-h2 ${s.titre}`}>
          {titre}
        </h2>
        <ul className={s.pieces}>
          {montrees.map((p) => (
            <li key={p.handle}>
              <ProductCard product={p} sizes="(min-width: 48rem) 30vw, 50vw" />
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
