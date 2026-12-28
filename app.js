{
  const PRICES=SHOP.prices;
  document.querySelectorAll('[data-discord]').forEach(a=>a.href=SHOP.discord);
  document.querySelectorAll('[data-email]').forEach(a=>{a.href='mailto:'+SHOP.email+'?subject=HueBlox%20order';if(!a.children.length)a.textContent=SHOP.email});

  const WAIT=`${SHOP.wait.from} to ${SHOP.wait.to} minutes`;
  document.querySelectorAll('[data-wait]').forEach(e=>e.textContent=WAIT);
  const $=i=>document.getElementById(i),n=x=>x.toLocaleString('en-PH'),php=x=>'₱'+n(x);
  $('amounts').innerHTML=PRICES.map(([q,p])=>`<label class="opt"><input type="radio" name="amt" id="amt-${q}" value="${q}"><span>${coins(q)}<b>${n(q)} Robux</b><i data-php="${p}">${php(p)}</i></span></label>`).join('');

  const read=()=>{const q=+document.querySelector('[name=amt]:checked')?.value||0;return{q,p:PRICES.find(x=>x[0]===q)?.[1]||0,user:$('username').value.trim().replace(/^@/,''),contact:$('contact').value.trim()}};
  const draw=()=>{
    const o=read();
    $('s-user').textContent=o.user||'Not entered';
    const usd=money.inUsd(),per=o.q?o.p/o.q*100:0;
    $('s-amt').textContent=o.q?n(o.q)+' Robux':'Not chosen';
    $('b-amt').textContent=!o.q?'Choose an amount':n(o.q)+' Robux'+(usd?' ('+php(o.p)+')':'');
    $('s-rate').parentNode.hidden=!o.q;$('s-rate').textContent=usd?money.usd(per):'₱'+per.toFixed(2);
    $('s-total').textContent=$('b-total').textContent=money.show(o.p);
    $('curnote').hidden=!usd;$('s-pay').hidden=!usd||!o.q;$('s-php').textContent=php(o.p);
    document.querySelectorAll('[data-php]').forEach(e=>e.textContent=money.show(+e.dataset.php));
  };
  const LINE={waiting:'Waiting for your payment.',checking:'We are checking your payment.',paid:'We received your payment.',processing:'We are processing your Robux.',delivered:'We delivered your Robux. Check your Roblox account.',expired:'The 1 hour to pay is over. Do not pay with the old QR code.',cancelled:'This order is cancelled. Message us if you have a question.'};
  let current=null,timer;
  const stored=()=>{try{return JSON.parse(localStorage.getItem('hb-order'))}catch{return null}};
  // A payment link can hold {amount} and {order}, or be a list with one link per Robux amount.
  const payLink=o=>{
    let l=SHOP.paymentLinks?.[o.pay];
    if(l&&typeof l==='object')l=l[o.amount];
    l=String(l||'').replaceAll('{amount}',o.total).replaceAll('{order}',o.code||'');
    return l.startsWith('https://')?l:'';
  };
  // The wait starts at the reference number, or at the payment if the buyer sent no number.
  const start=o=>['checking','paid','processing'].includes(o.status)&&(o.ref_at||o.paid_at);
  const show=o=>{
    current=o;
    // After "I have paid" the form and the QR stay open until the reference number arrives.
    const noRef=o.status==='checking'&&!o.ref,stale=o.status==='expired'||noRef&&o.left<=0;
    const link=o.status==='waiting'||noRef&&!stale?payLink(o):'',at=[o.paid_at,o.processing_at,o.delivered_at],on={waiting:0,checking:0,paid:1,processing:1}[o.status];
    $('done').dataset.s={expired:'cancelled',checking:'waiting'}[o.status]||o.status;
    $('d-title').textContent='Order '+o.code;
    $('d-sum').textContent=`${n(o.amount)} Robux, ${php(o.total)}, ${o.pay}`;
    $('track').hidden=['expired','cancelled'].includes(o.status);
    [...$('track').children].forEach((li,i)=>{li.className=i===on?'on':at[i]?'ok':'';li.querySelector('small').textContent=at[i]?new Date(at[i]).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):''});
    $('now').textContent=LINE[o.status];
    $('hint').hidden=!['waiting','checking','expired'].includes(o.status);
    $('ref').hidden=!['waiting','expired'].includes(o.status)&&!noRef;
    $('refno').placeholder=o.pay==='GCash'?'13 digits on a GCash receipt':'Reference number';
    $('rate').hidden=o.status!=='delivered'||!!o.rated_at;
    $('hint').textContent=o.status==='expired'?'Did you pay in time? Send the reference number from your receipt and we will check it.':noRef?`Send the reference number from your receipt so we can find your payment. Estimated time after that: ${WAIT}.`:o.status==='checking'?`We look for reference ending in ${o.ref} in our records. Did you type it wrong? Message our customer service.`:link?`Pay before ${new Date(Date.now()+o.left).toLocaleTimeString([],{timeStyle:'short'})}. This page changes after we confirm your payment.`:`We cannot take ${o.pay} payments here. Ask our customer service for help.`;
    const due=start(o)+SHOP.wait.to*60e3;
    $('eta').hidden=!start(o);
    if(start(o))$('eta').textContent=Date.now()<due?`Estimated time: ${WAIT}. Expect your Robux by about ${new Date(due).toLocaleTimeString([],{timeStyle:'short'})}.`:`This order needs more than ${SHOP.wait.to} minutes. Message our customer service and send your order code.`;
    $('payb').hidden=!link;if(link){$('payb').href=link;$('payb').textContent=noRef?'Show the QR code again':'Pay '+php(o.total)+' with '+o.pay}
    $('done').hidden=false;
    // A finished order shows once. The next visit starts with a clean page; the status link still opens it.
    // An expired order stays for a day, because the buyer may have paid in time.
    const end=['delivered','cancelled'].includes(o.status)||stale&&o.left<-23*3600e3;
    $('shut').hidden=!end&&!stale;
    if(end)forget(o);
  };
  const forget=o=>{
    if(stored()?.code===o.code)localStorage.removeItem('hb-order');
    history.replaceState(null,'','/');
  };
  const poll=()=>{
    clearInterval(timer);
    timer=setInterval(async()=>{
      if(document.hidden||!current?.code)return;
      if(['delivered','cancelled'].includes(current.status))return clearInterval(timer);
      try{const r=await fetch('/api/orders/'+current.code);if(r.ok){const o=await r.json();if(o.code===current.code&&(o.status!==current.status||start(o)))show(o)}}catch{}
    },15000);
  };
  const send=async(id,path,data,done)=>{
    const o=current,b=$(id).querySelector('.main'),err=$(id).querySelector('.err');
    b.disabled=true;err.textContent='';
    let error='The shop did not answer. Try again.';
    try{
      const r=await fetch(`/api/orders/${o.code}/${path}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
      if(r.ok){error='';done(o)}else error=(await r.json()).error||error;
    }catch{}
    err.textContent=error;b.disabled=false;
  };
  $('ref').addEventListener('submit',e=>{
    e.preventDefault();
    const ref=$('refno').value.replace(/[\s-]/g,'');
    send('ref','ref',{ref},o=>{show({...o,status:'checking',ref:ref.slice(-4),ref_at:Date.now()});$('now').scrollIntoView({block:'center'})});
  });
  $('rate').addEventListener('submit',e=>{
    e.preventDefault();
    const d=new FormData($('rate'));
    send('rate','rating',{stars:+d.get('stars'),easy:d.get('easy'),fast:d.get('fast'),comment:d.get('comment')},()=>{$('rate').hidden=true;$('now').textContent='Thank you for your rating.'});
  });
  const clear=()=>{$('uerr').textContent='';$('username').removeAttribute('aria-invalid')};
  $('f').addEventListener('input',e=>{if(e.target.id==='username')clear();draw()});
  $('f').addEventListener('change',e=>{if(e.target.name==='cur')money.pick(e.target.value);if(e.target.name==='amt')$('aerr').textContent='';draw()});
  $('f').addEventListener('submit',e=>{
    e.preventDefault();
    const o=read();
    $('aerr').textContent=o.q?'':'Choose a Robux amount to continue.';
    if(!/^\w{3,20}$/.test(o.user)){
      $('uerr').textContent=o.user?'Check your username. Roblox usernames have 3 to 20 letters, numbers or underscores.':'Enter your Roblox username to continue.';
      $('username').setAttribute('aria-invalid','true');$('username').focus();return;
    }
    clear();
    if(!o.q){document.querySelector('[name=amt]').focus({preventScroll:true});$('aerr').scrollIntoView({block:'center'});return}
    sessionStorage.setItem('hb-cart',JSON.stringify({username:o.user,amount:o.q,contact:o.contact}));
    location.href='/checkout';
  });
  $('copy').addEventListener('click',async()=>{
    const url=location.origin+'/?order='+current.code;
    try{await navigator.clipboard.writeText(url);$('copied').textContent='Status link copied. Open it to check this order again.'}
    catch{$('copied').textContent=url}
  });
  $('shut').addEventListener('click',()=>{forget(current);current=null;$('done').hidden=true;$('copied').textContent='';$('order').scrollIntoView({block:'start'});$('username').focus({preventScroll:true})});
  draw();
  // The PHP and USD switch appears when the dollar rate is here.
  money.load().then(ok=>{
    if(!ok)return;
    document.querySelector(`[name=cur][value=${money.cur}]`).checked=true;
    $('curnote').textContent=`Dollar prices are estimates: $1 is ₱${money.rate.toFixed(2)} on ${new Date(money.date+'T00:00').toLocaleDateString([],{dateStyle:'medium'})}. GCash, Maya and QR Ph charge you in pesos.`;
    $('cur').hidden=false;draw();
  });

  // Customer reviews. The section stays hidden until the seller shows one. Text goes in as text, never as HTML.
  (async()=>{
    try{
      const r=await fetch('/api/reviews');if(!r.ok)return;
      const d=await r.json();if(!d.list.length)return;
      const el=(tag,text,cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
      $('avg').textContent=`${d.average.toFixed(1)} out of 5, from ${n(d.count)} ${d.count===1?'rating':'ratings'}`;
      $('revs').append(...d.list.map(v=>{
        const li=el('li',''),stars=el('span','★'.repeat(v.stars),'got');
        stars.setAttribute('role','img');stars.setAttribute('aria-label',v.stars+' out of 5 stars');
        stars.append(el('span','★'.repeat(5-v.stars)));
        li.append(stars);
        if(v.comment)li.append(el('p',v.comment));
        li.append(el('small',`${v.name}, ${n(v.amount)} Robux, ${new Date(v.rated_at).toLocaleDateString([],{dateStyle:'medium'})}`));
        return li;
      }));
      $('reviews').hidden=false;
    }catch{}
  })();

  // Reopen an order from its status link, or the last one made on this device.
  (async()=>{
    const old=stored(),asked=new URLSearchParams(location.search).get('order'),code=asked||old?.code;
    if(!/^HB-[A-Z0-9]{10}$/.test(code||''))return;
    try{
      const r=await fetch('/api/orders/'+code);if(!r.ok||current)return;
      const o=await r.json();
      show(o);poll();
      if(asked)$('done').scrollIntoView({block:'start'});
    }catch{}
  })();
}
