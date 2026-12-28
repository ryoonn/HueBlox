{
  let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,pick=a=>a[r()*a.length|0];
  const top=['#7fa56b','#4f7f5b','#a9bf7c','#39695f','#6f8fb0'],mid=['#5b9cc0','#3a78a3','#8fb6cf','#7c7fb5','#4a8f94','#2c6289'],low=['#24597e','#3a7ca3','#5a6aa3','#2f7f86','#6fa3c4'];
  let o='';
  for(let i=0;i<620;i++){
    const y=r()*520,x=r()*1240-20,w=24+r()*70,c=pick(y<110?top:y<330?mid:low);
    o+=`<path d="M${x|0} ${y|0}q${w/2|0} ${(r()*12-6)|0} ${w|0} ${(r()*6-3)|0}" stroke="${c}" stroke-width="${(4+r()*9).toFixed(1)}" stroke-linecap="round" fill="none" opacity="${(.35+r()*.45).toFixed(2)}"/>`;
  }
  const pad=(x,y,w,c)=>`<g transform="translate(${x} ${y}) scale(${w/100})"><ellipse cx="4" cy="9" rx="100" ry="32" fill="#173f5a" opacity=".55"/><path d="M8 0 96-13A100 32 0 1 0 98 9Z" fill="${c}"/><path d="M-88-13A100 32 0 0 1 62-25" stroke="#d3dfa0" stroke-width="5" stroke-linecap="round" fill="none" opacity=".75"/><path d="M4 0-70-10M4 0-50 18M4 0 10 27M4 0-20-26" stroke="#2f5d47" stroke-width="2.5" opacity=".5"/></g>`;
  const petal=(a,l,c)=>`<path d="M0 0C-15 ${-l*.4} -9 ${-l*.85} 0 ${-l}C9 ${-l*.85} 15 ${-l*.4} 0 0Z" fill="${c}" transform="rotate(${a})"/>`;
  const lily=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cy="5" rx="50" ry="10" fill="#173f5a" opacity=".4"/>${[-78,78,-56,56].map(a=>petal(a,58,'#d9799b')).join('')}${[-36,36,-14,14].map(a=>petal(a,60,'#f2aec2')).join('')}${[-22,22,0].map(a=>petal(a,42,'#fde3e8')).join('')}<ellipse cy="-8" rx="9" ry="7" fill="#f0c552"/></g>`;
  o+=pad(700,205,62,'#6f9a62')+pad(850,190,48,'#86ab6b')+pad(1090,215,70,'#5f8d5f')+lily(842,186,.55)
    +pad(790,315,112,'#6c9d5f')+pad(1010,295,92,'#83ad66')+pad(1150,350,105,'#5b8c5d')+lily(1000,288,1.15)+lily(770,310,.8)
    +pad(900,415,140,'#79a862')+pad(560,400,80,'#5f9163')+pad(130,425,100,'#6c9d5f')+pad(320,455,75,'#83ad66')+lily(930,406,1.5)+lily(118,418,.75);
  document.getElementById('pond').innerHTML=o;
}
