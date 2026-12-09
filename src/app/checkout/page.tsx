import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutView } from "@/components/checkout/CheckoutView";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="container-dt pb-24 pt-28 md:pb-32 md:pt-36">
      <nav aria-label="Trilha de navegação" className="text-[12px] text-steel">
        <Link href="/" className="link-line hover:text-ink">Início</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page" className="text-graphite">Checkout</span>
      </nav>
      <h1 className="stretch-semi mb-10 mt-8 text-[clamp(2.4rem,6vw,5rem)] font-[600] leading-[0.92] tracking-[-0.05em]">
        Finalizar <span className="stretch-normal font-serif font-normal italic tracking-normal">compra.</span>
      </h1>
      <CheckoutView />
    </div>
  );
}
