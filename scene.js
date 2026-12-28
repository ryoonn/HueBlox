// Header picture: a thorned rose branch over scratched, burnt paper. Everything is drawn here, no image files.
{
  let s=11;const r=()=>(s=s*16807%2147483647)/2147483647,R=(a,b)=>a+r()*(b-a),f=n=>n.toFixed(1);
  let o=`<defs><radialGradient id="glow" cx="800" cy="250" r="560" gradientUnits="userSpaceOnUse"><stop stop-color="#f6b258"/><stop offset=".22" stop-color="#d97526"/><stop offset=".5" stop-color="#8a3110"/><stop offset=".8" stop-color="#3a1208"/><stop offset="1" stop-color="#160805"/></radialGradient>
  <linearGradient id="shade"><stop stop-color="#120604"/><stop offset=".34" stop-color="#120604" stop-opacity=".72"/><stop offset=".62" stop-color="#120604" stop-opacity="0"/></linearGradient>
  <linearGradient id="fall" x2="0" y2="1"><stop stop-color="#120604" stop-opacity=".55"/><stop offset=".3" stop-color="#120604" stop-opacity="0"/><stop offset=".62" stop-color="#120604" stop-opacity="0"/><stop offset="1" stop-color="#120604"/></linearGradient>
  <radialGradient id="halo"><stop offset=".4" stop-color="#ffc46b" stop-opacity=".5"/><stop offset="1" stop-color="#ffc46b" stop-opacity="0"/></radialGradient><radialGradient id="petal" cx=".5" cy="1" r="1"><stop stop-color="#8f2f0e"/><stop offset=".45" stop-color="#e58a35"/><stop offset="1" stop-color="#ffe9b8"/></radialGradient></defs>
  <rect width="1200" height="520" fill="#160805"/><rect width="1200" height="520" fill="url(#glow)"/>`;
  // Stains, drips and scratches
  for(let i=0;i<46;i++)o+=`<ellipse cx="${f(R(0,1200))}" cy="${f(R(0,520))}" rx="${f(R(20,130))}" ry="${f(R(8,60))}" fill="${r()<.6?'#1a0703':'#f0a04a'}" opacity="${R(.03,.11).toFixed(2)}"/>`;
  for(let i=0;i<70;i++){const x=R(0,1200),y=R(-60,300);o+=`<path d="M${f(x)} ${f(y)}q${f(R(-5,5))} ${f(R(40,120))} ${f(R(-6,6))} ${f(R(90,260))}" stroke="#1a0703" stroke-width="${f(R(1,7))}" fill="none" opacity="${R(.05,.2).toFixed(2)}"/>`}
  for(let i=0;i<150;i++){const x=R(0,1200),y=R(0,520),a=R(-.5,.5)+(r()<.5?1.4:0),l=R(14,130);o+=`<path d="M${f(x)} ${f(y)}l${f(Math.cos(a)*l)} ${f(Math.sin(a)*l)}" stroke="${r()<.55?'#ffdca0':'#140603'}" stroke-width="${f(R(.4,1.5))}" opacity="${R(.12,.45).toFixed(2)}"/>`}
  for(let i=0;i<220;i++)o+=`<circle cx="${f(R(0,1200))}" cy="${f(R(0,520))}" r="${f(R(.5,2.4))}" fill="${r()<.5?'#ffdca0':'#140603'}" opacity="${R(.15,.55).toFixed(2)}"/>`;
  o+=`<rect width="1200" height="520" fill="url(#shade)"/><rect width="1200" height="520" fill="url(#fall)"/>`;

  // On phones, frame the biggest rose and darken the side behind the name
  const phone=innerWidth<700;
  if(phone)o+=`<rect x="600" width="440" height="520" fill="url(#shade)"/><rect x="600" width="440" height="520" fill="#120604" opacity=".32"/>`;

  // A branch follows four points. Thorns grow on both sides.
  const at=(p,t)=>[0,1].map(k=>{const u=1-t;return u*u*u*p[0][k]+3*u*u*t*p[1][k]+3*u*t*t*p[2][k]+t*t*t*p[3][k]});
  const branch=(p,w0,w1,n,big)=>{
    let left='',right='',thorns='';const pts=[];
    for(let i=0;i<=40;i++){const t=i/40,a=at(p,t),b=at(p,Math.min(1,t+.01)),c=at(p,Math.max(0,t-.01)),d=Math.hypot(b[0]-c[0],b[1]-c[1]),nx=-(b[1]-c[1])/d,ny=(b[0]-c[0])/d,w=(w0+(w1-w0)*t)*(1+.16*Math.sin(i*1.9));pts.push([a,nx,ny,w]);left+=`${i?'L':'M'}${f(a[0]+nx*w)} ${f(a[1]+ny*w)}`;right=`L${f(a[0]-nx*w)} ${f(a[1]-ny*w)}`+right}
    for(let i=0;i<n;i++){const[a,nx,ny,w]=pts[Math.min(39,1+Math.round((i+.5)/n*38))],k=i%2?1:-1,l=big*R(.7,1.25),tx=ny,ty=-nx,bx=a[0]+nx*k*w*.6,by=a[1]+ny*k*w*.6;
      thorns+=`M${f(bx-tx*big*.32)} ${f(by-ty*big*.32)}Q${f(bx+nx*k*l*.4)} ${f(by+ny*k*l*.4)} ${f(bx+nx*k*l+tx*l*.5)} ${f(by+ny*k*l+ty*l*.5)}Q${f(bx+nx*k*l*.35+tx*l*.35)} ${f(by+ny*k*l*.35+ty*l*.35)} ${f(bx+tx*big*.32)} ${f(by+ty*big*.32)}Z`}
    return `<path d="${thorns}" fill="#1a0804"/><path d="${left}${right}Z" fill="#1a0804"/><path d="${left}" fill="none" stroke="#e39345" stroke-width="1.3" opacity=".75"/>`;
  };
  const leaf=(x,y,k,a)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 0C10-16 32-18 52 0C32 14 10 13 0 0Z" fill="#2b0f07" stroke="#b8672c" stroke-width="1.4"/><path d="M2 0H48M14 0l8-9M14 0l9 7M28 0l7-8M28 0l8 6" stroke="#b8672c" stroke-width="1" fill="none" opacity=".8"/></g>`;
  // A rose: rings of petals, each ring smaller and turned a little
  const rose=(x,y,k,turn=0)=>{let g='';
    [[7,46,30],[6,36,26],[5,27,22],[4,18,16],[3,11,11]].forEach(([n,l,w],j)=>{for(let i=0;i<n;i++)g+=`<path d="M0 0C${-w} ${-l*.35} ${-w*.8} ${-l} ${-w*.1} ${-l}C${w*.35} ${-l*1.08} ${w*.95} ${-l*.75} ${w*.75} ${-l*.42}C${w*.6} ${-l*.15} ${w*.2} 0 0 0Z" fill="url(#petal)" stroke="#5c1c08" stroke-width="1.2" transform="rotate(${f(i*360/n+j*27+turn)})"/>`});
    return `<g transform="translate(${x} ${y}) scale(${k})"><circle r="88" fill="url(#halo)"/>${g}<circle r="4" fill="#6b210a"/></g>`};
  const bud=(x,y,k,a)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 0C-15-8-14-30 0-42C14-30 15-8 0 0Z" fill="url(#petal)" stroke="#5c1c08" stroke-width="1.2"/><path d="M0 0C-3-14 2-28 0-42" stroke="#8f2f0e" stroke-width="1.4" fill="none"/><path d="M-13-13C-9-2-4 3 0 4C4 3 9-2 13-13C7-9 4-8 0-16C-4-8-7-9-13-13Z" fill="#2b0f07" stroke="#b8672c" stroke-width="1"/></g>`;
  o+=branch([[1230,60],[1050,250],[900,60],[640,196]],9,3,20,17)
    +branch([[1010,150],[960,270],[840,300],[690,330]],6,2,13,13)
    +branch([[1230,330],[1100,300],[1010,390],[860,420]],7,2.4,12,14)
    +(phone?'':branch([[840,136],[800,90],[770,80],[716,66]],3.6,1.5,6,9)+bud(714,68,.75,-60))
    +branch([[1098,138],[1130,220],[1120,270],[1080,300]],4,1.6,6,10)
    +leaf(934,140,1.1,-60)+leaf(760,164,1,120)+leaf(872,288,1.1,75)+leaf(1006,372,1.1,-110)+leaf(1150,136,1.2,20)+leaf(708,190,.8,-150)+leaf(780,310,.8,-130)+leaf(1056,346,.9,60)
    +bud(640,198,.8,-70)+bud(688,331,.8,-95)+bud(860,421,.75,-100)
    +rose(984,150,1.15,10)+rose(816,158,.72,40)+rose(1078,304,.86,20)+rose(872,296,.6,5)+rose(1168,92,.66,60);
  const svg=document.getElementById('scene');
  if(phone)svg.setAttribute('viewBox','600 0 440 520');
  svg.innerHTML=o;
}
