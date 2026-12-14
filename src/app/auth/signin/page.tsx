"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Button,TextInput,PasswordInput,Stack,Alert,Text} from "@mantine/core";
import {Mail,ArrowLeft,Github} from "lucide-react";
import {AnimatePresence,motion,useReducedMotion} from "framer-motion";
import Link from "next/link";
import {OnboardingScreen,OnboardingLink} from "@/components/ui/onboarding";

function GoogleMark(){return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.1v5.1h6.6c3.9-3.6 6.1-8.8 6.1-14.8Z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9L31 34c-1.8 1.2-4.2 1.9-7 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7V15.2H5.8a20 20 0 0 0 0 17.6l6.8-5.3Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 15.2l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z"/></svg>}

export default function SignInPage(){
 const router=useRouter();
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[showForm,setShowForm]=useState(false);
 const reduced=useReducedMotion();
 const transition={duration:reduced?0:.26,ease:[.22,1,.36,1] as [number,number,number,number]};
 function changeMode(next:boolean){setError("");setShowForm(next);}
 function social(provider:"Google"|"GitHub"){setError(provider+" sign-in is not available yet. Please use email when account access is available.");}
 async function submit(e:React.FormEvent){e.preventDefault();setError("");if(process.env.NEXT_PUBLIC_STATIC_PREVIEW==="1"){setError("Account access is currently unavailable in this preview.");return;}setBusy(true);try{const r=await fetch("/api/auth/signin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const d=await r.json();if(!r.ok)throw Error(d.error||"Sign in failed.");router.replace("/dashboard/projects");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Unable to connect.");}finally{setBusy(false);}}
 return <OnboardingScreen title="Sign in to Orteyo">
   <motion.div layout={reduced?false:"size"} transition={transition} className="ort-auth-switch">
     <AnimatePresence mode="wait" initial={false}>
       {!showForm?<motion.div key="methods" initial={{opacity:0,y:reduced?0:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:reduced?0:-6}} transition={transition}>
         <Stack gap="sm">
           <Button type="button" fullWidth variant="default" className="ort-auth-method" leftSection={<GoogleMark/>} onClick={()=>social("Google")}>Sign in with Google</Button>
           <Button type="button" fullWidth variant="default" className="ort-auth-method" leftSection={<Github size={18}/>} onClick={()=>social("GitHub")}>Sign in with GitHub</Button>
           <Button type="button" fullWidth className="ort-onboarding-primary" leftSection={<Mail size={17}/>} onClick={()=>changeMode(true)}>Continue with email</Button>
           {error&&<Alert color="gray" role="status">{error}</Alert>}
           <Text size="sm" ta="center" mt="sm" c="dimmed">New to Orteyo? <Text component={Link} href="/auth/signup" size="sm" c="#146447" span fw={500}>Create an account</Text></Text>
           <OnboardingLink href="/">Back to home</OnboardingLink>
         </Stack>
       </motion.div>:<motion.div key="email" initial={{opacity:0,y:reduced?0:9}} animate={{opacity:1,y:0}} exit={{opacity:0,y:reduced?0:6}} transition={transition}>
         <form onSubmit={submit}><Stack gap="md"><TextInput label="Work email" type="email" autoComplete="email" autoFocus required value={email} onChange={e=>setEmail(e.currentTarget.value)}/><PasswordInput label="Password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.currentTarget.value)}/><Text component={Link} href="/auth/reset-password" size="sm" ta="right" c="#146447">Forgot password?</Text>{error&&<Alert color="red" role="alert">{error}</Alert>}<Button type="submit" fullWidth loading={busy} className="ort-onboarding-primary">Sign in</Button></Stack></form>
         <Button type="button" mt="md" fullWidth variant="subtle" className="ort-onboarding-secondary" leftSection={<ArrowLeft size={15}/>} disabled={busy} onClick={()=>changeMode(false)}>Other sign-in methods</Button>
       </motion.div>}
     </AnimatePresence>
   </motion.div>
 </OnboardingScreen>;
}
