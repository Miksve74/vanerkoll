export function zone(value,low,high){
 if(low!==null&&value<low)return 'low';
 if(high!==null&&value>high)return 'high';
 return 'normal';
}
export function plan(value,date,sub,prev){
 const current=zone(value,sub.low,sub.high);
 const changed=!prev||prev.revision!==sub.revision;
 const fresh=!prev||date>prev.date;
 const test=!!sub.testId&&sub.testId!==prev?.testId;
 const transition=(changed||fresh)&&(current!==(changed?'normal':prev.zone));
 const kind=transition?current:test?'test':null;
 const next={date:prev?.date>date?prev.date:date,revision:sub.revision,zone:changed||fresh?current:prev.zone,testId:sub.testId||''};
 return {kind,next};
}
export function formatLevel(cm,off){
 return off===-4380?Math.round(cm+off)+' cm över sjökort':((cm+off)/100).toLocaleString('sv-SE',{minimumFractionDigits:2,maximumFractionDigits:2})+' m '+(off===30?'RH2000':'RH00');
}
