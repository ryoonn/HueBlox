{
  const PRICES=SHOP.prices,PAYMENTS=SHOP.payments;
  document.querySelectorAll('[data-discord]').forEach(a=>a.href=SHOP.discord);

  const $=i=>document.getElementById(i),n=x=>x.toLocaleString('en-PH'),php=x=>'₱'+n(x);
  $('amounts').innerHTML=PRICES.map(([q,p])=>`<label class="opt"><input type="radio" name="amt" id="amt-${q}" value="${q}"${q===500?' checked':''}><span><b>${n(q)} Robux</b><i>${php(p)}</i></span></label>`).join('');
  $('pay').innerHTML=PAYMENTS.map((p,i)=>`<label class="opt"><input type="radio" name="pay" id="pay-${p}" value="${p}"${i?'':' checked'}><span><b>${p}</b></span></label>`).join('');

  const read=()=>{const q=+document.querySelector('[name=amt]:checked').value;return{q,p:PRICES.find(x=>x[0]===q)[1],pay:document.querySelector('[name=pay]:checked').value,user:$('username').value.trim().replace(/^@/,''),contact:$('contact').value.trim()}};
  const draw=()=>{
    const o=read();
    $('s-user').textContent=o.user||'Not entered';
    $('s-amt').textContent=$('b-amt').textContent=n(o.q)+' Robux';
    $('s-rate').textContent='₱'+(o.p/o.q*100).toFixed(2);
    $('s-pay').textContent=o.pay;
    $('s-total').textContent=$('b-total').textContent=php(o.p);
    $('go').textContent=$('go2').textContent=payLink({amount:o.q,total:o.p,pay:o.pay})?'Continue to '+o.pay:'Create order';
  };
  const LINE={waiting:'Waiting for your payment.',paid:'We received your payment.',processing:'We are processing your Robux.',delivered:'We delivered your Robux. Check your Roblox account.',cancelled:'This order is cancelled. Message us if you have a question.'};
  let current=null,timer;
  const store=v=>{try{localStorage.setItem('hb-order',JSON.stringify(v))}catch{}};
  const stored=()=>{try{return JSON.parse(localStorage.getItem('hb-order'))}catch{return null}};
  // A payment link can hold {amount} and {order}, or be a list with one link per Robux amount.
  const payLink=o=>{
    let l=SHOP.paymentLinks?.[o.pay];
    if(l&&typeof l==='object')l=l[o.amount];
    l=String(l||'').replaceAll('{amount}',o.total).replaceAll('{order}',o.code||'');
    return l.startsWith('https://')?l:'';
  };
  const show=o=>{
    current=o;
    const link=o.status==='waiting'?payLink(o):'',at=[o.paid_at,o.processing_at,o.delivered_at],on={waiting:0,paid:1,processing:1}[o.status];
    $('done').dataset.s=o.status;
    $('d-title').textContent='Order '+o.code;
    $('d-sum').textContent=`${n(o.amount)} Robux, ${php(o.total)}, ${o.pay}`;
    $('track').hidden=o.status==='cancelled';
    [...$('track').children].forEach((li,i)=>{li.className=i===on?'on':at[i]?'ok':'';li.querySelector('small').textContent=at[i]?new Date(at[i]).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):''});
    $('now').textContent=LINE[o.status];
    $('hint').hidden=o.status!=='waiting';
    $('hint').textContent=link?`If ${o.pay} did not open, use the button. This page changes after we confirm your payment.`:`The ${o.pay} payment page is not ready yet. Ask our customer service for help.`;
    $('payb').hidden=!link;if(link){$('payb').href=link;$('payb').textContent='Pay '+php(o.total)+' with '+o.pay}
    $('done').hidden=false;
  };
  const poll=()=>{
    clearInterval(timer);
    timer=setInterval(async()=>{
      if(document.hidden||!current?.code)return;
      if(['delivered','cancelled'].includes(current.status))return clearInterval(timer);
      try{const r=await fetch('/api/orders/'+current.code);if(r.ok){const o=await r.json();if(o.code===current.code&&o.status!==current.status)show(o)}}catch{}
    },15000);
  };
  const clear=()=>{$('uerr').textContent='';$('username').removeAttribute('aria-invalid')};
  $('f').addEventListener('input',e=>{if(e.target.id==='username')clear();draw()});
  $('f').addEventListener('change',draw);
  $('f').addEventListener('submit',async e=>{
    e.preventDefault();
    const o=read();
    if(!/^\w{3,20}$/.test(o.user)){
      $('uerr').textContent=o.user?'Check your username. Roblox usernames have 3 to 20 letters, numbers or underscores.':'Enter your Roblox username to create the order.';
      $('username').setAttribute('aria-invalid','true');$('username').focus();return;
    }
    clear();
    const go=[$('go'),$('go2')];go.forEach(b=>b.disabled=true);
    let saved,error='We could not save your order. Check your connection and try again.';
    try{
      const r=await fetch('/api/orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:o.user,amount:o.q,pay:o.pay,contact:o.contact})}),j=await r.json();
      if(r.ok)saved=j;else error=j.error||error;
    }catch{}
    go.forEach(b=>b.disabled=false);
    $('ferr').textContent=saved?'':error;
    if(!saved)return $('ferr').scrollIntoView({block:'center'});
    store({code:saved.code});
    $('copied').textContent='';
    show(saved);poll();
    $('done').focus({preventScroll:true});$('done').scrollIntoView({block:'start'});
    const link=payLink(saved);
    if(link)location.href=link;
  });
  $('copy').addEventListener('click',async()=>{
    const url=location.origin+'/?order='+current.code;
    try{await navigator.clipboard.writeText(url);$('copied').textContent='Status link copied. Open it to check this order again.'}
    catch{$('copied').textContent=url}
  });
  draw();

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
