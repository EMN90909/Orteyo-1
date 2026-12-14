"use client";
import { Box, Stack, Title, Text, Button, Alert } from "@mantine/core";
import { OrteyoLogo } from "@/components/ui/logo";
import Link from "next/link";
import type { ReactNode } from "react";

export function OnboardingScreen({title,description,children,step,total=6,light=false,icon,wide=false}:{title:string;description?:ReactNode;children:ReactNode;step?:number;total?:number;light?:boolean;icon?:ReactNode;wide?:boolean}){
 return <main className={"ort-onboarding "+(light?"ort-onboarding-light":"ort-onboarding-dark")}>
   <Box className={"ort-onboarding-content "+(wide?"ort-onboarding-wide":"")}>
     <Stack gap={0} align="center">
       <div className="ort-onboarding-mark" aria-hidden="true">{icon??<OrteyoLogo href="" />}</div>
       <Title order={1} className="ort-onboarding-title">{title}</Title>
       {description&&<Text className="ort-onboarding-copy" component="div">{description}</Text>}
     </Stack>
     <div className="ort-onboarding-body">{children}</div>{process.env.NEXT_PUBLIC_STATIC_PREVIEW==="1"&&<Alert color="gray" variant="light" className="ort-auth-preview">Preview only. Account operations require the Orteyo server.</Alert>}
   </Box>
   {step!==undefined&&<div className="ort-onboarding-progress" role="img" aria-label={`Step ${Math.floor(step)+1} of ${total}`}>{Array.from({length:total},(_,i)=><span key={i} data-current={i===Math.floor(step)}/>)}</div>}
 </main>;
}
export function OnboardingLink({href,children}:{href:string;children:ReactNode}){
 return <Button component={Link} href={href} variant="subtle" fullWidth className="ort-onboarding-secondary">{children}</Button>;
}
