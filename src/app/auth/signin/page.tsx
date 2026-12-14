"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Button,TextInput,PasswordInput,Stack,Alert,Text} from "@mantine/core";
import {Mail,ArrowLeft} from "lucide-react";
import Link from "next/link";
import {OnboardingScreen,OnboardingLink} from "@/components/ui/onboarding";
export default function SignInPage(){
 const router=useRouter();const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[showForm,setShowForm]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setError("");if(process.env.NEXT_PUBLIC_STATIC_PREVIEW==="1"){setError("This public preview is not connected to the authentication server.");return;}setBusy(true);try{const r=await fetch("/api/auth/signin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const d=await r.json();if(!r.ok)throw Error(d.error||"Sign in failed.");router.replace("/dashboard/projects");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Unable to connect.");}finally{setBusy(false);}}
 return <OnboardingScreen title="Sign in to Orteyo">{!showForm?<Stack gap="sm"><Button type="button" fullWidth className="ort-onboarding-primary" leftSection={<Mail size={17}/>} onClick={()=>setShowForm(true)}>Continue with email</Button><Button component={Link} href="/auth/signup" variant="default" fullWidth>Create an account</Button><OnboardingLink href="/">Back to home</OnboardingLink></Stack>:<><form onSubmit={submit}><Stack gap="md"><TextInput label="Work email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.currentTarget.value)}/><PasswordInput label="Password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.currentTarget.value)}/><Text component={Link} href="/auth/reset-password" size="sm" ta="right" c="#cfed83">Forgot password?</Text>{error&&<Alert color="red" role="alert">{error}</Alert>}<Button type="submit" fullWidth loading={busy} className="ort-onboarding-primary">Sign in</Button></Stack></form><Button mt="md" fullWidth variant="subtle" className="ort-onboarding-secondary" leftSection={<ArrowLeft size={15}/>} onClick={()=>setShowForm(false)}>Back</Button></>}</OnboardingScreen>;
}
