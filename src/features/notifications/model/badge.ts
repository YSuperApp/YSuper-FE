import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useAuth } from '../../auth/index';
import { createNotificationClient } from './client';

export function useNotificationBadge(){
  const {state}=useAuth();const path=usePathname();
  const owner=Platform.OS==='web'&&state.status==='signed_in'?state.profile.version:null;
  const [badge,setBadge]=useState<{owner:string;path:string;count:number}|null>(null);
  useEffect(()=>{
    if(!owner)return;
    const controller=new AbortController();
    void createNotificationClient().list(null,controller.signal).then(page=>{
      if(!controller.signal.aborted)setBadge({owner,path,count:page.unread});
    }).catch(()=>{if(!controller.signal.aborted)setBadge(null);});
    return ()=>controller.abort();
  },[owner,path]);
  return owner&&badge?.owner===owner&&badge.path===path?badge.count:0;
}
