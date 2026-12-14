"use client";
import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ActionIcon, Anchor, Button, Group, Menu } from "@mantine/core";
import { ArrowUpRight, Menu as MenuIcon } from "lucide-react";
import { OrteyoLogo } from "@/components/ui/logo";
const links=[["Product","/product"],["Solutions","/solutions"],["Developers","/developers"],["Pricing","/pricing"],["Resources","/docs"]];
export function PublicHeader({animated=false}:{animated?:boolean}){
 const pathname=usePathname();
 useEffect(()=>{
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||!("IntersectionObserver" in window))return;
  // Keep all content visible until an eligible element enters the viewport.
  const selectors=".ort-page-feature,.ort-page-next,.ort-feature,.ort-price-plan,.ort-faq,#solutions > div > div,#developers > div > div";
  const nodes=Array.from(document.querySelectorAll<HTMLElement>(selectors));
  const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;const el=entry.target as HTMLElement;el.classList.add("ort-visit-reveal");observer.unobserve(el);}}, {threshold:.12});
  nodes.forEach((el)=>{const rect=el.getBoundingClientRect();if(rect.top>=window.innerHeight)observer.observe(el);});
  return ()=>{observer.disconnect();nodes.forEach(el=>el.classList.remove("ort-visit-reveal"));};
 },[pathname]);
 return <header className={`ort-public-header ${animated?"ort-hero-header":""}`}><div className="ort-public-nav"><OrteyoLogo/><nav aria-label="Main navigation" className="ort-public-links">{links.map(([label,href])=><Anchor key={href} component={Link} href={href} c="inherit" underline="never" aria-current={pathname===href?"page":undefined}>{label}</Anchor>)}</nav><Group gap="xs" wrap="nowrap"><Menu position="bottom-end" width={220}><Menu.Target><ActionIcon variant="subtle" color="dark" className="ort-mobile-menu" aria-label="Open navigation"><MenuIcon size={21}/></ActionIcon></Menu.Target><Menu.Dropdown>{[...links,["Log in","/auth/signin"]].map(([label,href])=><Menu.Item key={href} component={Link} href={href}>{label}</Menu.Item>)}</Menu.Dropdown></Menu><Button component={Link} href="/auth/signin" variant="subtle" color="dark" className="ort-desktop-login">Log in</Button><Button component={Link} href="/auth/signup" color="dark" rightSection={<ArrowUpRight size={15}/>}>Get started</Button></Group></div></header>;
}
export function PublicFooter(){return <footer className="ort-footer"><div className="ort-footer-inner"><div className="ort-footer-grid"><div className="ort-footer-brand"><OrteyoLogo/><p>Infrastructure for identity and business verification.</p><Button component={Link} href="/auth/signup" variant="outline" className="ort-button-inverse" rightSection={<ArrowUpRight size={15}/>}>Create a workspace</Button></div>{[{title:"Product",links:[["Product overview","/product"],["Identity verification","/product/identity"],["Business verification","/product/business"],["Verification workflows","/solutions"],["Pricing","/pricing"]]},{title:"Developers",links:[["Developer platform","/developers"],["Documentation","/docs"],["Security","/security"]]},{title:"Account",links:[["Log in","/auth/signin"],["Get started","/auth/signup"]]}].map(group=><nav key={group.title} aria-label={group.title}><h3>{group.title}</h3>{group.links.map(([label,href])=><Anchor key={label} component={Link} href={href} underline="never">{label}</Anchor>)}</nav>)}</div><div className="ort-footer-bottom"><span>© {new Date().getFullYear()} Orteyo Infrastructure</span><Anchor component={Link} href="/docs" underline="never">Developer documentation <ArrowUpRight size={14}/></Anchor></div></div></footer>}
