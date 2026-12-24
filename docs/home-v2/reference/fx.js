const hero=document.querySelector('.hero'), layer=document.createElement('canvas'),toggle=document.createElement('button')
hero.prepend(layer);hero.append(toggle);layer.ariaHidden='true'
const ctx=layer.getContext('2d'),tau=Math.PI*2, sn=Math.sin,cs=Math.cos
let reduced=matchMedia('(prefers-reduced-motion: reduce)'),running=!reduced.matches,visible=true,time=0,last=0,raf
let seed=14
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const flies=Array.from({length:46},(_,i)=>[i<26?600+rand()*460:rand()*1440,180+rand()*226,rand()*tau,1+rand()*1.4,2+Math.floor(rand()*4)])
function glow(c,x,y,r,h,color,a){
 c.save();c.translate(x,y);c.scale(r,h)
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(.4,'rgba('+color+','+a*.48+')');g.addColorStop(1,'rgba('+color+',0)')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function draw(c,t,w,h,phone){
 c.save();c.beginPath();c.rect(0,0,w,h);c.clip()
 let s=Math.max(w/1440,h/480)
 c.translate((w-1440*s)*(phone?.73:.5),(h-480*s)*(phone?.5:.54));c.scale(s,s)
 const q=t*tau/12
 c.globalCompositeOperation='screen'
 for(let i=0;i<14;i++){
 let x=713+110*sn(i*45)+80*sn(q+i*.45),y=217+24*cs(i*35)+4*cs(q+i)
 glow(c,x,y,126,12+6*cs(i),'202,222,224',.087+.035*cs(q+i))
 }
 for(let i=0;i<19;i++){
 glow(c,756+85*cs(i*17)+16*sn(q*2+i),249+i*3,19+12*cs(i),1,'252,178,119',.12+.12*sn(q*5+i*4))
 }
 for(let [x,y,a,r,k] of flies){
 x+=30*sn(q+a)+9*cs(q*3+a);y+=19*cs(q*2+a)+8*sn(q+a)
 if(phone&&y<190||!phone&&x<570&&x>90&&y<360)continue
 let l=Math.pow(.5+.5*sn(q*k+a),2)
 glow(c,x,y,r*7,r*7,'255,200,61',l*.55);glow(c,x,y,r*1.6,r*1.6,'255,252,169',l)
 }
 for(let [i,x,y] of [[0,1189,154],[1,1223,150],[2,1259,141],[3,1297,126],[4,1337,108],[5,1396,83],[6,980,324],[7,1136,262]]){
 glow(c,x,y,35,35,'255,168,57',.23+.13*sn(q*3+i))
 }
 const flicker=.52+.13*sn(q*31)+.11*cs(q*43)+.12*sn(q*8)
 glow(c,1132,354,78,66,'255,112,14',flicker)
 glow(c,1134,398,158,22,'248,113,25',flicker*.45)
 for(let i=0;i<8;i++){
 let p=(t*(i%2?17:23)/12+i*.371)%1,x=1119+3.6*i+6*p*sn(5*p+i),y=364-p*(36+13*sn(i))
 glow(c,x,y,7*(1-p)+2,18*(1-p)+2,'255,143,18',.85*(1-p))
 }
 for(let i=0;i<16;i++){
 let p=(t*(i%3+6)/12+i*.734)%1,x=1120+i*1.41+p*(29+15*sn(i))+p*10*cs(12*p+i),y=360-(62+35*cs(i))*p
 glow(c,x,y,2,3,'255,181,64',1-p)
 }
 c.restore()
}
function paint(){ctx.clearRect(0,0,layer.width,layer.height);draw(ctx,time,hero.clientWidth,hero.clientHeight,innerWidth<=600)}
function size(){
 let d=Math.min(devicePixelRatio,2);layer.width=hero.clientWidth*d;layer.height=hero.clientHeight*d;ctx.setTransform(d,0,0,d,0,0);if(running)paint()
}
function tick(now){if(now-last>=31){time+=last?Math.min(.1,(now-last)/1000):0;last=now;paint()}raf=requestAnimationFrame(tick)}
function update(){
 cancelAnimationFrame(raf);last=0
 toggle.innerHTML=running?I('M9 5v14M15 5v14'):I('M6 4v16L20 12Z');toggle.title=running?'Tắt hiệu ứng':'Bật hiệu ứng';toggle.setAttribute('aria-label',toggle.title)
 if(!running)ctx.clearRect(0,0,layer.width,layer.height)
 if(running&&visible&&!document.hidden)raf=requestAnimationFrame(tick)
}
toggle.onclick=()=>{running=!running;update()}
new ResizeObserver(size).observe(hero)
new IntersectionObserver(([e])=>{visible=e.isIntersecting;update()}).observe(hero)
document.addEventListener('visibilitychange',update)
reduced.onchange=()=>{running=!reduced.matches;update()}
size();update()
