"use client";
import {useRouter} from "next/navigation";
import {SettingsDialog} from "@/components/dashboard/settings-dialog";
export default function SettingsPage(){
 const router=useRouter();
 return <SettingsDialog onClose={()=>router.replace("/dashboard")}/>;
}
