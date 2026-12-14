import Link from "next/link";
export function OrteyoLogo({href="/",size="md"}:{href?:string;size?:"sm"|"md"}){
 const content=<span className="inline-flex items-center gap-2.5"><svg aria-hidden="true" viewBox="0 0 32 32" className={size==="sm"?"h-6 w-6":"h-9 w-9"} fill="none"><rect width="32" height="32" rx="7" fill="#146447"/><path d="M16 6.5 25.5 12v8L16 25.5 6.5 20v-8L16 6.5Z" stroke="#CFED83" strokeWidth="2"/><path d="m11 15 3.5 3.5L21 12" stroke="#CFED83" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg><span className={size==="sm"?"text-base font-semibold tracking-tight":"text-xl font-semibold tracking-tight"}>Orteyo</span></span>;
 return href?<Link href={href} className="inline-flex items-center" aria-label="Orteyo home">{content}</Link>:content;
}