(()=>{const $=id=>document.getElementById(id);let token=localStorage.getItem('er_waiter_token')||'',products=[],commands=[],current=null,cart=[],category='Todas';const money=n=>(Number(n)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});async function api(url,opt={}){const h={...(opt.headers||{}),'Content-Type':'application/json'};if(token)h['x-waiter-token']=token;const r=await fetch(url,{...opt,headers:h});const d=await r.json().catch(()=>({error:'Resposta inválida do servidor.'}));if(r.status===401&&token){logout();throw Error(d.error||'Acesso expirado.')}if(!r.ok)throw Error(d.error||'Não foi possível concluir.');return d}function toast(t){$('toast').textContent=t;$('toast').style.display='block';setTimeout(()=>$('toast').style.display='none',3200)}function logout(){token='';localStorage.removeItem('er_waiter_token');$('app').classList.add('hidden');$('login').classList.remove('hidden');$('logout').classList.add('hidden')}function tab(name){document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));document.querySelectorAll('.tabbody').forEach(x=>x.classList.toggle('hidden',x.id!==name));$('detail').classList.add('hidden')}async function enter(){try{const d=await api('/api/garcom/me');$('login').classList.add('hidden');$('app').classList.remove('hidden');$('logout').classList.remove('hidden');$('who').textContent=d.waiter.name;await load();}catch(e){$('loginMsg').textContent=e.message;}}async function load(){[products,commands]=await Promise.all([api('/api/garcom/products'),api('/api/garcom/commands')]);renderCommands();renderProducts()}function renderCommands(){$('commandList').innerHTML=commands.length?commands.map(c=>`<div class="command-card"><div><b>Comanda ${esc(c.number)}</b><small>${esc(c.customer||'Sem nome')}${c.waiter_table?' • '+esc(c.waiter_table):''} • ${money(c.total)}${c.close_requested_at?' • Fechamento solicitado':''}</small></div><button data-open="${c.id}">Abrir</button></div>`).join(''):'<p class="muted">Nenhuma comanda aberta no momento.</p>';document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openDetail(Number(b.dataset.open)));}function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}async function openDetail(id){try{await load();current=commands.find(c=>Number(c.id)===id);if(!current)throw Error('Comanda não encontrada ou já fechada.');cart=[];$('orders').classList.add('hidden');$('new').classList.add('hidden');$('detail').classList.remove('hidden');renderDetail();renderProducts();}catch(e){toast(e.message)}}function renderDetail(){
$('commandTitle').textContent='Comanda '+current.number;
$('commandMeta').textContent=(current.customer||'Sem nome')+(current.waiter_table?' • '+current.waiter_table:'')+(current.close_requested_at?' • Fechamento solicitado':'');
const items=current.items||[],groups=[];
items.forEach(i=>{let key=String(i.product_id||i.name)+'|'+Number(i.unit_price||0)+'|'+String(i.sale_label||'');let g=groups.find(x=>x.key===key);if(!g){g={key,name:i.name,unit_price:Number(i.unit_price||0),qty:0,total:0,rows:[]};groups.push(g)}g.qty+=Number(i.qty||0);g.total+=Number(i.total||0);g.rows.push(i)});
$('itemList').innerHTML=groups.length?groups.map((g,n)=>`<div class="waiter-launched-group"><div class="waiter-launched-info"><strong>${esc(g.name)}</strong><small>${money(g.unit_price)} por unidade</small><b>Subtotal: ${money(g.total)}</b></div><div class="waiter-launched-qty"><span>Qtd.</span><strong>${g.qty}</strong><button type="button" class="waiter-cancel-menu" data-cancel-group="${n}">⌄ Cancelar</button></div></div>`).join(''):'<p class="muted">Ainda não há itens.</p>';
$('commandTotal').textContent='Total: '+money(current.total);
$('requestClose').disabled=!!current.close_requested_at;
$('requestClose').textContent=current.close_requested_at?'Fechamento já solicitado':'Solicitar fechamento da conta';
document.querySelectorAll('[data-cancel-group]').forEach(b=>b.onclick=()=>cancelGroup(groups[Number(b.dataset.cancelGroup)]));
}
async function cancelGroup(group){
if(!group||!current)return;
const qty=group.qty,choices=['Cancelar 1 unidade','Cancelar 2 unidades','Cancelar 3 unidades','Cancelar quantidade personalizada','Cancelar todas ('+qty+')'];
let pick=prompt('Escolha a quantidade para cancelar:\n'+choices.map((x,i)=>(i+1)+'. '+x).join('\n')+'\n\nDigite 1 a 5:');
if(pick===null)return;let amount=0;
if(pick==='1')amount=1;else if(pick==='2')amount=2;else if(pick==='3')amount=3;else if(pick==='4'){let custom=prompt('Quantas unidades deseja cancelar?');if(custom===null)return;amount=Number(custom)}else if(pick==='5')amount=qty;else{toast('Opção inválida.');return}
if(!Number.isFinite(amount)||amount<=0||amount>qty){toast('Quantidade inválida para este produto.');return}
if(!confirm('Confirmar cancelamento de '+amount+' unidade(s) de '+group.name+'?'))return;
try{let remaining=amount;for(const row of group.rows){if(remaining<=0)break;const take=Math.min(remaining,Number(row.qty)||0);await api(`/api/garcom/commands/${current.id}/items/${row.id}`,{method:'DELETE',body:JSON.stringify({qty:take})});remaining-=take;}await load();current=commands.find(c=>Number(c.id)===Number(current.id));if(current)renderDetail();else{ $('detail').classList.add('hidden');$('orders').classList.remove('hidden');}toast('Quantidade cancelada e estoque ajustado.')}catch(e){toast(e.message)}
}
function parseOpts(p){try{return Array.isArray(p.sale_options)?p.sale_options:JSON.parse(p.sale_options||'[]')}catch{return []}}function normalizeSearch(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim()}
function renderProducts(){
 if(!$('products'))return;
 const cats=['Todas',...new Set(products.map(p=>p.category||'Outros'))];
 $('categories').innerHTML=`<select id="categoryFilter" aria-label="Filtrar categoria" style="width:100%;padding:12px;border:1px solid #d1d5db;border-radius:10px;background:#fff"><option value="Todas">Todas as categorias</option>${cats.filter(c=>c!=='Todas').map(c=>`<option value="${esc(c)}" ${category===c?'selected':''}>${esc(c)}</option>`).join('')}</select>`;
 $('categoryFilter').onchange=e=>{category=e.target.value;renderProducts()};
 const term=normalizeSearch($('search').value);
 if(!term){$('products').innerHTML='';$('cart').innerHTML='';$('sendItems').disabled=true;return}
 const rows=products.filter(p=>(category==='Todas'||(p.category||'Outros')===category)&&[p.name,p.brand,p.internal_code,p.barcode,p.description].some(v=>normalizeSearch(v).includes(term)));
 $('products').innerHTML=rows.map(p=>{
   const opts=parseOpts(p);
   const choices=opts.length?opts:[{key:'',label:'Unidade',price:Number(p.price||0)}];
   const image=String(p.image||'').trim();
   const photo=image?`<div class="waiter-product-photo"><img src="${esc(image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.closest('.waiter-product-photo').classList.add('no-photo')"></div>`:'<div class="waiter-product-photo no-photo" aria-hidden="true"><span>Imagem não cadastrada</span></div>';
   const presentations=choices.map(o=>`<div class="waiter-presentation"><span>${esc(o.label||'Unidade')}</span><strong>${money(o.price)}</strong><button type="button" class="waiter-add" aria-label="Adicionar ${esc(p.name)} ${esc(o.label||'Unidade')}" onclick="window.addWaiterPresentation(${p.id},'${String(o.key||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'")}')">＋</button></div>`).join('');
   return `<article class="waiter-product-card">${photo}<div class="waiter-product-info"><h3>${esc(p.name)}</h3>${p.description?`<p class="waiter-product-description">${esc(p.description)}</p>`:''}${p.internal_code?`<small class="waiter-product-code">${esc(p.internal_code)}</small>`:''}</div><div class="waiter-presentations">${presentations}</div></article>`;
 }).join('')||'<p class="muted">Nenhum produto encontrado.</p>';
 $('cart').innerHTML='';
 $('sendItems').disabled=true;
}
async function addWaiterPresentation(productId,key){
 if(!current)return toast('Abra uma comanda antes de adicionar produtos.');
 try{
   const d=await api(`/api/garcom/commands/${current.id}/items`,{method:'POST',body:JSON.stringify({product_id:Number(productId),qty:1,sale_option_key:key})});
   current=d.command;await load();current=commands.find(c=>Number(c.id)===Number(current.id))||d.command;renderDetail();toast('Produto lançado diretamente na comanda.');
 }catch(e){toast(e.message)}
}
window.addWaiterPresentation=addWaiterPresentation;
window.deleteWaiterItem=async function(commandId,itemId){
 if(!confirm('Confirma excluir este item da comanda? O estoque será devolvido.'))return;
 try{
   const d=await api(`/api/garcom/commands/${commandId}/items/${itemId}`,{method:'DELETE'});
   if(d.commandDeleted){current=null;await load();$('detail').classList.add('hidden');$('orders').classList.remove('hidden');toast('Último item excluído. Comanda vazia removida.');return;}
   await load();current=commands.find(c=>Number(c.id)===Number(commandId));if(current)renderDetail();toast('Item excluído e estoque devolvido.');
 }catch(e){toast(e.message)}
};
$('loginBtn').onclick=async()=>{try{const d=await api('/api/garcom/login',{method:'POST',body:JSON.stringify({number:$('number').value,pin:$('pin').value})});token=d.token;localStorage.setItem('er_waiter_token',token);$('pin').value='';await enter()}catch(e){$('loginMsg').textContent=e.message}};$('logout').onclick=logout;$('refresh').onclick=()=>load().then(()=>toast('Comandas atualizadas.')).catch(e=>toast(e.message));document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>tab(b.dataset.tab));$('openCommand').onclick=async()=>{try{const d=await api('/api/garcom/commands',{method:'POST',body:JSON.stringify({customer:$('customer').value,table:$('table').value})});$('customer').value='';$('table').value='';$('newMsg').textContent='Comanda '+d.command.number+' aberta!';await load();openDetail(Number(d.command.id));}catch(e){$('newMsg').textContent=e.message}};$('search').oninput=renderProducts;$('sendItems').onclick=()=>{};$('requestClose').onclick=async()=>{if(!current||!confirm('Solicitar ao caixa o fechamento desta conta?'))return;try{await api(`/api/garcom/commands/${current.id}/solicitar-fechamento`,{method:'POST',body:'{}'});await load();current=commands.find(c=>Number(c.id)===Number(current.id))||current;renderDetail();toast('Solicitação enviada ao caixa.')}catch(e){toast(e.message)}};$('back').onclick=()=>{current=null;$('detail').classList.add('hidden');$('orders').classList.remove('hidden');load().catch(e=>toast(e.message))};if(token)enter();})();