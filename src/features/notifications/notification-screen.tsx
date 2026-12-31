import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/index';
import { colors, fonts } from '../../shared/theme/tokens';
import { AppIcon } from '../../shared/ui/app-icon';
import { launchYmo } from '../../shared/miniapp/ymo-launch';
import { createNotificationClient, NotificationError, type NotificationPage, type Status } from './model/client';

const client=createNotificationClient();
function Button({title,onPress,disabled=false}:{title:string;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[s.button,disabled&&s.disabled]}><Text style={s.buttonText}>{title}</Text></Pressable>;
}
function Inbox(){
 const [page,setPage]=useState<NotificationPage|null>(null);
 const [error,setError]=useState<Status|null>(null);
 const [busy,setBusy]=useState(true);
 const [launchError,setLaunchError]=useState(false);
 const active=useRef<AbortController|null>(null);
 const load=useCallback(async(after:string|null=null,mutate?:(signal:AbortSignal)=>Promise<void>)=>{
  active.current?.abort();const ctl=new AbortController();active.current=ctl;
  setBusy(true);setError(null);
  try{
   if(mutate)await mutate(ctl.signal);
   const result=await client.list(after,ctl.signal);
   if(!ctl.signal.aborted)setPage(result);
  }catch(e){
   if(!ctl.signal.aborted){
    setPage(null);setError(e instanceof NotificationError?e.kind:'unavailable');
   }
  }finally{if(!ctl.signal.aborted)setBusy(false);}
 },[]);
 useEffect(()=>{
  const ctl=new AbortController();active.current=ctl;
  void client.list(null,ctl.signal).then(result=>{if(!ctl.signal.aborted)setPage(result);})
    .catch(e=>{if(!ctl.signal.aborted)setError(e instanceof NotificationError?e.kind:'unavailable');})
    .finally(()=>{if(!ctl.signal.aborted)setBusy(false);});
  return ()=>active.current?.abort();
 },[]);
 if(busy&&!page)return <View style={s.state}><ActivityIndicator color={colors.primary}/><Text style={s.secondary}>Đang tải thông báo…</Text></View>;
 if(error)return <View style={s.card}><Text style={s.title}>{error==='disabled'?'Thông báo chưa được kích hoạt':error==='session_required'?'Phiên đăng nhập không còn quyền truy cập':'Chưa tải được thông báo'}</Text>
  <Text style={s.secondary}>{error==='session_required'?'Vui lòng đăng nhập lại để tiếp tục.':'Vui lòng thử lại sau.'}</Text>
  {error==='session_required'?<Button title="Hồ sơ" onPress={()=>router.push('/profile')}/>:<Button title="Thử lại" onPress={()=>void load()}/>}</View>;
 if(!page)return null;
 return <>
  <View style={s.card}>
    <View style={s.row}><View style={s.flex}><Text style={s.title}>Cập nhật chuyến đi</Text><Text style={s.secondary}>Nhận thông báo về chuyến đi YMo mới.</Text></View>
     <Switch accessibilityLabel="Nhận cập nhật chuyến đi" value={page.tripUpdatesEnabled} disabled={busy} onValueChange={value=>void load(null,signal=>client.preference(value,signal))} trackColor={{true:colors.primary,false:colors.border}}/></View>
  </View>
  {launchError&&<Text accessibilityRole="alert" style={s.secondary}>Chưa mở được YMo. Vui lòng thử lại.</Text>}
  <View style={s.row}><Text style={s.title}>{page.unread>0?page.unread+' chưa đọc':'Thông báo'}</Text><Button title="Làm mới" disabled={busy} onPress={()=>void load()}/></View>
  {page.items.length===0?<View style={s.state}><AppIcon name="bell" size={32} color={colors.secondary}/><Text style={s.title}>Chưa có thông báo</Text></View>:page.items.map(item=>
   <View key={item.id} style={[s.card,!item.read&&s.unread]}>
     <View style={s.row}><AppIcon name="car" size={24} color={colors.primary}/><View style={s.flex}><Text style={s.title}>Chuyến đi YMo đã hoàn thành</Text><Text style={s.secondary}>{new Date(item.occurredAt).toLocaleString('vi-VN')}</Text></View></View>
     <View style={s.row}><Button title="Mở YMo" disabled={busy} onPress={()=>{setLaunchError(false);void launchYmo().then(ok=>{if(!ok)setLaunchError(true);});}}/>{!item.read&&<Button title="Đánh dấu đã đọc" disabled={busy} onPress={()=>void load(null,signal=>client.read(item.id,signal))}/>}</View>
   </View>)}
  {page.nextCursor&&<Button title="Trang tiếp theo" disabled={busy} onPress={()=>void load(page.nextCursor)}/>}
  <Button title="Về trang đầu" disabled={busy} onPress={()=>void load()}/>
 </>;
}
export default function NotificationScreen(){
 const {state}=useAuth();
 return <SafeAreaView style={s.screen}><ScrollView contentContainerStyle={s.content}>
   <View style={s.row}><Text style={s.heading}>Thông báo</Text><Button title="Trang chủ" onPress={()=>router.replace('/')}/></View>
   {Platform.OS!=='web'?<Text style={s.secondary}>Thông báo hiện được chuẩn bị cho Web DEV.</Text>:
    state.status==='signed_in'?<Inbox key={state.profile.version}/>:
    <View style={s.card}><Text style={s.title}>Đăng nhập để xem thông báo</Text><Button title="Hồ sơ" onPress={()=>router.push('/profile')}/></View>}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:colors.background},content:{width:'100%',maxWidth:720,alignSelf:'center',padding:20,gap:14},
 heading:{fontFamily:fonts.bold,color:colors.ink,fontSize:24},title:{fontFamily:fonts.semibold,color:colors.ink,fontSize:15},secondary:{fontFamily:fonts.regular,color:colors.secondary,fontSize:13,marginTop:4},
 card:{padding:18,gap:12,borderRadius:16,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},unread:{backgroundColor:colors.primarySoft},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'},flex:{flex:1,minWidth:140},
 button:{paddingHorizontal:12,minHeight:44,justifyContent:'center',alignItems:'center',borderRadius:12,backgroundColor:colors.primarySoft},buttonText:{color:colors.primary,fontFamily:fonts.semibold,fontSize:13},disabled:{opacity:.45},
 state:{paddingVertical:50,alignItems:'center',gap:8}
});
