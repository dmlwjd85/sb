// Initial values only. Existing work and copied plans keep their explicit selections.
export const defaultBalance={sex:true,score:false,prev:true,past:true,tags:true,names:true,sport:'even',ignoreOut:true,cap:24}
export const balanceItems=[
 ['sex','남녀 균형','성별 인원을 고르게'],
 ['score','성적 균형','입력한 순위 또는 점수 반영'],
 ['prev','기존 반 분산','같은 반 친구를 고르게'],
 ['past','5학년 때 반 분산','5학년 때 같은 반이었던 학생을 고르게'],
 ['tags','학생 특성 분산','다문화·특수·생활지도·학습 지원·모범 행동'],
 ['names','동명이인 분리','성이 달라도 이름이 같으면 다른 반으로'],
 ['ignoreOut','전출 예정 별도 계산','정원과 균형에서 제외하고 마지막 번호로 배정']
]
export const sportModes={even:'종목별로 골고루 분산 (추천)',split:'축구부와 배구부를 서로 다른 반에',team:'같은 종목끼리 반드시 다른 반에',none:'적용 안 함'}

export function balanceChecks(balance,variant=false,items=balanceItems){
 return items.map(([key,title,description])=>
  '<label class="balance-check"><input type="checkbox" data-'+(variant?'variant':'balance')+'="'+key+'" '+(balance[key]?'checked':'')+'>'+
  '<span><b>'+title+(defaultBalance[key]?' <em>(추천)</em>':'')+'</b>'+(variant?'':'<small>'+description+'</small>')+'</span></label>').join('')
}
