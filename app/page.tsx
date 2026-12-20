import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <section className="flex max-w-2xl flex-col items-start gap-6 py-12 sm:py-24">
      <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
        Website analytics without cookies.
      </h1>
      <p className="max-w-lg text-lg text-muted-foreground">
        Traffic, sources and AI referrals on one screen. Open source and self-hostable.
      </p>
      <Link href="/sites" className={buttonVariants({ size: "lg" })}>
        Get started <ArrowRightIcon data-icon="inline-end" />
      </Link>
    </section>
  );
}
