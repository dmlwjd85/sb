// Run once on the five original album assets outside the checkout.
// Boxes use a 640 x 480 coordinate space. Only masked derivatives go to Pages.
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
const boxes=[
[[151,313,17],[169,294,20],[124,347,12],[158,346,14],[222,357,15],[252,343,12],[290,342,19],[308,332,13],[350,331,15],[361,338,15],[396,327,15],[412,326,12],[430,318,14],[422,352,22],[446,340,21],[467,321,14],[491,332,17],[516,322,14],[551,292,18],[551,329,18],[576,337,13],[603,327,16]],
[[77,198,12],[113,190,11],[126,197,11],[163,195,25],[267,194,12],[277,194,10],[304,194,12],[335,200,12],[529,209,14],[544,195,25]],
[[92,264,15],[90,289,25],[207,240,12],[329,242,13],[386,251,14],[495,278,30],[562,241,21]],
[[87,144,19],[216,256,18],[307,224,17],[345,202,21],[382,194,19],[429,186,16],[454,182,16],[485,182,16],[566,175,16],[515,213,15],[529,240,18],[448,288,15]],
[[55,190,14],[65,249,29],[128,237,23],[237,213,16],[275,186,19],[488,246,16],[436,300,26]]
]
if(!process.argv[2])throw Error('Provide the source directory')
for(const [i,list] of boxes.entries()){
 const args=[resolve(process.argv[2],i+'.jpg'),'-resize','1920x1440!','-strip']
 for(const [x,y,w] of list){
  const size=w*3, pos='+'+Math.round(x*3-size/2)+'+'+Math.round(y*3-size*.6)
  const dim=size+'x'+Math.round(size*1.2)
  args.push('(','+clone','-crop',dim+pos,'+repage','-resize','5x6!','-scale',dim+'!',')','-geometry',pos,'-composite')
 }
 execFileSync('convert',[...args,'-quality','89','public/event/'+i+'.jpg'])
}
