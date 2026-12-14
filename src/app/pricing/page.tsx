import Link from "next/link";
import {OrteyoLogo} from "@/components/ui/logo";
import {PricingSection} from "@/components/marketing/pricing";
export default function PricingPage(){return <main className="min-h-dvh bg-[#f8f7f3]"><header className="border-b border-[#e5e7e2]"><div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-5"><OrteyoLogo/><nav className="flex flex-wrap items-center gap-4 text-sm"><Link href="/#product">Product</Link><Link href="/docs">Developers</Link><Link href="/auth/signin">Log in</Link><Link href="/auth/signup" className="rounded-md bg-[#141714] px-4 py-2 text-white">Get started</Link></nav></div></header><PricingSection standalone/></main>;}
