import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../../shared/theme/tokens';
import { formatVnd, statusLabel, type WalletState } from '../model/contract';
// No API, fake number, top-up, withdrawal or payment button. Do not route until the owner-only BFF is ready.
export function WalletContent({state,onNext,onRetry}:{state:WalletState;onNext?:()=>void;onRetry?:()=>void}){
 if(state.kind!=='ready'){
  const message=state.kind==='disabled'?'Ví chưa được kích hoạt.':state.kind==='signed_out'?'Đăng nhập để xem ví.':state.kind==='loading'?'Đang tải thông tin ví.':'Không thể tải thông tin ví.';
  return <View style={s.card}><Text style={s.heading}>Ví YSuper</Text><Text style={s.text}>{message}</Text>{state.kind==='unavailable'&&onRetry&&<Pressable accessibilityRole="button" onPress={onRetry} style={s.button}><Text style={s.action}>Thử lại</Text></Pressable>}</View>;
 }
 return <View style={s.container}>
  <View style={s.card}><Text style={s.heading}>Số dư khả dụng</Text><Text accessibilityRole="header" style={s.balance}>{formatVnd(state.data.balanceVnd)}</Text></View>
  <View style={s.card}><Text accessibilityRole="header" style={s.heading}>Lịch sử giao dịch</Text>
  {state.data.transactions.length===0&&<Text style={s.text}>Chưa có giao dịch.</Text>}
  {state.data.transactions.map(item=><View key={item.id} style={s.item}><View style={s.detail}><Text style={s.text}>Thanh toán YMo</Text><Text style={s.muted}>{statusLabel[item.status]}</Text><Text style={s.muted}>{new Date(item.occurredAt).toLocaleDateString('vi-VN')}</Text></View><View><Text style={s.amount}>{formatVnd(item.amountVnd)}</Text>{item.refundedVnd>0&&<Text style={s.muted}>Hoàn {formatVnd(item.refundedVnd)}</Text>}</View></View>)}
  {state.data.nextCursor&&onNext&&<Pressable accessibilityRole="button" onPress={onNext} style={s.button}><Text style={s.action}>Xem thêm</Text></Pressable>}
  </View>
 </View>;
}
const s=StyleSheet.create({container:{gap:16},card:{borderRadius:20,padding:20,backgroundColor:'#FFFFFF',gap:12},heading:{fontFamily:fonts.bold,fontSize:17,color:colors.ink},balance:{fontFamily:fonts.bold,fontSize:30,color:colors.ink},text:{fontFamily:fonts.regular,fontSize:14,color:colors.ink},muted:{fontFamily:fonts.regular,fontSize:12,color:colors.secondary},item:{borderTopWidth:1,borderTopColor:'#E9EAF5',paddingVertical:12,flexDirection:'row',gap:12,justifyContent:'space-between'},detail:{flex:1,minWidth:0,gap:5},amount:{fontFamily:fonts.semibold,color:colors.ink,textAlign:'right'},button:{minHeight:44,alignItems:'center',justifyContent:'center'},action:{fontFamily:fonts.semibold,color:colors.primary}});
