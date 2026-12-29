let pass='';let editingId=null;let editingSaleOptions=[];let xmlReturnLine=null;let xmlPackContext=null;let xmlProductHistoryStep=false;let returningToXml=false;
const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const moneyCost=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:4});
const toNumber=v=>{
 if(v===undefined||v===null||String(v).trim()==='')return 0;
 let s=String(v).trim().replace(/\s/g,'');
 const comma=s.lastIndexOf(','),dot=s.lastIndexOf('.');
 if(comma>=0&&dot>=0){
  if(comma>dot)s=s.replace(/\./g,'').replace(',','.');
  else s=s.replace(/,/g,'');
 }else if(comma>=0)s=s.replace(',','.');
 const n=Number(s);
 return Number.isFinite(n)?n:NaN;
};
const $=id=>document.getElementById(id);
const api=async(url,opt={})=>{opt.headers={...(opt.headers||{}),'x-admin-password':pass,'Content-Type':'application/json'};const r=await fetch(url,opt);const raw=await r.text();let d;try{d=JSON.parse(raw)}catch(_){throw Error('O servidor respondeu uma página HTML em vez de JSON. Confira a implantação do sistema.')}if(!r.ok)throw Error(d.error||d.message||'Erro');return d};
function login(){const pw=$('pw');pass=pw.value.trim();if(!pass){alert('Digite a senha administrativa.');return}api('/api/admin/orders').then(()=>{$('login').style.display='none';$('app').style.display='block';loadAll()}).catch(err=>alert('Erro ao entrar: '+err.message));}
function tab(id){['orders','products','purchases','suppliers','cash','reports','commands','customers','fiado','pickupSales','payables','settings'].forEach(x=>{if($(x))$(x).style.display=x===id?'block':'none'});if(id==='orders')loadOrders();if(id==='products'&&xmlReturnLine===null)loadProducts();if(id==='purchases'){loadPurchaseHistory();}if(id==='suppliers')loadSuppliers();if(id==='cash')cashToday();if(id==='reports')loadReports();if(id==='commands')loadCommands();if(id==='customers')loadCustomers();if(id==='fiado')loadFiado();if(id==='pickupSales')pickupInit();if(id==='payables')loadPayables();if(id==='settings'){installTestCleanupPanel();loadSettings().catch(()=>{});loadSandwichCapacity();}}
async function loadAll(){loadOrders();loadCustomerOptions()}
function installCompactOrderStyles(){
  if(document.getElementById('compact-order-card-styles')) return;
  const style=document.createElement('style');
  style.id='compact-order-card-styles';
  style.textContent=`
    #ordersList.order-card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:12px;align-items:start}
    #ordersList .order-card{margin:0!important;padding:14px!important;min-width:0;border:1px solid rgba(212,175,55,.35);border-radius:14px;display:flex;flex-direction:column;gap:8px;box-shadow:0 5px 16px rgba(0,0,0,.16)}
    #ordersList .order-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;border-bottom:1px solid rgba(212,175,55,.22);padding-bottom:8px}
    #ordersList .order-card-number{font-weight:800;font-size:1.02rem;line-height:1.25}
    #ordersList .order-card-customer{font-weight:600;overflow-wrap:anywhere}
    #ordersList .order-card-total{font-size:1.25rem;font-weight:900;color:#d9b65d;white-space:nowrap}
    #ordersList .order-card-items{font-size:.9rem;line-height:1.35;overflow-wrap:anywhere}
    #ordersList .order-card-meta{font-size:.88rem;line-height:1.4;overflow-wrap:anywhere}
    #ordersList .order-card-payment{font-weight:700;font-size:.86rem}
    #ordersList .order-card button{width:100%;margin-top:2px}
    #ordersList .order-card-status{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:.9rem}
    #ordersList .order-card-status select{flex:1;min-width:125px;max-width:100%}
    @media(max-width:480px){#ordersList.order-card-grid{grid-template-columns:1fr}#ordersList .order-card{padding:12px!important}}
  `;
  document.head.appendChild(style);
}
async function loadOrders(){
  const a=await api('/api/admin/orders');
  const list=$('ordersList');
  installCompactOrderStyles();
  list.classList.add('order-card-grid');
  list.innerHTML=a.map(o=>{
    const items=Array.isArray(o.items)?o.items:[];
    const subtotal=items.reduce((sum,i)=>sum+Number(i.total||0),0);
    const delivery=Math.max(0,Number(o.total||0)-subtotal);
    const paid=o.payment_confirmed===true||o.payment_confirmed===1;
    return `<div class="panel order-card">
      <div class="order-card-head">
        <div><div class="order-card-number">Pedido #${o.id}</div><div class="order-card-customer">${esc(o.customer_name||'Cliente não informado')}</div></div>
        <div class="order-card-total">${money(o.total)}</div>
      </div>
      <div class="order-card-items">${items.map(i=>`${i.qty}x ${esc(i.name)}`).join(', ')||'Itens não informados'}</div>
      <div class="order-card-meta">Subtotal: ${money(subtotal)}${delivery>0?` · Entrega: ${money(delivery)}`:''}</div>
      ${o.type==='entrega'?`<div class="order-card-meta">🛵 ${esc(o.address||'Endereço não informado')}</div>`:''}
      <div class="order-card-payment">${esc(o.payment||'Não informado')} · ${paid?'✅ PAGAMENTO CONFIRMADO':'⏳ AGUARDANDO CONFIRMAÇÃO'}</div>
      <button onclick="confirmOrderPayment(${o.id})" ${paid?'disabled':''}>CONFIRMAR PAGAMENTO E IMPRIMIR COMPROVANTE</button>
      <div class="order-card-status"><span>Status:</span><select onchange="status(${o.id},this.value)">${['novo','confirmado','preparando','pronto','entregando','finalizado','cancelado'].map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select></div>
    </div>`;
  }).join('')||'<p>Nenhum pedido.</p>';
}
async function status(id,s){await api('/api/admin/orders/'+id+'/status',{method:'PUT',body:JSON.stringify({status:s})});loadOrders()}
async function downloadProductDiagnostic(){try{const d=await api('/api/admin/products/diagnostic');const cols=['id','internal_code','name','brand','category','barcode','unit','product_type','cost_price','price','stock','min_stock','active','diagnostic_flags'];const csv=[cols.join(';'),...d.products.map(p=>cols.map(k=>{const v=p[k]??'';return '"'+String(v).replace(/"/g,'""')+'"'}).join(';'))].join('\r\n');const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='diagnostico-produtos-espetinho.csv';a.click();URL.revokeObjectURL(url);alert('Diagnóstico gerado. Produtos: '+d.total+' | Grupos com nome repetido: '+d.duplicate_name_groups+' | Grupos com EAN repetido: '+d.duplicate_ean_groups+' | Sem EAN: '+d.without_ean+' | EAN inválido/fora do padrão: '+d.invalid_ean+'\n\nO arquivo é apenas um relatório; nada foi alterado no cadastro.');}catch(e){alert('Não foi possível gerar o diagnóstico: '+e.message)}}
async function downloadDatabaseBackup(){if(!confirm('Gerar e baixar uma cópia de segurança do banco de dados? Nenhum dado será alterado.'))return;try{const r=await fetch('/api/admin/database/backup',{headers:{'x-admin-password':pass}});if(!r.ok){let m='Falha ao gerar backup';try{m=(await r.json()).error||m}catch(_){}throw Error(m)}const blob=await r.blob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='esp-reinaldo-backup.sqlite';a.click();URL.revokeObjectURL(url);alert('Backup baixado. Guarde esse arquivo em local seguro e não o envie publicamente.');}catch(e){alert('Não foi possível baixar o backup: '+e.message)}}
let cachedProducts=[];
function filterProductList(){
 const term=String($('productSearch')?.value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const rows=cachedProducts.filter(p=>[p.name,p.internal_code,p.barcode,p.category,p.product_type].some(v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(term)));
 $('productsListTable').innerHTML=rows.map(p=>`<tr>
 <td>${p.image?`<img class="admin-product-thumb" src="${escAttr(p.image)}" alt="${escAttr(p.name)}" loading="lazy" onerror="this.style.display='none'">`:'<span class="admin-product-no-photo">—</span>'}</td>
 <td><b>${esc(p.internal_code||'-')}</b></td><td>${esc(p.name||'')}</td><td>${esc(p.category||'')}</td>
 <td>${moneyCost(p.cost_price)}</td><td>${money(p.price)}</td>
 <td class="${Number(p.stock)<=Number(p.min_stock)&&Number(p.min_stock)>0?'low':''}">${esc(p.stock)} ${esc(p.unit||'un')}</td>
 <td>${p.active?'Ativo':'Inativo'}</td><td class="product-actions" colspan="2"><div class="product-action-buttons"><button type="button" onclick="editProduct(${Number(p.id)})">Editar</button>${p.active?`<button type="button" onclick="del(${Number(p.id)})">Inativar</button>`:'<span>—</span>'}</div></td>
 </tr>`).join('')||'<tr><td colspan="11">Nenhum produto encontrado.</td></tr>';
}
async function loadProducts(){
 if($('salesProductArea'))$('salesProductArea').style.display='block';if($('insumoArea'))$('insumoArea').style.display='none';
 cachedProducts=await api('/api/admin/products?type=all');
 $('productsList').innerHTML='<div class="table"><table><thead><tr><th>Foto</th><th>Código</th><th>Nome</th><th>Categoria</th><th>Tipo</th><th>Custo</th><th>Venda</th><th>Estoque</th><th>Status</th><th>Editar</th><th>Inativar</th></tr></thead><tbody id="productsListTable"></tbody></table></div>';
 filterProductList();$('productListScreen').style.display='block';$('productFormArea').style.display='none';
}
function newProductForm(){editingId=null;xmlPackContext=null;clearForm();if($('pInternalCode'))$('pInternalCode').value='Gerado automaticamente ao salvar';$('pcost').readOnly=false;$('xmlProductPackBox').style.display='none';$('productListScreen').style.display='none';$('productFormArea').style.display='block';if(typeof positionProductPhotoPreview==='function')positionProductPhotoPreview();$('productFormTitle').textContent='Cadastrar Produto Novo';}
function updateProductTypeForm(){const insumo=$('pProductType')?.value==='insumo';const price=$('pp');if(price){price.disabled=insumo;price.placeholder=insumo?'Insumo: sem preço de venda':'Preço de venda';if(insumo)price.value='0';}const panel=document.querySelector('#productFormArea .sale-options-panel');if(panel)panel.style.display=insumo?'none':'block';const site=$('psite'),command=$('pcommand');if(site){site.disabled=insumo;if(insumo)site.checked=false;}if(command){command.disabled=insumo;if(insumo)command.checked=false;}const title=$('productFormTitle');if(title&&$('pProductType'))title.textContent=insumo?'Cadastrar Insumo de Produção':'Cadastrar Produto Novo';const btn=$('saveBtn');if(btn&& !editingId)btn.textContent=insumo?'CADASTRAR INSUMO':'CADASTRAR PRODUTO';}
function cancelProductForm(){
  if(xmlReturnLine!==null && xmlProductHistoryStep){history.back();return;}
  if(xmlReturnLine!==null){returnFromXmlProduct();return;}
  $('productFormArea').style.display='none';$('productListScreen').style.display='block';clearForm();
}
function normalizeXmlPackageUnit(value){
  const s=String(value||'').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.]/g,'');
  if(/^(UN|UND|UNID|UNIDADE|UNIDADES)$/.test(s))return 'UN';
  if(/^(FD|FDO|FARDO|FARDOS)$/.test(s))return 'FD';
  if(/^(CX|CAIXA|CAIXAS)$/.test(s))return 'CX';
  if(/^(KG|KILO|KILOS|QUILO|QUILOS)$/.test(s))return 'KG';
  if(/^(L|LT|LITRO|LITROS)$/.test(s))return 'L';
  if(/^(MACO|MACOS|MCO|MCOS|MC|MCS|MCOES)$/.test(s))return 'MACO';
  if(/^(PCT|PC|PCTE|PACOTE|PACOTES)$/.test(s))return 'PCT';
  return 'UN';
}
async function startXmlProductRegistration(i){
  if(!purchaseDraft||!purchaseDraft.lines[i])return;
  xmlReturnLine=i;
  const l=purchaseDraft.lines[i];
  tab('products');
  await loadProducts();
  newProductForm();
  $('productFormTitle').textContent='Cadastrar Produto — Item da NF-e';
  $('pn').value=l.product_name||'';$('pb').value=l.barcode||'';$('pbrand').value='';$('pc').value=/cigar(r|r)o|cigaret/i.test(l.product_name||'')?'Cigarros e Tabacaria':'Bebidas';$('pu').value='un';
  const detected=Number(l.units_per_pack)||detectUnitsPerPack(l.product_name+' '+l.purchase_unit)||1;
  xmlPackContext={lineIndex:i,packageQty:Number(l.purchase_qty)||1,packageUnit:normalizeXmlPackageUnit(l.purchase_unit),lineTotal:Number(l.line_total)||0,unitsPerPack:detected};
  l.units_per_pack=detected;
  $('xmlPackBoxLabel').textContent=`${xmlPackContext.packageQty} ${xmlPackContext.packageUnit} · Total da linha ${money(xmlPackContext.lineTotal)}`;
  $('xmlPackQty').value=xmlPackContext.packageQty;$('xmlPackUnit').value=xmlPackContext.packageUnit;$('xmlUnitsPerPackForm').value=detected;$('xmlPackCost').value=xmlPackContext.lineTotal.toFixed(2);$('xmlTotalUnits').value=xmlPackContext.packageQty*detected;
  $('pcost').value=(xmlPackContext.lineTotal/Math.max(1,xmlPackContext.packageQty*detected)).toFixed(4);$('pcost').readOnly=true;$('pp').value='0';$('pstock').value='0';$('pmin').value='0';$('pd').value='';$('saveBtn').textContent='CADASTRAR E VOLTAR À NOTA';$('xmlProductPackBox').style.display='block';
  updateProductProfitPreview();
  if(!xmlProductHistoryStep){history.pushState({screen:'xml-product-form'},'',location.href);xmlProductHistoryStep=true;}
  window.scrollTo({top:0,behavior:'smooth'});
}
function detectUnitsPerPack(text){
  const s=String(text||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const isCigarette=/CIGARRO|CIGARRETE|CIGARET/.test(s);
  const isMaco=/(?:^|[^A-Z0-9])(?:MACO|MCO|MC|MCS|MCOES)(?:$|[^A-Z0-9])/.test(s);
  const isTwenty=/20\s*(?:UN|UND|UNID|UNIDADES)?(?:$|[^A-Z0-9])/.test(s);
  if(isCigarette&&(isMaco||isTwenty))return 20;
  let m=s.match(/(?:^|\D)(\d{1,3})\s*(?:UN|UND|UNID|UNIDADES|U)\b/);
  if(!m)m=s.match(/(?:FD|FARDO|CX|CAIXA|PACK|PCT|PACOTE)\s*(?:C\/?|COM)?\s*(\d{1,3})\b/);
  return m?Math.max(1,Number(m[1])):1;
}
function returnFromXmlProduct(){
  $('productFormArea').style.display='none';$('productListScreen').style.display='block';
  xmlReturnLine=null;xmlPackContext=null;xmlProductHistoryStep=false;returningToXml=false;
  tab('purchases');renderPurchaseLines();
}
function updateXmlProductPack(){if(!xmlPackContext)return;const packs=Math.max(1,Number($('xmlPackQty').value)||1),units=Math.max(1,Math.floor(Number($('xmlUnitsPerPackForm').value)||1)),total=packs*units,cost=xmlPackContext.lineTotal/total;xmlPackContext.packageUnit=$('xmlPackUnit').value||'UN';$('xmlTotalUnits').value=total;$('pcost').value=cost.toFixed(4);xmlPackContext.unitsPerPack=units;const l=purchaseDraft?.lines[xmlPackContext.lineIndex];if(l){l.units_per_pack=units;l.purchase_unit=xmlPackContext.packageUnit;l.stock_qty=total;l.stock_unit='un';l.unit_cost=cost;}updateProductProfitPreview();}
function updateProductProfitPreview(){const c=toNumber($('pcost').value),p=toNumber($('pp').value),el=$('productProfitPreview');if(!el)return;if(c>0&&p>0)el.textContent=`Markup: ${((p/c-1)*100).toFixed(1)}% · Margem bruta: ${(((p-c)/p)*100).toFixed(1)}%`;else el.textContent='Markup: — · Margem bruta: —';}


function saleOptionRows(){return [...document.querySelectorAll('#saleOptionsRows .sale-option-row')].map((row,i)=>({key:row.querySelector('.sale-key').value.trim()||('op'+i),label:row.querySelector('.sale-label').value.trim(),factor:toNumber(row.querySelector('.sale-factor').value),price:toNumber(row.querySelector('.sale-price').value)})).filter(x=>x.label&&x.factor>0&&Number.isFinite(x.price)&&x.price>=0)}
function renderSaleOptionRows(options=[]){const box=$('saleOptionsRows');if(!box)return;box.innerHTML=options.map((o,i)=>`<div class="sale-option-row row3" style="grid-template-columns:1.3fr .7fr .8fr .8fr auto;gap:5px;margin:5px 0"><input class="sale-key" value="${escAttr(o.key||('op'+i))}" placeholder="chave" aria-label="Chave"><input class="sale-label" value="${escAttr(o.label||'')}" placeholder="Apresentação (ex.: Fardo 12 un)"><input class="sale-factor" type="number" min="0.001" step="0.001" value="${Number(o.factor??1)}" placeholder="Baixa no estoque"><input class="sale-price" type="number" min="0" step="0.01" value="${Number(o.price||0)}" placeholder="Preço R$"><button type="button" onclick="this.parentElement.remove()">✕</button></div>`).join('')}
function addSaleOptionRow(){const opts=saleOptionRows();opts.push({key:'op'+(opts.length+1),label:'',factor:1,price:0});renderSaleOptionRows(opts)}
function applySalePreset(){const preset=$('salePreset');if(!preset)return;const p=preset.value;let opts=[];if(p==='cigarette'){ $('pu').value='un';$('pc').value='Cigarros e Tabacaria';opts=[{key:'un',label:'Unidade',factor:1,price:Number($('pp').value)||0},{key:'maco',label:'Maço (20 unidades)',factor:20,price:0}]}else if(p==='beer'){ $('pu').value='un';opts=[{key:'un',label:'Unidade',factor:1,price:Number($('pp').value)||0},{key:'fardo',label:'Fardo (12 unidades)',factor:12,price:0},{key:'caixa',label:'Caixa (24 unidades)',factor:24,price:0}]}else if(p==='spirit'){ $('pu').value='ml';opts=[{key:'dose',label:'Dose (50 ml)',factor:50,price:0},{key:'garrafa',label:'Garrafa (informe o volume em ml)',factor:0,price:0}]}else if(p==='cachaça'){ $('pu').value='ml';opts=[{key:'dose',label:'Dose (50 ml)',factor:50,price:0},{key:'garrafa200',label:'Garrafa 200 ml',factor:200,price:0},{key:'garrafa500',label:'Garrafa 500 ml',factor:500,price:0},{key:'garrafa1000',label:'Garrafa 1 litro',factor:1000,price:0}]}else if(p==='custom'){opts=saleOptionRows()}renderSaleOptionRows(opts)}
function inferSalePreset(p){const o=(()=>{try{return Array.isArray(p.sale_options)?p.sale_options:JSON.parse(p.sale_options||'[]')}catch(_){return []}})();if(!o.length)return 'simple';if(o.some(x=>/ma[cç]o|20 unidades/i.test(x.label)))return 'cigarette';if(o.some(x=>/fardo|caixa/i.test(x.label)))return 'beer';if(o.some(x=>/200 ml/i.test(x.label))&&o.some(x=>/500 ml/i.test(x.label)))return 'cachaça';if(o.some(x=>/dose/i.test(x.label)))return 'spirit';return 'custom'}

function setProductPhotoUrl(value){const url=String(value||'').trim();$('pi').value=url;const preview=$('photoPreview');if(!preview)return;if(!url){preview.textContent='Nenhuma imagem selecionada';return;}preview.innerHTML=`<img src="${escAttr(url)}" alt="Pré-visualização da foto" onerror="this.style.display='none'"><span>Pré-visualização da imagem</span>`;} function fill(p){editingId=p.id;editingSaleOptions=(()=>{try{return Array.isArray(p.sale_options)?p.sale_options:JSON.parse(p.sale_options||'[]')}catch(_){return []}})();$('pcost').readOnly=false;$('productListScreen').style.display='none';$('productFormArea').style.display='block';if(typeof positionProductPhotoPreview==='function')positionProductPhotoPreview();$('productFormTitle').textContent='Editar Produto · '+(p.internal_code||'Código será gerado');if($('pProductType'))$('pProductType').value=p.product_type==='insumo'?'insumo':'venda';if($('pInternalCode'))$('pInternalCode').value=p.internal_code||'';$('pfile').value='';$('photoPreview').innerHTML=p.image?`<img src="${escAttr(p.image)}" alt="Pré-visualização da foto"><span>Imagem cadastrada</span>`:'Nenhuma imagem selecionada';$('pb').value=p.barcode||'';$('pn').value=p.name||'';$('pbrand').value=p.brand||'';$('pc').value=p.category||'';$('pu').value=p.unit||'un';$('pcost').value=p.cost_price??0;$('pp').value=p.price??0;$('pstock').value=p.stock??0;$('pmin').value=p.min_stock??0;$('pi').value=p.image||'';if($('piUrl'))$('piUrl').value=(p.image&&!/^data:image\//i.test(String(p.image)))?p.image:'';$('pd').value=p.description||'';$('psite').checked=p.print_site===undefined||p.print_site===null||p.print_site===true||p.print_site===1;$('pcommand').checked=(p.print_command===true||p.print_command===1)||(p.print_command===undefined&&(p.prepare_kitchen===true||p.prepare_kitchen===1));if($('salePreset'))$('salePreset').value=inferSalePreset(p);renderSaleOptionRows(editingSaleOptions);$('saveBtn').textContent='SALVAR ALTERAÇÕES';if(typeof updateProductTypeForm==='function')updateProductTypeForm();window.scrollTo({top:0,behavior:'smooth'});}
async function editProduct(id){
  const productId=Number(id);
  if(!Number.isInteger(productId)||productId<=0){
    alert('Não foi possível identificar o produto selecionado. Atualize a lista e tente novamente.');
    return;
  }
  try{
    // A tabela é montada a partir de cachedProducts. Prioriza o registro completo
    // que gerou o botão Editar, evitando depender de uma segunda consulta.
    let product=Array.isArray(cachedProducts)
      ? cachedProducts.find(item=>Number(item.id)===productId)
      : null;

    // Se o cache não tiver o registro completo, busca novamente no servidor.
    if(!product || !Object.prototype.hasOwnProperty.call(product,'name')){
      const response=await api('/api/admin/products?type=all');
      const rows=Array.isArray(response)
        ? response
        : (Array.isArray(response?.products) ? response.products : []);
      product=rows.find(item=>Number(item.id)===productId);
    }

    if(!product){
      throw new Error('O produto selecionado não foi encontrado. Atualize a lista e tente novamente.');
    }

    // Garante que o formulário seja aberto em modo edição e preenchido com
    // todos os campos retornados pelo cadastro.
    fill(product);
    if($('productFormArea')) $('productFormArea').style.display='block';
    if($('productListScreen')) $('productListScreen').style.display='none';
    if($('productFormTitle')) $('productFormTitle').textContent='Editar Produto · '+(product.internal_code||'');
  }catch(error){
    console.error('Falha ao carregar produto para edição:',error);
    alert('Não foi possível carregar os dados do produto: '+(error?.message||'Erro inesperado.'));
  }
}
function clearForm(){editingId=null;editingSaleOptions=[];if($('pInternalCode'))$('pInternalCode').value='Gerado automaticamente ao salvar';if($('pcost'))$('pcost').readOnly=false;['pb','pn','pbrand','pc','pcost','pp','pstock','pmin','pi','pd','pfile','piUrl'].forEach(id=>{const el=$(id);if(el)el.value='';});$('photoPreview').textContent='Nenhuma imagem selecionada';if($('psite'))$('psite').checked=true;if($('pcommand'))$('pcommand').checked=false;$('pu').value='un';if($('pProductType'))$('pProductType').value='venda';if($('salePreset'))$('salePreset').value='simple';renderSaleOptionRows([]);$('saveBtn').textContent='CADASTRAR PRODUTO';if(typeof updateProductTypeForm==='function')updateProductTypeForm();}
async function lookupBarcode(){const b=$('pb').value.trim();if(!b)return alert('Passe ou digite o código de barras.');try{const d=await api('/api/admin/products/barcode/'+encodeURIComponent(b)+'/lookup');if(d.found){$('pn').value=d.name||'';$('pbrand').value=d.brand||'';$('pc').value=d.category||'Salgadinhos Chips';$('pu').value=d.unit||'un';$('pd').value=d.description||'';$('pi').value=d.image||'';if($('piUrl'))$('piUrl').value=(d.image&&!/^data:image\//i.test(String(d.image)))?d.image:'';const preview=$('photoPreview');if(preview)preview.innerHTML=d.image?`<img src="${escAttr(d.image)}" alt="Pré-visualização da foto" onerror="this.style.display='none'"><span>Pré-visualização da imagem</span>`:'Nenhuma imagem selecionada';}else alert(d.message||'Produto não encontrado.');}catch(e){alert(e.message)}}
$('pb').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();lookupBarcode()}});

function photoFile(input){const f=input.files&&input.files[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{const data=reader.result;$('pi').value=data;if($('piUrl'))$('piUrl').value='';$('photoPreview').innerHTML=`<img src="${escAttr(data)}" alt="Pré-visualização da foto"><span>Foto pronta para salvar</span>`;};reader.readAsDataURL(f);}
async function saveProduct(){const chosenType=$('pProductType')?.value==='insumo'?'insumo':'venda';const body={product_type:chosenType,name:$('pn').value.trim(),barcode:$('pb').value.trim(),brand:$('pbrand').value.trim(),category:$('pc').value.trim()||'Salgadinhos Chips',unit:$('pu').value.trim()||'un',cost_price:toNumber($('pcost').value),price:toNumber($('pp').value),stock:toNumber($('pstock').value),min_stock:toNumber($('pmin').value),image:$('pi').value.trim(),description:$('pd').value.trim(),active:xmlReturnLine===null,print_site:$('psite').checked,print_command:$('pcommand').checked,prepare_kitchen:$('pcommand').checked,sale_options:$('salePreset')?($('salePreset').value==='simple'?[]:saleOptionRows()):(editingId?editingSaleOptions:[])};if(chosenType==='insumo'){body.price=0;body.image='';body.print_site=false;body.print_command=false;body.prepare_kitchen=false;body.sale_options=[];}else if(body.sale_options.length)body.price=Number(body.sale_options[0].price)||body.price;if(!body.name)return alert('Informe o nome do produto.');if($('salePreset')&&$('salePreset').value!=='simple'&&(!body.sale_options.length||body.sale_options.some(o=>!o.label||!(o.factor>0)||!Number.isFinite(o.price)||o.price<0)))return alert('Confira as apresentações: informe nome, quantidade baixada no estoque e preço de cada uma.');try{let saved;if(editingId)saved=await api('/api/admin/products/'+editingId,{method:'PUT',body:JSON.stringify(body)});else saved=await api('/api/admin/products',{method:'POST',body:JSON.stringify(body)});if(xmlReturnLine!==null&&purchaseDraft&&purchaseDraft.lines[xmlReturnLine]){const i=xmlReturnLine;purchaseDraft.lines[i].product_id=String(saved.id);purchaseDraft.lines[i].product_name=body.name;const products=await api('/api/admin/products?type=all');purchaseDraft.lines.forEach(l=>l.products=products);xmlReturnLine=null;xmlPackContext=null;xmlProductHistoryStep=false;clearForm();tab('purchases');renderPurchaseLines();const sel=$('purchaseProduct_'+i);if(sel)sel.value=String(saved.id);alert('Produto cadastrado e vinculado à nota. Confira os outros itens e depois confirme a entrada.');}else if(chosenType==='insumo'){clearForm();$('pProductType').value='insumo';updateProductTypeForm();$('productFormArea').style.display='block';$('productListScreen').style.display='none';alert('Insumo salvo com sucesso. Pode cadastrar o próximo nesta mesma tela.');}else{clearForm();await loadProducts();$('productListScreen').style.display='block';$('productFormArea').style.display='none';alert('Produto salvo.');}}catch(e){alert(e.message)}}
async function del(id){if(!confirm('Desativar este produto?'))return;await api('/api/admin/products/'+id,{method:'DELETE'});loadProducts()}
async function deleteTestProduct(code){if(!confirm('Excluir definitivamente o cadastro de teste '+code+'? Esta ação não pode ser desfeita.'))return;try{await api('/api/admin/products/test-duplicates/'+encodeURIComponent(code),{method:'DELETE'});await loadProducts();alert(code+' excluído.');}catch(e){alert(e.message)}}
async function markProductInternal(code){if(!confirm('Marcar '+code+' como insumo e ocultá-lo do site de pedidos? O cadastro e o estoque serão mantidos.'))return;try{await api('/api/admin/products/mark-internal/'+encodeURIComponent(code),{method:'POST',body:JSON.stringify({})});await loadProducts();alert(code+' agora é insumo e não aparece na vitrine.');}catch(e){alert(e.message)}}
function csvRows(text){const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());if(!lines.length)return[];const parse=l=>{let a=[],cur='',q=false;for(let i=0;i<l.length;i++){const c=l[i];if(c==='"'){if(q&&l[i+1]==='"'){cur+='"';i++;}else q=!q;}else if(c===','&&!q){a.push(cur);cur='';}else cur+=c;}a.push(cur);return a.map(x=>x.trim())};const h=parse(lines[0]).map(x=>x.toLowerCase());return lines.slice(1).map(l=>{const v=parse(l);const o={};h.forEach((k,i)=>o[k]=v[i]||'');return o;});}
$('pcost')?.addEventListener('input',updateProductProfitPreview);$('pp')?.addEventListener('input',updateProductProfitPreview);

function exportProductsExcel(){
 if(!window.XLSX){alert('A biblioteca do Excel não carregou. Atualize a página e tente novamente.');return;}
 const rows=cachedProducts.map(p=>({codigo_ER:p.internal_code||'',codigo_barras:p.barcode||'',nome:p.name||'',marca:p.brand||'',categoria:p.category||'',unidade:p.unit||'un',custo:Number(p.cost_price||0),venda:Number(p.price||0),estoque_atual:Number(p.stock||0),estoque_minimo:Number(p.min_stock||0),descricao:p.description||''}));
 const ws=XLSX.utils.json_to_sheet(rows);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Produtos');
 XLSX.writeFile(wb,'Produtos_Espetinho_do_Reinaldo.xlsx');
}
async function importProductsExcel(){
 const file=$('xlsxProductsFile')?.files?.[0],status=$('bulkImportStatus');
 if(!file){alert('Selecione a planilha Excel que foi exportada.');return;}
 if(!window.XLSX){alert('A biblioteca do Excel não carregou. Atualize a página e tente novamente.');return;}
 try{
  status.textContent='Lendo planilha...';const data=await file.arrayBuffer();const wb=XLSX.read(data,{type:'array'});const sheet=wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_json(sheet,{defval:''});
  if(!rows.length){status.textContent='A planilha não contém produtos.';return;}
  const norm=s=>String(s??'').trim().toLowerCase();let updated=0,notFound=0,failed=[];
  const current=await api('/api/admin/products?type=all');
  for(let i=0;i<rows.length;i++){
   const r=rows[i],code=String(r.codigo_ER||r.codigo_er||r.internal_code||'').trim().toUpperCase(),barcode=String(r.codigo_barras||r.barcode||'').trim();
   let p=current.find(x=>code&&String(x.internal_code||'').toUpperCase()===code);
   if(!p&&barcode)p=current.find(x=>String(x.barcode||'').trim()===barcode);
   if(!p){notFound++;continue;}
   const val=(...keys)=>{for(const k of keys)if(Object.prototype.hasOwnProperty.call(r,k)&&r[k]!==''&&r[k]!==null&&r[k]!==undefined)return r[k];return undefined;};
   const body={name:String(val('nome','name')??p.name).trim(),barcode:p.barcode,brand:val('marca','brand')??p.brand,category:val('categoria','category')??p.category,unit:val('unidade','unit')??p.unit,cost_price:val('custo','cost_price')??p.cost_price,price:val('venda','price')??p.price,stock:p.stock,min_stock:val('estoque_minimo','min_stock')??p.min_stock,description:val('descricao','description')??p.description,image:p.image,active:p.active,product_type:p.product_type||'venda',supplier_id:p.supplier_id||null,stock_secondary:p.stock_secondary||0,stock_secondary_unit:p.stock_secondary_unit||'',print_site:p.print_site!==false&&p.print_site!==0,print_command:p.print_command===true||p.print_command===1,prepare_kitchen:p.prepare_kitchen===true||p.prepare_kitchen===1,sale_options:(()=>{try{return JSON.parse(p.sale_options||'[]')}catch(_){return[]}})()};
   try{await api('/api/admin/products/'+p.id,{method:'PUT',body:JSON.stringify(body)});updated++;}catch(e){failed.push(code+': '+e.message);}
  }
  await loadProducts();status.textContent=`Atualização concluída: ${updated} atualizado(s), ${notFound} não localizado(s), ${failed.length} com falha.`;
  alert(`Importação concluída.\nAtualizados: ${updated}\nNão localizados: ${notFound}\nFalhas: ${failed.length}${failed.length?'\n'+failed.slice(0,5).join('\n'):''}`);
 }catch(e){status.textContent='Erro ao ler/importar planilha: '+e.message;alert(status.textContent);}
}

function commandDateKey(v){return cashDateKey(v)}
function cashDateKey(v){if(!v)return '';const raw=String(v).trim();const dateOnly=raw.match(/^(\d{4}-\d{2}-\d{2})$/);if(dateOnly)return dateOnly[1];let normalized=raw;if(/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(normalized))normalized=normalized.replace(' ','T')+'Z';else if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalized)&&!/(Z|[+-]\d{2}:?\d{2})$/i.test(normalized))normalized+='Z';const d=new Date(normalized);if(Number.isNaN(d.getTime()))return '';return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
function localDateKey(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function cashToday(){if($('cashDailyView'))$('cashDailyView').style.display='block';if($('cashHistoryScreen'))$('cashHistoryScreen').style.display='none';if($('cashDate'))$('cashDate').value=localDateKey();loadCash()}
function toggleCashHistory(){if($('cashDailyView'))$('cashDailyView').style.display='none';if($('cashHistoryScreen'))$('cashHistoryScreen').style.display='block';const today=localDateKey();if(!$('cashFrom').value)$('cashFrom').value=today;if(!$('cashTo').value)$('cashTo').value=today;loadCashHistory()}
async function loadCashHistory(){const from=$('cashFrom').value,to=$('cashTo').value;if(!from||!to)return alert('Informe a data inicial e a data final.');if(from>to)return alert('A data inicial não pode ser posterior à data final.');await loadCash({from,to,history:true})}
async function loadCash(options={}){
 try{
  const [d,debts]=await Promise.all([api('/api/admin/cash'),api('/api/admin/fiado')]);
  const allRows=Array.isArray(d.rows)?d.rows:[];const today=localDateKey();
  if(!options.history&&$('cashDate')&&!$('cashDate').value)$('cashDate').value=today;
  const from=options.history?options.from:(($('cashDate')&&$('cashDate').value)||today);const to=options.history?options.to:from;
  const periodRows=allRows.filter(x=>{const k=cashDateKey(x.created_at||x.createdAt||x.date);return k&&k>=from&&k<=to});
  // Inclui também as comandas fechadas no fiado na lista; elas continuam
  // fora dos cálculos de entradas e saldo, mas entram no total pendente.
  const rows=periodRows;
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]/g,'');
  let entradas=0,saidas=0;const totals={dinheiro:0,pix:0,debito:0,credito:0,outros:0};
  for(const x of rows){const value=Number(x.value)||0;if(x.type==='saida'){saidas+=value;continue}if(x.type==='fiado')continue;if(x.type!=='entrada')continue;const pay=normalize(x.payment);if(['fiado','aprazo'].includes(pay)||pay.includes('promissoria'))continue;entradas+=value;if(pay==='dinheiro'||pay==='cash')totals.dinheiro+=value;else if(pay==='pix')totals.pix+=value;else if(['debito','cartaodebito','cartaodedebito','debit'].includes(pay))totals.debito+=value;else if(['credito','cartaocredito','cartaodecredito','credit'].includes(pay))totals.credito+=value;else totals.outros+=value}
  const pending=periodRows.filter(x=>x.type==='fiado').reduce((sum,x)=>sum+Math.max(0,Number(x.value)||0),0);const label=options.history?`Histórico do Caixa · ${from} a ${to}`:`Caixa do dia · ${from}`;
  $('cashViewLabel').textContent=options.history?'Consulta de período':'Movimento diário';
  const summaryTarget=options.history?$('cashHistorySummary'):$('cashSummary');const listTarget=options.history?$('cashHistoryList'):$('cashList');  summaryTarget.innerHTML=`<h3>${esc(label)}</h3><div class="cash-kpis"><div class="cash-card primary-total"><span>ENTRADAS RECEBIDAS</span><strong>${money(entradas)}</strong></div><div class="cash-card out-total"><span>SAÍDAS</span><strong>${money(saidas)}</strong></div><div class="cash-card"><span>SALDO DO PERÍODO</span><strong>${money(entradas-saidas)}</strong></div></div><h4>Recebimentos por forma de pagamento</h4><div class="cash-methods"><div class="cash-method"><span>Dinheiro</span><strong>${money(totals.dinheiro)}</strong></div><div class="cash-method"><span>Pix</span><strong>${money(totals.pix)}</strong></div><div class="cash-method"><span>Cartão de débito</span><strong>${money(totals.debito)}</strong></div><div class="cash-method"><span>Cartão de crédito</span><strong>${money(totals.credito)}</strong></div><div class="cash-method cash-method-debt"><span>Fiado pendente</span><strong>${money(pending)}</strong></div></div><p class="muted cash-summary-note">${rows.length} registro(s) listado(s) no período. O saldo considera apenas valores recebidos menos saídas; fiado permanece separado até o pagamento.</p>`;
  $('cashDebtSummary').innerHTML='';
  listTarget.innerHTML=rows.map(x=>`<div>${x.type==='entrada'?'🟢':x.type==='fiado'?'🟠':'🔴'} <b>${esc(x.description)}</b><br><b>${money(x.value)}</b> ${esc(x.payment||'')}${x.type==='fiado'?' — fiado lançado, ainda não recebido':''}<small>Data: ${esc(cashDateKey(x.created_at||x.createdAt||x.date))}</small></div>`).join('')||'<div class="cash-empty">Nenhuma movimentação encontrada neste período.</div>';
 }catch(e){const target=options.history?$('cashHistorySummary'):$('cashSummary');if(target)target.innerHTML=`<p>Erro ao carregar o caixa: ${esc(e.message)}</p>`}
}
async function addCash(){await api('/api/admin/cash',{method:'POST',body:JSON.stringify({type:$('ct').value,description:$('cd').value,value:$('cv').value,payment:$('cp').value})});$('cd').value='';$('cv').value='';loadCash()}

let reportSalesCache=[];
const reportFolderTitles={billing:'FATURAMENTO',period:'VENDAS POR PERÍODO',quantity:'PRODUTOS MAIS VENDIDOS',revenue:'PRODUTOS POR FATURAMENTO',allproducts:'TODOS OS PRODUTOS',categories:'VENDAS POR CATEGORIA'};
function openReportFolder(key){
 const title=reportFolderTitles[key];if(!title)return;
 const section=$('reportContent'+key.charAt(0).toUpperCase()+key.slice(1));
 if(!section)return;
 const w=window.open('','_blank','width=1100,height=800');
 if(!w)return alert('Permita a abertura de janelas pop-up para visualizar o relatório.');
 const from=$('reportFrom')?.value||'',to=$('reportTo')?.value||'';
 const safeTitle=String(title).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
 const html=section.innerHTML;
 w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${safeTitle} — Espetinho do Reinaldo</title><style>
:root{--navy:#142d4e;--blue:#1f568b;--gold:#d9a441;--ink:#1e293b;--muted:#64748b;--line:#dbe3ec;--paper:#f3f6fa}
*{box-sizing:border-box}body{font:15px "Segoe UI",Arial,sans-serif;color:var(--ink);margin:0;background:var(--paper);padding:28px}
.report-wrap{max-width:1180px;margin:0 auto}.actions{display:flex;gap:10px;margin-bottom:22px}
button{padding:11px 18px;background:var(--navy);color:#fff;border:0;border-radius:8px;cursor:pointer;font-weight:700}
h1{font-size:26px;color:var(--navy);margin:0 0 6px;letter-spacing:.3px}h2{font-size:20px;color:var(--blue);margin:0 0 12px}
.report-period{color:var(--muted);margin:0 0 22px}
main{background:#fff;border:1px solid var(--line);border-radius:14px;padding:24px;box-shadow:0 5px 18px #142d4e0d}
.cash-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:18px 0}
.cash-card{background:#f7f9fc;border:1px solid var(--line);border-radius:12px;padding:18px;min-height:100px}
.cash-card span{display:block;color:var(--muted);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px}
.cash-card strong{font-size:25px;color:var(--navy);font-weight:800}.cash-card.primary-total{background:var(--navy);border-color:var(--navy)}.cash-card.primary-total span{color:#dbeafe}.cash-card.primary-total strong{color:#fff}
.cash-methods{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0 22px}
.cash-method{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#f7f9fc;border:1px solid var(--line);border-radius:9px;padding:13px 15px}.cash-method span{color:var(--muted)}.cash-method strong{color:var(--blue);white-space:nowrap}
h3,h4{color:var(--navy);margin:24px 0 12px}p.muted{color:var(--muted);line-height:1.5}
.exec-charts{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:22px 0}.exec-chart{background:#fff;border:1px solid var(--line);border-radius:13px;padding:20px;min-width:0}.exec-chart h3{margin:0 0 5px;font-size:17px}.chart-subtitle{color:var(--muted);font-size:12px;margin:0 0 18px}.chart-row{display:grid;grid-template-columns:130px 1fr 90px;gap:10px;align-items:center;margin:13px 0;font-size:13px}.chart-row b{text-align:right;color:var(--navy)}.chart-track{height:13px;background:#e8eef5;border-radius:20px;overflow:hidden}.chart-track i{display:block;height:100%;background:linear-gradient(90deg,#1f568b,#4d91c7);border-radius:20px}.weekday-bars{display:flex;align-items:stretch;gap:8px;height:210px;border-bottom:1px solid var(--line);padding:8px 0 0}.weekday-col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:0;gap:5px}.weekday-col>b{font-size:10px;color:var(--navy);white-space:nowrap}.weekday-track{height:115px;width:70%;display:flex;align-items:flex-end;background:#eef3f8;border-radius:7px 7px 0 0;overflow:hidden}.weekday-track i{display:block;width:100%;background:linear-gradient(180deg,#4d91c7,#1f568b);border-radius:6px 6px 0 0}.weekday-col span{font-size:11px;color:var(--ink);text-align:center}.weekday-col small{font-size:10px;color:var(--muted);text-align:center}@media(max-width:850px){.exec-charts{grid-template-columns:1fr}.chart-row{grid-template-columns:105px 1fr 80px}}
table{border-collapse:collapse;width:100%;margin:18px 0;background:#fff;border-radius:8px;overflow:hidden}
th{background:var(--navy);color:#fff;font-size:12px;text-transform:uppercase;letter-spacing:.4px}
th,td{border:1px solid var(--line);padding:11px 12px;text-align:left}tbody tr:nth-child(even){background:#f7f9fc}
@media(max-width:760px){body{padding:14px}.cash-kpis,.cash-methods{grid-template-columns:1fr 1fr}main{padding:14px}.cash-card strong{font-size:20px}}
@media print{body{margin:0;padding:0;background:#fff}.actions{display:none}main{box-shadow:none;border:0;padding:0}.cash-card,.cash-method{break-inside:avoid}button{display:none}}
</style></head><body><div class="report-wrap"><div class="actions"><button onclick="window.print()">IMPRIMIR / SALVAR PDF</button><button onclick="exportExcel()">BAIXAR EXCEL</button></div><h1>ESPETINHO DO REINALDO</h1><h2>${safeTitle}</h2><p class="report-period">Período: ${from} até ${to}</p><main>${html}</main></div><script>document.addEventListener('change',e=>{if(e.target&&e.target.id==='reportsAllProductsCategory'){const v=e.target.value;document.querySelectorAll('#allProductsTable tbody tr').forEach(r=>r.hidden=!!v&&r.dataset.category!==v);}});function exportExcel(){const tables=[...document.querySelectorAll('table')];if(!tables.length){alert('Este relatório não possui tabela para exportar.');return;}let csv='\uFEFF';tables.forEach((t,i)=>{if(i)csv+='\\r\\n';[...t.rows].forEach(r=>{csv+=[...r.cells].map(c=>'"'+c.innerText.replace(/"/g,'""')+'"').join(';')+'\\r\\n';});});const blob=new Blob([csv],{type:'application/vnd.ms-excel;charset=utf-8;'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Relatorio_${key}_${from}_${to}.xls';a.click();URL.revokeObjectURL(a.href);}</script></body></html>`);
 w.document.close();
}
function closeReportFolder(){
 const index=$('reportFolderIndex'),screen=$('reportFolderScreen');
 if(screen)screen.hidden=true;if(index)index.hidden=false;
 Object.keys(reportFolderTitles).forEach(k=>{const section=$('reportContent'+k.charAt(0).toUpperCase()+k.slice(1));if(section)section.hidden=true;});
 const detail=$('reportSaleDetail');if(detail){detail.hidden=true;detail.innerHTML='';}
 if(index)index.scrollIntoView({behavior:'smooth',block:'start'});
}
function setReportPeriod(period){const now=new Date(),end=localDateKey(now);let start=end;if(period==='yesterday'){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);start=localDateKey(d);}else if(period==='last7'){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-6);start=localDateKey(d);}else if(period==='last30'){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-29);start=localDateKey(d);}else if(period==='week'){const day=(now.getDay()+6)%7;const monday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-day);start=localDateKey(monday);}else if(period==='month'){start=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;}if($('reportFrom'))$('reportFrom').value=start;if($('reportTo'))$('reportTo').value=period==='yesterday'?start:end;loadReports();}
async function loadReports(){
 const fromEl=$('reportFrom'),toEl=$('reportTo');if(!fromEl||!toEl)return;
 const today=localDateKey();if(!fromEl.value)fromEl.value=today;if(!toEl.value)toEl.value=today;
 const from=fromEl.value,to=toEl.value;if(!from||!to||from>to)return alert('Confira as datas do relatório.');
 const fmt=v=>money(Number(v)||0),safe=v=>esc(String(v??''));
 $('reportsSummary').innerHTML='<p class="muted">Carregando informações...</p>';$('reportsSales').innerHTML='<p class="muted">Carregando vendas...</p>';
 try{
  const [d,sales]=await Promise.all([
   api('/api/admin/reports/performance?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to)),
   api('/api/admin/reports/sales?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to))
  ]);
  const labels={dinheiro:'Dinheiro',pix:'Pix',debito:'Cartão de débito',credito:'Cartão de crédito',fiado:'Fiado lançado',outros:'Outros'};
  const chartPayments=Object.entries(labels).map(([k,label])=>({label,value:Number(d.payments?.[k])||0})).filter(x=>x.value>0);
  const chartWeekdays=(d.weekdays||[]).map(x=>({label:String(x.day||''),value:Number(x.revenue)||0,count:Number(x.count)||0}));
  const maxPay=Math.max(1,...chartPayments.map(x=>x.value)),maxDay=Math.max(1,...chartWeekdays.map(x=>x.value));
  const payChart=chartPayments.length?`<div class="exec-chart"><h3>Recebimentos por forma de pagamento</h3><p class="chart-subtitle">Valores reais registrados no período selecionado</p>${chartPayments.map(x=>`<div class="chart-row"><span>${safe(x.label)}</span><div class="chart-track"><i style="width:${Math.max(1,x.value/maxPay*100)}%"></i></div><b>${fmt(x.value)}</b></div>`).join('')}</div>`:'<div class="exec-chart"><h3>Recebimentos por forma de pagamento</h3><p class="muted">Sem recebimentos registrados no período.</p></div>';
  const dayChart=chartWeekdays.some(x=>x.value>0)?`<div class="exec-chart"><h3>Faturamento por dia da semana</h3><p class="chart-subtitle">Faturamento e quantidade de vendas por dia</p><div class="weekday-bars">${chartWeekdays.map(x=>`<div class="weekday-col"><b>${fmt(x.value)}</b><div class="weekday-track"><i style="height:${Math.max(x.value?3:0,x.value/maxDay*100)}%"></i></div><span>${safe(x.label)}</span><small>${x.count} venda(s)</small></div>`).join('')}</div></div>`:'<div class="exec-chart"><h3>Faturamento por dia da semana</h3><p class="muted">Sem vendas no período.</p></div>';
  $('reportsSummary').innerHTML=`<div class="cash-kpis"><div class="cash-card primary-total"><span>FATURAMENTO DE VENDAS FECHADAS</span><strong>${fmt(d.salesRevenue)}</strong></div><div class="cash-card"><span>RECEBIDO NO PERÍODO</span><strong>${fmt(d.received)}</strong></div><div class="cash-card"><span>FIADO / PENDENTE DAS VENDAS</span><strong>${fmt(d.outstanding)}</strong></div><div class="cash-card"><span>LUCRO BRUTO ESTIMADO</span><strong>${fmt(d.grossProfit)}</strong></div><div class="cash-card"><span>VENDAS FECHADAS</span><strong>${Number(d.saleCount)||0}</strong></div><div class="cash-card"><span>TICKET MÉDIO</span><strong>${fmt(d.averageTicket)}</strong></div></div><p class="muted">Período: ${safe(from)} a ${safe(to)} · ${Number(d.commandCount)||0} comandas, ${Number(d.orderCount)||0} pedidos pagos e ${Number(d.pickupCount)||0} vendas de fichas.</p><div class="exec-charts">${payChart}${dayChart}</div>`;
  $('reportsPayments').innerHTML=Object.entries(labels).map(([k,label])=>`<div class="cash-method"><span>${label}</span><strong>${fmt(d.payments?.[k])}</strong></div>`).join('')+`<div class="cash-method"><span>Fiado recebido no período</span><strong>${fmt(d.fiadoReceived)}</strong></div>`;
  const rows=(arr)=>arr?.length?'<div class="table"><table><thead><tr><th>Produto</th><th>Quantidade</th><th>Faturamento</th></tr></thead><tbody>'+arr.map(x=>`<tr><td>${safe(x.name)}</td><td>${Number(x.quantity||0).toLocaleString('pt-BR')}</td><td>${fmt(x.revenue)}</td></tr>`).join('')+'</tbody></table></div>':'<p class="muted">Nenhuma venda encontrada no período.</p>';
  $('reportsQuantity').innerHTML=rows(d.topQuantity);$('reportsRevenue').innerHTML=rows(d.topRevenue);
   const fullRows=(arr)=>{if(!arr?.length)return '<p class="muted">Nenhuma venda encontrada no período.</p>';const cats=[...new Set(arr.map(x=>String(x.category||'Outros')))].sort((a,b)=>a.localeCompare(b,'pt-BR'));return '<div class="allproducts-filter"><label for="reportsAllProductsCategory">Filtrar por categoria</label> <select id="reportsAllProductsCategory"><option value="">Todas as categorias</option>'+cats.map(c=>`<option value="${safe(c)}">${safe(c)}</option>`).join('')+'</select></div><div class="table"><table id="allProductsTable"><thead><tr><th>Produto</th><th>Categoria</th><th>Quantidade vendida</th><th>Faturamento</th></tr></thead><tbody>'+arr.map(x=>{const cat=String(x.category||'Outros');return `<tr data-category="${safe(cat)}"><td>${safe(x.name)}</td><td>${safe(cat)}</td><td>${Number(x.quantity||0).toLocaleString('pt-BR')}</td><td>${fmt(x.revenue)}</td></tr>`}).join('')+'</tbody></table></div>';};
   const categoryRows=(arr)=>arr?.length?'<div class="table"><table><thead><tr><th>Categoria</th><th>Produtos vendidos</th><th>Quantidade total</th><th>Faturamento</th></tr></thead><tbody>'+arr.map(x=>`<tr><td>${safe(x.category)}</td><td>${Number(x.products||0).toLocaleString('pt-BR')}</td><td>${Number(x.quantity||0).toLocaleString('pt-BR')}</td><td>${fmt(x.revenue)}</td></tr>`).join('')+'</tbody></table></div>':'<p class="muted">Nenhuma venda encontrada no período.</p>';
   if($('reportsAllProducts'))$('reportsAllProducts').innerHTML=fullRows(d.allProducts);
   if($('reportsCategories'))$('reportsCategories').innerHTML=categoryRows(d.categories);
  $('reportsWeekdays').innerHTML=(d.weekdays||[]).map(x=>`<div><b>${safe(x.day)}</b><br>${fmt(x.revenue)} <small>· ${Number(x.count)||0} venda(s)</small></div>`).join('')||'<p class="muted">Sem vendas no período.</p>';
  $('reportsProfitNote').textContent=`Lucro bruto estimado: faturamento dos produtos menos o custo atualmente cadastrado. ${Number(d.itemsWithoutCost)||0} item(ns) vendido(s) não possuem custo cadastrado e não entram no cálculo do lucro. Não inclui despesas fixas, taxas de cartão ou outros custos operacionais.`;
  reportSalesCache=Array.isArray(sales)?sales:[];
  $('reportsSales').innerHTML=reportSalesCache.length?'<table><thead><tr><th>Data/hora</th><th>Venda</th><th>Cliente</th><th>Tipo</th><th>Total</th><th>Pagamento</th><th></th></tr></thead><tbody>'+reportSalesCache.map((x,i)=>`<tr><td>${safe(x.date_label)}</td><td>${safe(x.reference)}</td><td>${safe(x.customer||'Não identificado')}</td><td>${safe(x.type_label)}</td><td>${fmt(x.total)}</td><td>${safe(x.payment_label)}</td><td><button type="button" class="report-view-btn" onclick="showReportSale(${i})">VER VENDA</button></td></tr>`).join('')+'</tbody></table>':'<p class="muted">Nenhuma venda fechada ou paga encontrada no período.</p>';
  $('reportSaleDetail').hidden=true;$('reportSaleDetail').innerHTML='';
 }catch(e){$('reportsSummary').innerHTML=`<p class="hint">Não foi possível gerar o relatório: ${safe(e.message)}</p>`;$('reportsSales').innerHTML='';}
}
function showReportSale(index){
 const sale=reportSalesCache[index];if(!sale)return;const box=$('reportSaleDetail');const fmt=v=>money(Number(v)||0),safe=v=>esc(String(v??''));
 const items=Array.isArray(sale.items)?sale.items:[];
 box.innerHTML=`<div class="report-sale-head"><h3>Venda ${safe(sale.reference)}</h3><button type="button" onclick="closeReportSale()">FECHAR DETALHES</button></div><p><b>Cliente:</b> ${safe(sale.customer||'Não identificado')} · <b>Data:</b> ${safe(sale.date_label)} · <b>Status:</b> ${safe(sale.status_label)}</p><div class="table"><table><thead><tr><th>Produto</th><th>Qtd.</th><th>V. unitário</th><th>Total</th></tr></thead><tbody>${items.map(it=>`<tr><td>${safe(it.name||it.product_name||'Produto')}${it.sale_label?' — '+safe(it.sale_label):''}</td><td>${Number(it.qty||0).toLocaleString('pt-BR')}</td><td>${fmt(it.unit_price)}</td><td>${fmt(it.total)}</td></tr>`).join('')||'<tr><td colspan="4">Itens não encontrados.</td></tr>'}</tbody></table></div><p><b>Subtotal dos produtos:</b> ${fmt(sale.subtotal)}${Number(sale.delivery_fee||0)>0?' · <b>Taxa de entrega:</b> '+fmt(sale.delivery_fee):''}</p><p><b>Total da venda:</b> ${fmt(sale.total)}</p><p><b>Pagamentos:</b> ${safe((sale.payments||[]).map(x=>`${x.payment_label}: ${fmt(x.amount)}${x.customer?' ('+x.customer+')':''}`).join(' · ')||sale.payment_label||'Não informado')}</p>${sale.notes?`<p><b>Observações:</b> ${safe(sale.notes)}</p>`:''}<div class="report-sale-actions"><button type="button" class="primary" onclick="printReportSale(${index})">IMPRIMIR DETALHAMENTO</button></div>`;
 box.hidden=false;box.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function closeReportSale(){const box=$('reportSaleDetail');if(box){box.hidden=true;box.innerHTML='';}}
function printReportSale(index){const sale=reportSalesCache[index];if(!sale)return;const escPrint=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));const moneyPrint=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});const rows=(sale.items||[]).map(it=>`<tr><td>${escPrint(it.name||it.product_name)} ${escPrint(it.sale_label||'')}</td><td>${Number(it.qty||0)}</td><td>${moneyPrint(it.unit_price)}</td><td>${moneyPrint(it.total)}</td></tr>`).join('');const w=window.open('','_blank','width=800,height=700');if(!w)return alert('Permita a abertura de janelas para imprimir o detalhamento.');w.document.write(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Venda ${escPrint(sale.reference)}</title><style>body{font:14px Arial,sans-serif;max-width:760px;margin:24px auto;color:#111}h2{text-align:center}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{text-align:left;border-bottom:1px solid #ccc;padding:7px} .right{text-align:right}</style><h2>ESPETINHO DO REINALDO</h2><h3>DETALHAMENTO DA VENDA ${escPrint(sale.reference)}</h3><p>Cliente: ${escPrint(sale.customer||'Não identificado')}<br>Data: ${escPrint(sale.date_label)}<br>Tipo: ${escPrint(sale.type_label)}</p><table><thead><tr><th>Produto</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><p>Subtotal: ${moneyPrint(sale.subtotal)}</p>${Number(sale.delivery_fee||0)>0?`<p>Taxa de entrega: ${moneyPrint(sale.delivery_fee)}</p>`:''}<h3>Total: ${moneyPrint(sale.total)}</h3><p>Pagamento: ${escPrint((sale.payments||[]).map(x=>x.payment_label+': '+moneyPrint(x.amount)).join(' · ')||sale.payment_label||'Não informado')}</p><script>window.onload=()=>window.print()<\/script></html>`);w.document.close();}

async function loadCustomerOptions(selected=''){
 try{const rows=await api('/api/admin/customers');const select=$('cc');if(!select)return;const current=selected||select.value;const active=rows.filter(c=>c.active===true||c.active===1);select.innerHTML='<option value="">Consumidor não identificado (sem cadastro)</option>'+active.map(c=>`<option value="${esc(c.name)}">${esc(c.name)}${(c.fiado_authorized===true||c.fiado_authorized===1)?' — fiado autorizado':' — sem autorização de fiado'}</option>`).join('');if(current&&active.some(c=>c.name===current))select.value=current;}catch(e){if($('cc'))$('cc').innerHTML='<option value="">Não foi possível carregar clientes</option>';console.error(e)}
}
let currentCommandId=null;
function commandElapsed(createdAt){
 if(!createdAt)return 'Tempo não disponível';
 const d=new Date(createdAt);if(Number.isNaN(d.getTime()))return 'Tempo não disponível';
 const mins=Math.max(0,Math.floor((Date.now()-d.getTime())/60000));
 if(mins<60)return `Aberta há ${mins} min`;
 const hours=Math.floor(mins/60),rest=mins%60;
 if(hours<24)return `Aberta há ${hours}h${rest?` ${rest}min`:''}`;
 const days=Math.floor(hours/24);return `Aberta há ${days}d ${hours%24}h`;
}
let commandRowsCache=[];
function ensureCommandArchiveUI(){
 const list=$('commandsClosedList');if(!list||$('commandsArchivePanel'))return;
 const heading=list.previousElementSibling;
 const tools=document.createElement('div');tools.id='commandsArchiveTools';tools.style.cssText='display:flex;justify-content:flex-end;margin:10px 0;';
 tools.innerHTML='<button type="button" class="secondary" onclick="openCommandArchive()">HISTÓRICO / ARQUIVO DE COMANDAS</button>';
 list.insertAdjacentElement('afterend',tools);
 const panel=document.createElement('section');panel.id='commandsArchivePanel';panel.style.cssText='display:none;margin:14px 0;padding:14px;border:1px solid rgba(212,175,55,.35);border-radius:12px;background:rgba(0,0,0,.12)';
 panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Histórico de comandas</h3><button type="button" onclick="closeCommandArchive()">VOLTAR ÀS COMANDAS</button></div><p class="muted">Selecione o dia para consultar as contas arquivadas. O histórico não altera pagamentos, caixa ou estoque.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><label>Data: <input id="commandsArchiveDate" type="date"></label><input id="commandsArchiveSearch" type="search" placeholder="Pesquisar cliente ou nº da comanda" style="min-width:220px;flex:1"><button type="button" onclick="filterCommandArchive()">CONSULTAR</button></div><div id="commandsArchiveResults" class="command-grid"><div class="command-empty">Escolha uma data para consultar o histórico.</div></div>';
 tools.insertAdjacentElement('afterend',panel);
 if(heading)heading.dataset.archiveHeading='1';
}
function commandPaymentHtml(c){
 const details=Array.isArray(c.payment_details)?c.payment_details:[];
 const rows=details.length?details:(c.payment?[{payment:c.payment,amount:Number(c.total||0),customer:c.customer||''}]:[]);
 if(!rows.length)return `<div class="command-payment" style="margin:5px 0;color:#d8e4f5;font-size:12px">Pagamento: não informado</div>`;
 const labels={pix:'Pix',dinheiro:'Dinheiro',cash:'Dinheiro',debito:'Cartão de débito',credito:'Cartão de crédito',fiado:'Fiado',pendente:'Pendente'};
 const text=rows.map(p=>{
  const key=String(p.payment||'').toLowerCase().trim();
  const label=labels[key]||String(p.payment||'Não informado');
  const responsible=key==='fiado'&&p.customer?` (${esc(p.customer)})`:'';
  return `${label}${responsible}: ${money(p.amount)}`;
 }).join(' + ');
 return `<div class="command-payment" style="margin:5px 0 8px;color:#d8e4f5;font-size:12px;line-height:1.35"><b>Pagamento:</b> ${text}</div>`;
}
function commandCardHtml(c){
 const pending=String(c.payment||'').toLowerCase()==='pendente';
 if(pending){
  return `<article class="command-card closed"><div class="command-meta"><span class="command-status">AGUARDANDO PAGAMENTO</span><h3>Comanda ${esc(c.number)} · ${esc(c.customer||'Sem cadastro')}</h3></div><div class="command-total">${money(c.total)}</div>${commandPaymentHtml(c)}<button type="button" onclick="payClosedCommand(${c.id})">RECEBER</button><button type="button" onclick="openCommandDocument(${c.id},'a4')">COMANDA A4 / PDF</button></article>`;
 }
 const paymentLabels={pix:'Pix',dinheiro:'Dinheiro',cash:'Dinheiro',debito:'Cartão de débito',credito:'Cartão de crédito',fiado:'Fiado',pendente:'Pendente'};
 const details=Array.isArray(c.payment_details)?c.payment_details:[];
 const paymentText=details.length
  ?details.map(p=>{
    const key=String(p.payment||'').toLowerCase();
    const label=paymentLabels[key]||String(p.payment||'Não informado');
    const responsible=key==='fiado'&&p.customer?` (${esc(p.customer)})`:'';
    return `${label}${responsible}: ${money(p.amount)}`;
   }).join(' + ')
  :(paymentLabels[String(c.payment||'').toLowerCase()]||String(c.payment||'Não informado'));
 return `<article class="final-command-row"><span class="final-command-number">Comanda ${esc(c.number)}</span><span class="final-command-customer">${esc(c.customer||'Sem cadastro')}</span><span class="final-command-payment">${esc(paymentText)}</span><span class="final-command-total">${money(c.total)}</span><div class="final-command-actions"><details class="final-command-menu"><summary>OPÇÕES ▾</summary><div class="final-command-menu-items"><button type="button" onclick="printCommand(${c.id},'paga');this.closest('details').open=false">Imprimir comprovante</button><button type="button" onclick="openCommandDocument(${c.id},'a4');this.closest('details').open=false">Comanda A4 / PDF</button></div></details></div></article>`;
}

function archiveCommandRowHtml(c){
 const paymentLabels={pix:'Pix',dinheiro:'Dinheiro',cash:'Dinheiro',debito:'Cartão de débito',credito:'Cartão de crédito',fiado:'Fiado',pendente:'Pendente'};
 const details=Array.isArray(c.payment_details)?c.payment_details:[];
 const paymentText=details.length
  ?details.map(p=>{
    const key=String(p.payment||'').toLowerCase().trim();
    const label=paymentLabels[key]||String(p.payment||'Não informado');
    const responsible=key==='fiado'&&p.customer?` (${esc(p.customer)})`:'';
    return `${label}${responsible}: ${money(p.amount)}`;
   }).join(' + ')
  :(paymentLabels[String(c.payment||'').toLowerCase()]||String(c.payment||'Não informado'));
 const pending=String(c.payment||'').toLowerCase()==='pendente';
 const actions=pending
  ?`<button type="button" onclick="payClosedCommand(${c.id})">RECEBER</button><button type="button" onclick="openCommandDocument(${c.id},'a4')">COMANDA A4 / PDF</button>`
  :`<button type="button" onclick="printCommand(${c.id},'paga')">IMPRIMIR COMPROVANTE</button><button type="button" onclick="openCommandDocument(${c.id},'a4')">COMANDA A4 / PDF</button>`;
 return `<article class="command-card command-row archive-command-row"><span class="command-row-number">Comanda ${esc(c.number)}</span><span class="command-row-customer">${esc(c.customer||'Sem cadastro')}</span><span class="command-row-payment"><b>Pagamento:</b> ${esc(paymentText)}</span><div class="archive-command-actions">${actions}</div></article>`;
}

function openCommandArchive(){
 ensureCommandArchiveUI();const list=$('commandsClosedList'),heading=document.querySelector('[data-archive-heading="1"]');
 if(list)list.style.display='none';if(heading)heading.style.display='none';$('commandsArchiveTools').style.display='none';$('commandsArchivePanel').style.display='block';
 $('commandsArchiveDate').value='';$('commandsArchiveSearch').value='';$('commandsArchiveResults').innerHTML='<div class="command-empty">Escolha uma data e clique em CONSULTAR.</div>';
}
function closeCommandArchive(){
 const list=$('commandsClosedList'),heading=document.querySelector('[data-archive-heading="1"]');
 if(list)list.style.display='';if(heading)heading.style.display='';if($('commandsArchiveTools'))$('commandsArchiveTools').style.display='flex';if($('commandsArchivePanel'))$('commandsArchivePanel').style.display='none';
}
function filterCommandArchive(){
 const day=$('commandsArchiveDate')?.value||'';if(!day){$('commandsArchiveResults').innerHTML='<div class="command-empty">Selecione uma data para consultar.</div>';return;}
 const term=String($('commandsArchiveSearch')?.value||'').trim().toLocaleLowerCase('pt-BR');
 const rows=commandRowsCache.filter(c=>c.status!=='aberta'&&commandDateKey(c.closed_at||c.created_at)===day&&(!term||String(c.number||'').toLocaleLowerCase('pt-BR').includes(term)||String(c.customer||'').toLocaleLowerCase('pt-BR').includes(term))).sort((a,b)=>Number(b.id)-Number(a.id));
 $('commandsArchiveResults').innerHTML=rows.length?rows.map(archiveCommandRowHtml).join(''):'<div class="command-empty">Nenhuma comanda encontrada para esta data.</div>';
}
async function loadCommands(){
 try{
  await loadCustomerOptions();const [rows,products]=await Promise.all([api('/api/admin/commands'),api('/api/admin/products')]);
  commandRowsCache=Array.isArray(rows)?rows:[];ensureCommandArchiveUI();
  const activeProducts=products.filter(p=>p.active===true||p.active===1);
  const opened=commandRowsCache.filter(c=>c.status==='aberta').sort((a,b)=>Number(a.number)-Number(b.number));
  const today=cashDateKey(new Date().toISOString());
  const closedToday=commandRowsCache.filter(c=>c.status!=='aberta'&&commandDateKey(c.closed_at||c.created_at)===today).sort((a,b)=>Number(b.id)-Number(a.id));
  const card=c=>{const emptyOpen=c.status==='aberta'&&(!Array.isArray(c.items)||c.items.length===0)&&Number(c.total||0)<=0.001;return `<article class="command-card ${c.status==='aberta'?'open':'closed'}"><div class="command-meta"><span class="command-status">${c.status==='aberta'?'EM ATENDIMENTO':(String(c.payment||'').toLowerCase()==='fiado'?'FIADO / A RECEBER':String(c.payment||'').toLowerCase()==='pendente'?'AGUARDANDO PAGAMENTO':'FINALIZADA')}</span><h3>Comanda ${esc(c.number)} · ${esc(c.customer||'Sem cadastro')}</h3></div><div class="command-total">${money(c.total)}</div>${c.status!=='aberta'?commandPaymentHtml(c):''}${c.status==='aberta'?`<span class="command-time">${esc(commandElapsed(c.created_at))}</span><button class="command-open-btn" onclick="openCommandDetails(${c.id})">ABRIR</button>${emptyOpen?`<button type="button" class="danger" style="display:block;margin-top:7px;background:#b42318!important;color:#fff!important;border:0!important;padding:8px 10px!important;border-radius:7px!important;font-weight:800!important" onclick="deleteEmptyCommand(${c.id})">EXCLUIR COMANDA VAZIA</button>`:''}`:`<span class="command-time">${esc(cashDateKey(c.closed_at||c.created_at)||'Data não disponível')}</span>${String(c.payment||'').toLowerCase()==='pendente'?`<button onclick="payClosedCommand(${c.id})">RECEBER</button> <button onclick="openCommandDocument(${c.id},'a4')">COMANDA A4 / PDF</button>`:`<button onclick="printCommand(${c.id},'conferencia')">IMPRIMIR CONFERÊNCIA</button> <button onclick="printCommand(${c.id},'paga')">IMPRIMIR COMPROVANTE</button> <button onclick="openCommandDocument(${c.id},'a4')">COMANDA A4 / PDF</button>`}`}</article>`};
  $('commandsOpenList').innerHTML=`<button type="button" class="command-card command-new" onclick="openNewCommandDialog()"><strong>＋ NOVA COMANDA</strong><span>Escolher cliente</span></button>`+opened.map(card).join('');
  $('commandsClosedList').innerHTML=closedToday.length?closedToday.map(commandCardHtml).join(''):'<div class="command-empty">Nenhuma conta finalizada hoje.</div>';
  if($('commandsArchivePanel')?.style.display==='block'&&$('commandsArchiveDate')?.value)filterCommandArchive();
  if(currentCommandId){const stillOpen=opened.some(c=>Number(c.id)===Number(currentCommandId));if(stillOpen)renderCommandDetails(commandRowsCache.find(c=>Number(c.id)===Number(currentCommandId)),activeProducts);else closeCommandDetails();}
 }catch(e){$('commandsOpenList').innerHTML='<p>Erro ao carregar comandas: '+esc(e.message)+'</p>';$('commandsClosedList').innerHTML='';}
}
async function deleteEmptyCommand(id){if(!confirm('Confirma excluir esta comanda? Esta ação só funciona se ela estiver aberta, sem nenhum produto e com total zero.'))return;try{await api('/api/admin/commands/'+id+'/empty',{method:'DELETE'});await loadCommands();alert('Comanda vazia excluída com sucesso.');}catch(e){alert(e.message)}}
async function openNewCommandDialog(){await loadCustomerOptions();$('newCommandModal').classList.add('show')}
function cancelNewCommand(){$('newCommandModal').classList.remove('show');$('cc').value='';if($('ccName'))$('ccName').value=''}
async function addCommand(){try{const typedName=$('ccName')?$('ccName').value.trim():'';const customer=typedName||$('cc').value||'';const result=await api('/api/admin/commands',{method:'POST',body:JSON.stringify({customer})});cancelNewCommand();await loadCommands();if(result&&result.id)openCommandDetails(result.id);else if(result&&result.number){const rows=await api('/api/admin/commands');const c=rows.find(x=>String(x.number)===String(result.number));if(c)openCommandDetails(c.id);} }catch(e){alert(e.message)}}
async function openCommandDetails(id){
 try{const [rows,products]=await Promise.all([api('/api/admin/commands'),api('/api/admin/products')]);const c=rows.find(x=>Number(x.id)===Number(id));if(!c)throw Error('Comanda não encontrada.');if(c.status!=='aberta')throw Error('Esta comanda já foi finalizada.');currentCommandId=Number(id);renderCommandDetails(c,products.filter(p=>p.active===true||p.active===1));}catch(e){alert(e.message)}
}
async function saveCommandDeliveryFee(id){const input=$('cmdDeliveryFee');const fee=Number(String(input?.value||'0').replace(',','.'));if(!Number.isFinite(fee)||fee<0||fee>10000)return alert('Informe uma taxa de entrega válida.');try{await api('/api/admin/commands/'+id+'/delivery-fee',{method:'PUT',body:JSON.stringify({delivery_fee:fee})});await openCommandDetails(id);await loadCommands();alert('Taxa de entrega salva e incluída no total da comanda.');}catch(e){alert('Não foi possível salvar a taxa: '+e.message)}}
function renderCommandDetails(c,activeProducts){
 if(!c)return;window.commandActiveProducts=activeProducts||[];const items=c.items||[];
 const subtotal=Math.max(0,Number(c.total||0)-Number(c.delivery_fee||0));
 const openedAt=c.created_at?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(c.created_at)):'Não informado';
 const itemHtml=items.length?`<div class="command-items-table" role="table" aria-label="Produtos lançados na comanda">
  <div class="command-items-header" role="row"><span>#</span><span>Produto</span><span>Qtd.</span><span>Valor unit.</span><span>Total</span><span>Ações</span></div>
  ${items.map((i,index)=>`<div class="command-items-row" role="row"><span class="command-item-index">${index+1}</span><span class="command-item-name">${esc(i.name)}${i.notes?`<small>${(()=>{const linked=/\[\[ACAI_PARENT:(\d+)\]\]/.exec(String(i.notes));const note=String(i.notes).replace(/\[\[ACAI_PARENT:\d+\]\]/g,'').trim();return (linked?'COMPLEMENTO DO AÇAÍ #'+linked[1]:'')+(note?(linked?' · ':'')+'OBS. PREPARO: '+esc(note):'')})()}</small>`:''}</span><span class="command-item-qty">${esc(i.qty)}</span><span class="command-item-unit">${money(i.unit_price)}</span><strong class="command-item-total">${money(i.total)}</strong><span class="command-item-actions"><button type="button" class="command-item-delete" title="Excluir este item" aria-label="Excluir ${escAttr(i.name)}" onclick="deleteCommandItem(${c.id},${i.id})">🗑</button></span></div>`).join('')}
 </div>`:'<div class="command-empty command-items-empty">Nenhum produto lançado nesta comanda.</div>';
 $('commandsBoardView').style.display='none';const view=$('commandDetailView');view.style.display='block';
 view.innerHTML=`
 <div class="command-workspace-top">
  <div class="command-workspace-title"><span class="command-workspace-icon">▤</span><div><small>LANÇAMENTO DE COMANDA</small><h2>Comanda Nº <strong>${esc(c.number)}</strong></h2></div></div>
  <div class="command-workspace-info"><div class="command-info-card"><span>CLIENTE</span><b>${esc(c.customer||'Consumidor não identificado')}</b></div><div class="command-info-card"><span>ABERTURA</span><b>${esc(openedAt)}</b></div><div class="command-info-card command-info-status"><span>STATUS</span><b>● EM ABERTO</b></div></div>
 </div>
 <div class="command-workspace-layout">
  <main class="command-workspace-main">
   <section class="command-add-panel"><h3><span>🛒</span> Adicionar produto à comanda</h3>
    <div class="command-add-product-row">
     <div class="command-search-wrap"><input id="cmdProductSearch" class="command-product-search" type="search" placeholder="Pesquise por nome, marca ou código..." oninput="filterCommandProducts()" onkeydown="commandSearchKeydown(event)" autocomplete="off" aria-label="Pesquisar produtos"><div id="cmdProductSuggestions" class="command-product-suggestions" role="listbox" hidden></div></div>
     <label class="command-qty-label" for="cmdQtyCurrent">Qtd.<span class="command-qty-stepper"><button type="button" aria-label="Diminuir quantidade" onclick="changeCommandLaunchQty(-1)">−</button><input id="cmdQtyCurrent" type="number" min="0.01" step="0.01" value="1" aria-label="Quantidade"><button type="button" aria-label="Aumentar quantidade" onclick="changeCommandLaunchQty(1)">＋</button></span></label>
     <button type="button" class="command-launch-product" onclick="addCurrentCommandItem(${c.id})">🛒 ADICIONAR</button>
    </div>
    <div class="command-product-controls"><select id="cmdProductCurrent" aria-label="Produto selecionado" onchange="updateCommandSaleOptions();updateCommandPrepNotesVisibility()">${activeProducts.map(p=>`<option value="${p.id}">${esc(p.name)} — ${money(p.price)}</option>`).join('')}</select><select id="cmdSaleOption" aria-label="Apresentação de venda"></select></div>
    <div id="cmdPrepNotesWrap" hidden class="command-prep-notes"><label for="cmdItemPrepNotes">Observação do preparo (opcional)</label><textarea id="cmdItemPrepNotes" maxlength="240" rows="2" placeholder="Ex.: sem cebola, sem molho..."></textarea></div>
   </section>
   <section class="command-items-panel"><h3><span>🧾</span> Produtos lançados <small>(${items.length})</small></h3>${itemHtml}</section>
  </main>
  <aside class="command-workspace-side">
   <section class="command-summary-panel"><h3>▦ Resumo da comanda</h3>
    <div class="command-summary-line"><span>🛒 Produtos (${items.length} ${items.length===1?'item':'itens'})</span><b>${money(subtotal)}</b></div>
    <div class="command-summary-delivery"><div class="command-summary-line"><label for="cmdDeliveryFee">🛵 Taxa de entrega</label><b>${money(c.delivery_fee||0)}</b></div><div class="command-delivery-edit"><input id="cmdDeliveryFee" type="number" min="0" max="10000" step="0.01" inputmode="decimal" value="${Number(c.delivery_fee||0).toFixed(2)}" aria-label="Taxa de entrega em reais"><button type="button" onclick="saveCommandDeliveryFee(${c.id})">SALVAR TAXA</button></div></div>
    <div class="command-summary-total"><span>TOTAL GERAL</span><strong>${money(c.total)}</strong></div>
    <div class="command-summary-payment-note">A forma de pagamento será informada ao finalizar a comanda.</div>
   </section>
  </aside>
 </div>
 <div class="command-detail-actions command-action-row"><button type="button" class="command-action-back" onclick="saveCommandAndReturn()">↩ GUARDAR E VOLTAR</button><button type="button" class="command-action-pdf" onclick="openCommandDocument(${c.id},'a4')">▤ COMANDA A4 / PDF</button><button type="button" class="command-action-print" onclick="printCommand(${c.id},'conferencia')">▣ CONFERIR CONTA / IMPRIMIR</button><button type="button" class="command-action-finalize" onclick="showCommandPayment()">✓ FINALIZAR E PAGAR</button></div>
 <div id="acaiComplementModal" class="acai-complement-modal" hidden aria-hidden="true"><div class="acai-complement-dialog" role="dialog" aria-modal="true" aria-labelledby="acaiComplementTitle"><div class="acai-complement-head"><div><small>MONTAGEM INDIVIDUAL</small><h3 id="acaiComplementTitle">Escolha os complementos do açaí</h3></div><button type="button" onclick="closeAcaiComplementModal()" aria-label="Fechar">✕</button></div><p>Selecione somente os complementos desejados. Cada um será lançado separadamente, com seu preço cadastrado, vinculado a este copo.</p><div id="acaiComplementList" class="acai-complement-list"></div><div class="acai-complement-actions"><button type="button" onclick="closeAcaiComplementModal()">CANCELAR</button><button type="button" id="acaiConfirmButton" class="primary" onclick="confirmAcaiComplementSelection()">CONFIRMAR E LANÇAR</button></div></div></div>
 <style>.acai-complement-modal{position:fixed;inset:0;z-index:10020;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box}.acai-complement-modal[hidden]{display:none!important}.acai-complement-dialog{width:min(100%,520px);max-height:90vh;overflow:auto;background:#172334;color:#f8fafc;border:1px solid #b68b37;border-radius:16px;padding:17px;box-shadow:0 18px 55px #0009}.acai-complement-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.acai-complement-head small{color:#e7bf62;font-weight:800;letter-spacing:.08em}.acai-complement-head h3{margin:4px 0 8px}.acai-complement-head button{background:transparent;border:0;color:#fff;font-size:22px}.acai-complement-dialog>p{font-size:.9rem;line-height:1.4;color:#d7e0eb}.acai-complement-list{display:grid;gap:7px;margin:14px 0}.acai-complement-option{display:flex;align-items:center;gap:10px;padding:11px;border:1px solid #42536a;border-radius:9px;background:#101b29}.acai-complement-option input{width:19px;height:19px;accent-color:#d5a943}.acai-complement-option span{flex:1}.acai-complement-option strong{color:#f1c75c;white-space:nowrap}.acai-complement-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}.acai-complement-actions button{padding:11px 14px;border-radius:8px;font-weight:800}.acai-complement-actions .primary{background:#c89b39;color:#151515;border:0}</style>
 <div id="commandPaymentBox" class="command-payment-box" data-total="${Number(c.total||0).toFixed(2)}"><b>Formas de pagamento</b><p style="margin:4px 0 10px;color:#e8d9b8">Total original: <strong id="cmdOriginalTotal">${money(c.total)}</strong></p><div class="cmd-discount-controls" style="display:grid;grid-template-columns:minmax(130px,.7fr) minmax(110px,1fr);gap:10px;margin:10px 0;padding:12px;border:1px solid #344a64;border-radius:12px;background:#101d2d"><label style="color:#d7e1ee;font-weight:700">Desconto<select id="cmdDiscountType" style="display:block;width:100%;margin-top:6px;padding:10px;border-radius:8px;background:#0c1725;color:#fff;border:1px solid #536982"><option value="percent">Porcentagem (%)</option><option value="value">Valor (R$)</option></select></label><label style="color:#d7e1ee;font-weight:700">Informar desconto<input id="cmdDiscountInput" type="number" min="0" step="0.01" value="0" inputmode="decimal" style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px;border-radius:8px;background:#0c1725;color:#fff;border:1px solid #536982"></label><div style="grid-column:1/-1;color:#d7e1ee">Desconto aplicado: <strong id="cmdDiscountAmount">R$ 0,00</strong> · Total final: <strong id="cmdFinalTotal" style="color:#ffd04a">${money(c.total)}</strong></div></div><div id="cmdPaymentRows"></div><button type="button" class="command-save" style="width:100%;margin:7px 0" onclick="addCommandPaymentRow()">＋ ADICIONAR OUTRA FORMA</button><div id="cmdPaymentSummary" style="padding:9px;border-radius:8px;background:#211e1a;margin:7px 0;font-weight:700"></div><button class="command-finalize" style="width:100%" onclick="finalizeCommand(${c.id})">CONFIRMAR FINALIZAÇÃO</button></div>`;
 updateCommandSaleOptions();updateCommandPrepNotesVisibility();
 addCommandPaymentRow(Number(c.total||0));
 const discountType=$('cmdDiscountType'),discountInput=$('cmdDiscountInput');if(discountType)discountType.addEventListener('change',updateCommandPaymentTotal);if(discountInput)discountInput.addEventListener('input',updateCommandPaymentTotal);
}
function changeCommandLaunchQty(delta){const input=$('cmdQtyCurrent');if(!input)return;const current=Number(String(input.value||'1').replace(',','.'));const next=Math.max(0.01,Math.round(((Number.isFinite(current)?current:1)+delta)*100)/100);input.value=String(next);}

let commandFiadoCustomers=null;
async function loadCommandFiadoCustomers(){
 if(commandFiadoCustomers)return commandFiadoCustomers;
 const rows=await api('/api/admin/customers');
 commandFiadoCustomers=rows.filter(c=>c.active===true||c.active===1);
 return commandFiadoCustomers;
}
async function updateCommandFiadoCustomer(row){
 const method=row.querySelector('.cmdPayMethod'),input=row.querySelector('.cmdPayCustomer');
 if(!method||!input)return;
 const isFiado=method.value==='fiado';
 input.placeholder=isFiado?'Cliente cadastrado responsável pelo fiado':'Nome do responsável pelo pagamento';
 input.setAttribute('aria-label',isFiado?'Cliente responsável pelo fiado':'Responsável pelo pagamento');
 try{
  const customers=await loadCommandFiadoCustomers();
  let list=document.getElementById('cmdPaymentCustomerOptions');
  if(!list){list=document.createElement('datalist');list.id='cmdPaymentCustomerOptions';document.body.appendChild(list);}
  list.innerHTML=customers.map(c=>`<option value="${escAttr(c.name)}"></option>`).join('');
  input.setAttribute('list',list.id);
 }catch(e){console.error('Não foi possível carregar sugestões de clientes:',e);}
}
function addCommandPaymentRow(defaultAmount=''){
 const box=$('cmdPaymentRows');if(!box)return;
 const row=document.createElement('div');row.className='cmd-payment-row';row.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) minmax(105px,.8fr) auto;gap:7px;align-items:center;margin:7px 0';
 row.innerHTML='<select class="cmdPayMethod" aria-label="Forma de pagamento"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="debito">Cartão de débito</option><option value="credito">Cartão de crédito</option><option value="fiado">Fiado / promissória</option></select><input class="cmdPayAmount" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="Valor (R$)" aria-label="Valor do pagamento"><button type="button" class="danger cmdPayRemove" style="padding:8px 10px" aria-label="Remover forma de pagamento">✕</button><input class="cmdPayCustomer" type="text" maxlength="120" autocomplete="off" placeholder="Responsável pelo pagamento (opcional)" aria-label="Responsável pelo pagamento" style="grid-column:1/-1;width:100%;box-sizing:border-box">';
 const amount=row.querySelector('.cmdPayAmount');if(defaultAmount!==''&&defaultAmount!==null)amount.value=Number(defaultAmount).toFixed(2);
 row.querySelector('.cmdPayRemove').addEventListener('click',()=>{row.remove();updateCommandPaymentTotal()});
 row.querySelector('.cmdPayMethod').addEventListener('change',()=>{updateCommandPaymentTotal();updateCommandFiadoCustomer(row)});amount.addEventListener('input',updateCommandPaymentTotal);
 box.appendChild(row);updateCommandPaymentTotal();updateCommandFiadoCustomer(row);
}
function updateCommandPaymentTotal(){
 const box=$('commandPaymentBox');if(!box)return;
 const originalCents=Math.round(Number(box.dataset.total||0)*100),type=$('cmdDiscountType')?.value||'percent',raw=Number(String($('cmdDiscountInput')?.value||'0').replace(',','.'));let discountCents=type==='percent'?Math.round(originalCents*Math.max(0,Math.min(100,raw))/100):Math.round(Math.max(0,raw)*100);discountCents=Math.min(originalCents,Math.max(0,discountCents));const finalCents=originalCents-discountCents;const paymentInputs=[...box.querySelectorAll('.cmdPayAmount')];if(paymentInputs.length===1){paymentInputs[0].value=(finalCents/100).toFixed(2);}const sum=paymentInputs.reduce((n,input)=>n+Math.round((Number(input.value)||0)*100),0),diff=finalCents-sum;
 const discountLabel=$('cmdDiscountAmount'),finalLabel=$('cmdFinalTotal');if(discountLabel)discountLabel.textContent=money(discountCents/100);if(finalLabel)finalLabel.textContent=money(finalCents/100);
 const summary=$('cmdPaymentSummary');if(summary){summary.textContent=diff===0?'✓ Pagamento completo: '+money(sum/100):diff>0?'Falta receber: '+money(diff/100):'Valor excedente: '+money(Math.abs(diff)/100);summary.style.color=diff===0?'#8ee0a0':'#ffd08a';}
}
function updateCommandPrepNotesVisibility(){const p=(window.commandActiveProducts||[]).find(x=>Number(x.id)===Number($('cmdProductCurrent')?.value));const show=!!(p&&(p.print_command===true||p.print_command===1||p.prepare_kitchen===true||p.prepare_kitchen===1));const w=$('cmdPrepNotesWrap');if(w)w.hidden=!show;if(!show&&$('cmdItemPrepNotes'))$('cmdItemPrepNotes').value='';}
function updateCommandSaleOptions(){const p=window.commandActiveProducts?.find(x=>Number(x.id)===Number($('cmdProductCurrent')?.value));const box=$('cmdSaleOption');if(!box)return;let opts=[];try{opts=Array.isArray(p?.sale_options)?p.sale_options:JSON.parse(p?.sale_options||'[]')}catch(_){}box.innerHTML=opts.length?opts.map(o=>`<option value="${escAttr(o.key)}">${esc(o.label)} — ${money(o.price)}</option>`).join(''):'<option value="">Unidade padrão</option>';box.style.display=opts.length?'':'none';}
function showCommandPayment(){
 const box=$('commandPaymentBox');if(!box)return;
 if(box.classList.contains('show')){closeCommandPayment();return;}
 let modal=$('commandPaymentModal');if(!modal){modal=document.createElement('div');modal.id='commandPaymentModal';modal.className='command-payment-modal';modal.innerHTML='<div class="command-payment-dialog" role="dialog" aria-modal="true" aria-label="Finalizar pagamento da comanda"><div class="command-payment-modal-head"><strong>Finalizar e pagar</strong><button type="button" class="command-payment-close" onclick="closeCommandPayment()" aria-label="Fechar">✕</button></div><div class="command-payment-modal-body"></div></div>';document.body.appendChild(modal);modal.addEventListener('click',e=>{if(e.target===modal)closeCommandPayment();});}
 const body=modal.querySelector('.command-payment-modal-body');body.appendChild(box);box.classList.add('show');modal.classList.add('show');
}
function closeCommandPayment(){const modal=$('commandPaymentModal'),box=$('commandPaymentBox');if(!modal||!box)return;box.classList.remove('show');const detail=$('commandDetailView');if(detail)detail.appendChild(box);modal.classList.remove('show');}
function commandSearchNormalize(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim()}
function filterCommandProducts(){
 const input=$('cmdProductSearch'),select=$('cmdProductCurrent'),box=$('cmdProductSuggestions');if(!input||!select||!box)return;
 const q=commandSearchNormalize(input.value);const products=Array.from(select.options).map(o=>({id:o.value,label:o.text,search:commandSearchNormalize(o.text)}));
 if(!q){box.hidden=true;box.innerHTML='';return}
 const matches=products.filter(p=>p.search.includes(q)).slice(0,8);
 if(!matches.length){box.innerHTML='<div class="command-search-empty">Nenhum produto encontrado. Confira o nome ou tente outra palavra.</div>';box.hidden=false;return}
 box.innerHTML=matches.map((p,i)=>`<button type="button" class="command-product-suggestion ${i===0?'is-first':''}" role="option" onclick="chooseCommandProduct('${String(p.id).replace(/\\/g,'\\\\').replace(/'/g,"\\'")}')"><span>${esc(p.label.split(' — ')[0])}</span><strong>${esc(p.label.includes(' — ')?p.label.split(' — ').slice(1).join(' — '):'')}</strong></button>`).join('');box.hidden=false;
}
function chooseCommandProduct(id){const select=$('cmdProductCurrent'),input=$('cmdProductSearch'),box=$('cmdProductSuggestions');if(!select)return;select.value=String(id);if(input){input.value=select.selectedOptions[0]?.text.split(' — ')[0]||'';}if(box){box.hidden=true;box.innerHTML='';}updateCommandSaleOptions();updateCommandPrepNotesVisibility();const qty=$('cmdQtyCurrent');if(qty){qty.focus();qty.select();}}
function commandSearchKeydown(event){if(event.key==='Escape'){const box=$('cmdProductSuggestions');if(box)box.hidden=true;return;}if(event.key==='Enter'){event.preventDefault();const first=$('cmdProductSuggestions')?.querySelector('.command-product-suggestion');if(first)first.click();else if($('cmdProductCurrent')?.options.length===1){const qty=$('cmdQtyCurrent');if(qty)qty.focus();}}}
function closeCommandDetails(){currentCommandId=null;$('commandDetailView').style.display='none';$('commandDetailView').innerHTML='';$('commandsBoardView').style.display='block';loadCommands();}
async function saveCommandAndReturn(){const id=currentCommandId;if(id){try{await api('/api/admin/commands/'+encodeURIComponent(id)+'/print-kitchen-pending',{method:'POST',body:JSON.stringify({})});}catch(e){alert('Não foi possível enviar os produtos para impressão da cozinha: '+e.message+'\nA comanda continuará aberta.');return;}}closeCommandDetails();}
function normalizeAcaiText(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')}
const ACAI_COMPLEMENT_CODE_GROUPS=[
 {label:'Granola',codes:['ER000046']},
 {label:'Leite em Pó',codes:['ER000047']},
 {label:'Leite condensado',codes:['ER000048']},
 {label:'Mousse de Maracujá',codes:['ER000050']},
 {label:'Banana',codes:['ER000049']},
 {label:'Paçoca',codes:['ER000037']},
 {label:'Bombom',codes:['ER000036']},
 {label:'Chocolate Trento',codes:['ER000021','ER000023','ER000019','ER000020','ER000238','ER000024','ER000022']},
 {label:'Bala de goma',codes:['ER000151']}
];
const ACAI_COMPLEMENT_CODES=ACAI_COMPLEMENT_CODE_GROUPS.flatMap(group=>group.codes);
function productInternalCode(product){return String(product?.internal_code||product?.code||'').trim().toUpperCase()}
function isAcaiBaseProduct(product){const name=normalizeAcaiText(product?.name);return /^acai\s+\d+\s*ml\b/.test(name)||name==='acai premium'}
function getApprovedAcaiComplements(){const byCode=new Map((window.commandActiveProducts||[]).map(p=>[productInternalCode(p),p]));return ACAI_COMPLEMENT_CODE_GROUPS.flatMap(group=>group.codes.map(code=>byCode.get(code)).filter(Boolean))}
function openAcaiComplementModal(commandId,baseProductId){const modal=$('acaiComplementModal'),list=$('acaiComplementList');if(!modal||!list)return alert('Não foi possível abrir a seleção de complementos. Feche e abra novamente a comanda.');const products=window.commandActiveProducts||[],byCode=new Map(products.map(p=>[productInternalCode(p),p]));const missing=ACAI_COMPLEMENT_CODES.filter(code=>!byCode.has(code));if(missing.length){alert('Não encontrei todos os códigos de complementos aprovados no cadastro de produtos ativos. Códigos ausentes: '+missing.join(', ')+'. Nenhum item foi lançado.');return;}list.innerHTML=ACAI_COMPLEMENT_CODE_GROUPS.map(group=>{const options=group.codes.map(code=>byCode.get(code)).filter(Boolean);return `<div class="acai-complement-group"><b>${esc(group.label)}</b>${options.map(p=>`<label class="acai-complement-option"><input type="checkbox" value="${Number(p.id)}"><span>${esc(p.name)}</span><strong>${money(p.price)}</strong></label>`).join('')}</div>`}).join('');window.pendingAcaiLaunch={commandId:Number(commandId),baseProductId:Number(baseProductId)};modal.hidden=false;modal.setAttribute('aria-hidden','false');}
function closeAcaiComplementModal(){const modal=$('acaiComplementModal');if(modal){modal.hidden=true;modal.setAttribute('aria-hidden','true');}window.pendingAcaiLaunch=null;}
async function confirmAcaiComplementSelection(){const pending=window.pendingAcaiLaunch;if(!pending)return;const button=$('acaiConfirmButton'),createdItemIds=[];if(button){button.disabled=true;button.textContent='LANÇANDO...';}try{const selected=[...document.querySelectorAll('#acaiComplementList input:checked')].map(x=>Number(x.value));const base=await api('/api/admin/commands/'+pending.commandId+'/items',{method:'POST',body:JSON.stringify({product_id:pending.baseProductId,qty:1,sale_option_key:$('cmdSaleOption')?.value||''})});const parentId=Number(base.item_id);if(!parentId)throw Error('O servidor não retornou o identificador do açaí lançado.');createdItemIds.push(parentId);for(const productId of selected){const added=await api('/api/admin/commands/'+pending.commandId+'/items',{method:'POST',body:JSON.stringify({product_id:productId,qty:1,acai_parent_item_id:parentId})});if(!Number(added.item_id))throw Error('O servidor não confirmou o lançamento de um complemento.');createdItemIds.push(Number(added.item_id));}closeAcaiComplementModal();if($('cmdQtyCurrent'))$('cmdQtyCurrent').value='1';if($('cmdItemPrepNotes'))$('cmdItemPrepNotes').value='';const [rows,products]=await Promise.all([api('/api/admin/commands'),api('/api/admin/products')]);const c=rows.find(x=>Number(x.id)===Number(pending.commandId));renderCommandDetails(c,products.filter(p=>p.active===true||p.active===1));}catch(e){let rollbackOk=true;for(const itemId of createdItemIds.reverse()){try{await api('/api/admin/commands/'+pending.commandId+'/items/'+itemId,{method:'DELETE'});}catch(_){rollbackOk=false;}}closeAcaiComplementModal();alert('Não foi possível concluir a montagem do açaí: '+e.message+(rollbackOk?'\nOs itens desta tentativa foram estornados.':'\nAtenção: não foi possível estornar todos os itens automaticamente; confira a comanda.'));try{const [rows,products]=await Promise.all([api('/api/admin/commands'),api('/api/admin/products')]);const c=rows.find(x=>Number(x.id)===Number(pending.commandId));if(c)renderCommandDetails(c,products.filter(p=>p.active===true||p.active===1));}catch(_){}}finally{if(button){button.disabled=false;button.textContent='CONFIRMAR E LANÇAR';}}}
async function addCurrentCommandItem(id){const product_id=Number($('cmdProductCurrent').value),qty=Number($('cmdQtyCurrent').value);if(!product_id)return alert('Cadastre/ative um produto antes de lançar.');if(!Number.isFinite(qty)||qty<=0)return alert('Informe uma quantidade válida.');const product=(window.commandActiveProducts||[]).find(p=>Number(p.id)===product_id);if(isAcaiBaseProduct(product)){if(qty!==1){$('cmdQtyCurrent').value='1';return alert('O açaí é montado individualmente. Lance uma unidade por vez para escolher os complementos de cada copo.');}return openAcaiComplementModal(id,product_id);}const kitchen=!!(product&&(product.print_command===true||product.print_command===1||product.prepare_kitchen===true||product.prepare_kitchen===1));const notes=kitchen?String($('cmdItemPrepNotes')?.value||'').trim().slice(0,240):'';try{await api('/api/admin/commands/'+id+'/items',{method:'POST',body:JSON.stringify({product_id,qty,sale_option_key:$('cmdSaleOption')?.value||'',notes})});if($('cmdItemPrepNotes'))$('cmdItemPrepNotes').value='';const [rows,products]=await Promise.all([api('/api/admin/commands'),api('/api/admin/products')]);const c=rows.find(x=>Number(x.id)===Number(id));renderCommandDetails(c,products.filter(p=>p.active===true||p.active===1));}catch(e){alert(e.message)}}
async function deleteCommandItem(commandId,itemId){if(!confirm('Confirma excluir este produto da comanda aberta? Se for o último produto, a comanda também será removida automaticamente.'))return;try{const result=await api('/api/admin/commands/'+commandId+'/items/'+itemId,{method:'DELETE'});if(result.commandDeleted){currentCommandId=null;$('commandDetailView').style.display='none';$('commandDetailView').innerHTML='';$('commandsBoardView').style.display='block';await loadCommands();alert('Último produto excluído. A comanda vazia foi removida automaticamente.');return;}const [rows,products]=await Promise.all([api('/api/admin/commands'),api('/api/admin/products')]);const c=rows.find(x=>Number(x.id)===Number(commandId));if(!c){currentCommandId=null;$('commandDetailView').style.display='none';$('commandDetailView').innerHTML='';$('commandsBoardView').style.display='block';await loadCommands();return;}renderCommandDetails(c,products.filter(p=>p.active===true||p.active===1));}catch(e){alert(e.message)}}
async function finalizeCommand(id){
 const box=$('commandPaymentBox');
 const payments=[...box.querySelectorAll('.cmd-payment-row')].map(row=>({payment:row.querySelector('.cmdPayMethod').value,amount:Number(row.querySelector('.cmdPayAmount').value),customer:String(row.querySelector('.cmdPayCustomer')?.value||'').trim()}));
 if(payments.some(p=>!p.customer))return alert('Informe o responsável por cada forma de pagamento. Para fiado, selecione um cliente cadastrado e autorizado.');
 if(!payments.length||payments.some(p=>!Number.isFinite(p.amount)||p.amount<=0))return alert('Informe um valor maior que zero em cada forma de pagamento.');
 const originalCents=Math.round(Number(box.dataset.total||0)*100),discountType=$('cmdDiscountType')?.value||'percent',discountInput=Number(String($('cmdDiscountInput')?.value||'0').replace(',','.'));if(!Number.isFinite(discountInput)||discountInput<0)return alert('Informe um desconto válido e não negativo.');if(discountType==='percent'&&discountInput>100)return alert('O desconto percentual não pode ultrapassar 100%.');const discountCents=discountType==='percent'?Math.round(originalCents*discountInput/100):Math.round(discountInput*100);if(discountCents>=originalCents)return alert('O desconto precisa ser menor que o total da comanda.');const expected=originalCents-discountCents,sum=payments.reduce((n,p)=>n+Math.round(p.amount*100),0);
 if(sum!==expected)return alert('A soma dos pagamentos precisa ser exatamente igual ao total final da comanda após o desconto.');
 const summary=payments.map(p=>p.payment+': '+money(p.amount)).join(' + ');
 if(!confirm('Confirma finalizar a comanda com: '+summary+'?'))return;
 try{await api('/api/admin/commands/'+id+'/close',{method:'PUT',body:JSON.stringify({payments,discount:{type:discountType,value:discountInput}})});closeCommandPayment();currentCommandId=null;$('commandDetailView').style.display='none';$('commandDetailView').innerHTML='';$('commandsBoardView').style.display='block';await loadCommands();if($('cash').style.display!=='none')await loadCash();printCommand(id,'paga');const hasFiado=payments.some(p=>p.payment==='fiado');alert(hasFiado?'Venda finalizada. Os recebimentos foram lançados no caixa e a parcela fiada foi registrada para o cliente.':'Venda finalizada e recebimentos registrados no caixa.');}catch(e){alert(e.message)}
}
async function payClosedCommand(id){const payment=prompt('Forma de pagamento: pix, dinheiro, debito ou credito','pix');if(!payment)return;const normalized=payment.toLowerCase().trim();if(!['pix','dinheiro','debito','credito'].includes(normalized))return alert('Informe pix, dinheiro, debito ou credito.');const customer=prompt('Nome do responsável por este pagamento:','');if(customer===null||!customer.trim())return alert('Informe o responsável pelo pagamento.');try{await api('/api/admin/commands/'+id+'/pay',{method:'PUT',body:JSON.stringify({payment:normalized,customer:customer.trim()})});await loadCommands();if($('cash').style.display!=='none')await loadCash();printCommand(id,'paga');}catch(e){alert(e.message)}}
async function closeCommand(id){return finalizeCommand(id)}
async function payCommand(id){return payClosedCommand(id)}
async function openCommandDocument(id,mode='a4'){
 let win=null;
 try{
  win=window.open('about:blank','_blank');
  if(!win){alert('O navegador bloqueou a nova janela. Permita pop-ups para este site e tente novamente.');return;}
  const rows=await api('/api/admin/commands');
  const c=rows.find(x=>Number(x.id)===Number(id));
  if(!c)throw Error('Comanda não encontrada.');
  const data={number:c.number,command:c.number,customer:c.customer||'',payment:c.payment||'Pendente',status:c.status||'',created_at:c.closed_at||c.created_at||new Date().toISOString(),items:(c.items||[]).map(i=>({name:i.name,internal_code:i.internal_code||'',qty:Number(i.qty||1),unit_price:Number(i.unit_price||0),total:Number(i.total||0)})),payment_details:Array.isArray(c.payment_details)?c.payment_details.map(p=>({customer:p.customer||'',payment:p.payment||'',amount:Number(p.amount||0)})):[],subtotal:Math.max(0,Number(c.original_total||c.total||0)-Number(c.delivery_fee||0)),delivery_fee:Number(c.delivery_fee||0),original_total:Number(c.original_total||c.total||0),discount_type:c.discount_type||'',discount_value:Number(c.discount_value||0),discount_amount:Number(c.discount_amount||0),total:Number(c.total||0),notes:c.notes||''};
  const key='esp-reinaldo-command-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  localStorage.setItem(key,JSON.stringify(data));
  win.location.href='/comanda-fiado.html?key='+encodeURIComponent(key)+'&mode='+encodeURIComponent(mode);
 }catch(e){if(win)win.close();alert('Não foi possível abrir a comanda A4/PDF: '+e.message)}
}
async function printCommand(id,stage){try{await api('/api/admin/print/command/'+id,{method:'POST',body:JSON.stringify({stage:stage==='paga'?'paga':'conferencia'})});alert(stage==='paga'?'Comprovante enviado para a impressora.':'Conferência enviada para a impressora.');}catch(e){alert('Não foi possível enviar para a impressora: '+e.message)}}
async function confirmOrderPayment(id){if(!confirm('Confirma que o pagamento do pedido #'+id+' foi realmente recebido? Será lançado no caixa e o comprovante será impresso uma única vez.'))return;try{await api('/api/admin/orders/'+id+'/confirm-payment',{method:'POST',body:JSON.stringify({})});await loadOrders();if($('cash').style.display!=='none')await loadCash();alert('Pagamento confirmado e comprovante enviado para a impressora.');}catch(e){alert(e.message)}}
async function printOrderReceipt(id){try{await api('/api/admin/print/order-receipt/'+id,{method:'POST',body:JSON.stringify({})});alert('Comprovante enviado para a impressora.');}catch(e){alert('Não foi possível enviar para a impressora: '+e.message)}}

let customerEditingId=null;
async function loadCustomers(){
 try{
  const rows=await api('/api/admin/customers');
  $('customersList').innerHTML=(rows.length?'<div class="table"><table><tr><th>Cliente</th><th>Limite</th><th>Utilizado</th><th>Disponível</th><th>Situação</th><th>Ações</th></tr>'+rows.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${money(c.credit_limit)}</td><td>${money(c.credit_used||0)}</td><td><b>${money(c.credit_available===undefined?c.credit_limit:c.credit_available)}</b></td><td>${(c.active===true||c.active===1)?'Ativo':'Inativo'}</td><td><button onclick="editCustomer(${c.id})">Editar</button> <button onclick="loadCustomerReceipts(${Number(c.id)})">Comprovantes</button></td></tr>`).join('')+'</table></div>':'<p>Nenhum cliente cadastrado ainda.</p>');
 }catch(e){$('customersList').innerHTML='<p>Erro ao carregar clientes: '+esc(e.message)+'</p>'}
}
function newCustomer(){
 clearCustomerForm();
 $('customerModalTitle').textContent='Cadastrar Cliente';
 $('customerFormModal').style.display='flex';
}
function closeCustomerForm(){
 $('customerFormModal').style.display='none';
}
async function loadCustomerReceipts(id){
 const panel=$('customerReceiptsPanel');
 const modal=$('customerReceiptsModal');
 if(!panel||!modal)return;
 panel.innerHTML='<p>Carregando comprovantes...</p>';
 modal.style.display='flex';
 try{
  const rows=await api('/api/admin/customers/'+Number(id)+'/receipts');
  const name=rows[0]?.customer_name||'Cliente';
  panel.innerHTML='<h3 class="customer-receipts-title">Comprovantes — '+esc(name)+'</h3>'+(rows.length?'<div class="table"><table><tr><th>Data</th><th>Comanda</th><th>Valor original</th><th>Pago</th><th>Saldo</th><th>Status</th><th>Ação</th></tr>'+rows.map(r=>{const st=r.status==='paga'?'PAGA':r.status==='parcial'?'PARCIAL':'EM ABERTO';return `<tr><td>${esc(r.created_at||'-')}</td><td>${esc(r.payload?.command??r.command_id)}</td><td>${money(r.fiado_amount)}</td><td>${money(r.paid||0)}</td><td>${money(r.remaining||0)}</td><td><span class="receipt-status receipt-${r.status||'aberta'}">${st}</span></td><td><button onclick="openCustomerReceiptA4(${Number(id)},${Number(r.id)})">Abrir comanda A4 / PDF</button></td></tr>`}).join('')+'</table></div>':'<p>Nenhum comprovante arquivado para este cliente.</p>');
 if(!document.getElementById('customer-receipt-status-styles')){const style=document.createElement('style');style.id='customer-receipt-status-styles';style.textContent='#customerReceiptsPanel .customer-receipts-title{color:#fff!important;background:#263449;padding:12px;border-radius:8px;font-weight:800}#customerReceiptsPanel .receipt-status{display:inline-block;padding:5px 9px;border-radius:999px;font-weight:800;white-space:nowrap}.receipt-paga{background:#d9f5df;color:#12612a}.receipt-parcial{background:#fff0bf;color:#805300}.receipt-aberta{background:#ffdada;color:#8b1d1d}';document.head.appendChild(style);}
 }catch(e){panel.innerHTML='<p>Erro ao carregar comprovantes: '+esc(e.message)+'</p>'}
}
function closeCustomerReceipts(){
 $('customerReceiptsModal').style.display='none';
 $('customerReceiptsPanel').innerHTML='';
}
async function openCustomerReceiptA4(customerId,receiptId){
 let win=null;
 try{
  win=window.open('about:blank','_blank');
  if(!win){alert('O navegador bloqueou a nova janela. Permita pop-ups para este site e tente novamente.');return;}
  const rows=await api('/api/admin/customers/'+Number(customerId)+'/receipts');
  const receipt=rows.find(r=>Number(r.id)===Number(receiptId));
  if(!receipt)throw Error('A conta arquivada não foi encontrada.');
  const data={...receipt.payload,number:receipt.payload?.number??receipt.payload?.command,command:receipt.payload?.command??receipt.command_id};
  const key='esp-reinaldo-customer-receipt-'+Number(customerId)+'-'+Number(receiptId)+'-'+Date.now();
  localStorage.setItem(key,JSON.stringify(data));
  win.location.href='/comanda-fiado.html?key='+encodeURIComponent(key)+'&mode=a4';
 }catch(e){if(win)win.close();alert('Não foi possível abrir a conta A4/PDF: '+e.message)}
}
function clearCustomerForm(){
 customerEditingId=null;
 ['customerId','customerName','customerPhone','customerAddress','customerNotes'].forEach(id=>$(id).value='');
 $('customerLimit').value='0';$('customerFiado').checked=false;$('customerActive').checked=true;
 $('customerSaveBtn').textContent='CADASTRAR CLIENTE';
}
async function editCustomer(id){
 try{
  const rows=await api('/api/admin/customers');
  const c=rows.find(x=>Number(x.id)===Number(id));
  if(!c)return;
  customerEditingId=Number(c.id);
  $('customerId').value=c.id;$('customerName').value=c.name||'';$('customerPhone').value=c.phone||'';
  $('customerAddress').value=c.address||'';$('customerLimit').value=Number(c.credit_limit||0);
  $('customerFiado').checked=c.fiado_authorized===true||c.fiado_authorized===1;
  $('customerActive').checked=c.active===true||c.active===1;$('customerNotes').value=c.notes||'';
  $('customerSaveBtn').textContent='SALVAR ALTERAÇÕES';
  $('customerModalTitle').textContent='Editar Cliente';
  $('customerFormModal').style.display='flex';
 }catch(e){alert(e.message)}
}
async function saveCustomer(){
 const body={name:$('customerName').value.trim(),phone:$('customerPhone').value.trim(),address:$('customerAddress').value.trim(),credit_limit:$('customerLimit').value||0,fiado_authorized:$('customerFiado').checked,active:$('customerActive').checked,notes:$('customerNotes').value.trim()};
 if(!body.name)return alert('Informe o nome completo do cliente.');
 try{
  if(customerEditingId)await api('/api/admin/customers/'+customerEditingId,{method:'PUT',body:JSON.stringify(body)});
  else await api('/api/admin/customers',{method:'POST',body:JSON.stringify(body)});
  closeCustomerForm();clearCustomerForm();await loadCustomers();await loadCustomerOptions();
  alert('Cadastro de cliente salvo com sucesso.');
 }catch(e){alert(e.message)}
}

let fiadoRowsCache=[];
let fiadoCustomerOpen='';
function fiadoKey(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')}
function installFiadoGroupedStyles(){
 if(!$('fiadoCustomerModalHost')){const host=document.createElement('div');host.id='fiadoCustomerModalHost';$('fiadoList').insertAdjacentElement('afterend',host);}
 if($('fiadoGroupedStyles'))return;
 const style=document.createElement('style');style.id='fiadoGroupedStyles';style.textContent=`#fiadoList .fiado-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#b91520;color:#fff;border-radius:12px;padding:14px 18px;margin:12px 0;font-weight:800}#fiadoList .fiado-summary strong{font-size:1.2rem}#fiadoList .fiado-table-wrap{overflow:auto;border-radius:10px;border:1px solid rgba(255,255,255,.12)}#fiadoList table{width:100%;min-width:650px;border-collapse:collapse}#fiadoList th{background:#202b3b;color:#f0c52d;text-transform:uppercase;font-size:.82rem;padding:12px;text-align:left}#fiadoList td{padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.1)}#fiadoList tbody tr:nth-child(even){background:rgba(255,255,255,.035)}#fiadoList .fiado-customer-name{font-weight:800}#fiadoList .fiado-total-cell{font-weight:900;white-space:nowrap}#fiadoList .fiado-register-btn{width:100%;white-space:nowrap}#fiadoCustomerModalHost .fiado-customer-screen{position:fixed;inset:0;z-index:10000;background:#101827;color:#f8fafc;overflow:auto;padding:16px;box-sizing:border-box}#fiadoCustomerModalHost .fiado-screen-inner{max-width:1100px;margin:0 auto}#fiadoCustomerModalHost .fiado-screen-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}#fiadoCustomerModalHost .fiado-screen-head h2{margin:4px 0}#fiadoCustomerModalHost .fiado-screen-total{font-size:1.3rem;font-weight:900;margin:10px 0}#fiadoCustomerModalHost .fiado-screen-table{overflow:auto;margin:12px 0}#fiadoCustomerModalHost table{min-width:700px;width:100%;border-collapse:collapse}#fiadoCustomerModalHost th,#fiadoCustomerModalHost td{padding:8px;border-bottom:1px solid rgba(255,255,255,.15);text-align:left}#fiadoCustomerModalHost input[type=number]{width:110px;padding:7px}#fiadoCustomerModalHost .fiado-screen-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0}#fiadoCustomerModalHost select{padding:10px;min-width:150px}@media(max-width:600px){#fiadoCustomerModalHost .fiado-customer-screen{padding:10px}#fiadoList .fiado-summary{align-items:flex-start;flex-direction:column}}`;
 document.head.appendChild(style);
}
function renderFiadoCustomers(rows){
 const groups=new Map();
 for(const row of rows){const key=fiadoKey(row.customer);if(!key)continue;if(!groups.has(key))groups.set(key,{name:row.customer,rows:[],total:0});const g=groups.get(key);g.rows.push(row);g.total+=Number(row.remaining||0);}
 const list=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 const grandTotal=list.reduce((sum,g)=>sum+g.total,0);
 const totalCommands=list.reduce((sum,g)=>sum+g.rows.length,0);
 const host=$('fiadoList');
 host.innerHTML=list.length?`<div class="fiado-summary"><span>CLIENTES COM FIADO PENDENTE</span><span>${list.length} cliente(s)</span><strong>Total a receber: ${money(grandTotal)}</strong></div><div class="fiado-table-wrap"><table><thead><tr><th>Cliente</th><th>Comandas pendentes</th><th>Valor pendente</th><th>Ação</th></tr></thead><tbody>${list.map(g=>`<tr><td class="fiado-customer-name">${esc(g.name)}</td><td>${g.rows.length} ${g.rows.length===1?'comanda':'comandas'}</td><td class="fiado-total-cell">${money(g.total)}</td><td><button class="primary fiado-register-btn" onclick="openFiadoCustomer('${encodeURIComponent(fiadoKey(g.name)).replace(/'/g,'%27')}')">REGISTRAR RECEBIMENTO</button></td></tr>`).join('')}</tbody></table></div>`:'<p>Nenhum cliente com fiado pendente.</p>';
}
function openFiadoCustomer(encodedKey){
 const key=decodeURIComponent(encodedKey);fiadoCustomerOpen=key;
 const group=fiadoRowsCache.filter(r=>fiadoKey(r.customer)===key);if(!group.length)return;
 const name=group[0].customer,total=group.reduce((n,r)=>n+Number(r.remaining||0),0),host=$('fiadoCustomerModalHost');
 host.innerHTML=`<div class="fiado-customer-screen"><div class="fiado-screen-inner"><div class="fiado-screen-head"><h2>Recebimento — ${esc(name)}</h2><button onclick="closeFiadoCustomer()">VOLTAR</button></div><div class="fiado-screen-total">Saldo total: ${money(total)}</div><p>Selecione uma ou mais comandas e informe o valor que será recebido em cada uma. O saldo de cada comanda será atualizado separadamente.</p><div class="fiado-screen-table"><table><thead><tr><th>Selecionar</th><th>Comanda</th><th>Fiado original</th><th>Já recebido</th><th>Saldo</th><th>Receber agora</th></tr></thead><tbody>${group.map(c=>`<tr><td><input type="checkbox" class="fiadoCheck" data-id="${Number(c.id)}" data-customer="${esc(c.customer)}"></td><td>${esc(c.number)}</td><td>${money(c.fiado_total)}</td><td>${money(c.paid)}</td><td><b>${money(c.remaining)}</b></td><td><input type="number" min="0.01" max="${Number(c.remaining).toFixed(2)}" step="0.01" id="fiadoAmount${Number(c.id)}" value="${Number(c.remaining).toFixed(2)}"></td></tr>`).join('')}</tbody></table></div><div class="fiado-screen-actions"><label>Forma de recebimento <select id="fiadoPaymentCustomer"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="debito">Débito</option><option value="credito">Crédito</option></select></label><button class="primary" onclick="receiveFiado()">CONFIRMAR RECEBIMENTO</button><button onclick="closeFiadoCustomer()">CANCELAR</button></div></div></div>`;
}
function closeFiadoCustomer(){fiadoCustomerOpen='';$('fiadoCustomerModalHost').innerHTML='';}
async function loadFiado(){
 try{
  const rows=await api('/api/admin/fiado');
  fiadoRowsCache=rows||[];installFiadoGroupedStyles();renderFiadoCustomers(fiadoRowsCache);
  if(fiadoCustomerOpen)openFiadoCustomer(encodeURIComponent(fiadoCustomerOpen));
 }catch(e){$('fiadoList').innerHTML='<p>Erro ao carregar fiado: '+esc(e.message)+'</p>'}
}
async function receiveFiado(){
 const marked=[...document.querySelectorAll('#fiadoCustomerModalHost .fiadoCheck:checked')];
 if(!marked.length)return alert('Marque pelo menos uma comanda pendente.');
 const allocations=marked.map(box=>({command_id:Number(box.dataset.id),customer:box.dataset.customer,amount:Number($('fiadoAmount'+box.dataset.id).value)}));
 if(allocations.some(a=>!Number.isFinite(a.amount)||a.amount<=0))return alert('Informe um valor maior que zero para cada comanda marcada.');
 if(!confirm('Confirma registrar o recebimento parcial ou total destas comandas?'))return;
 try{
  const result=await api('/api/admin/fiado/payments',{method:'POST',body:JSON.stringify({payment:$('fiadoPaymentCustomer').value,allocations})});
  alert('Recebimento registrado: '+money(result.total)+'. O valor foi lançado no caixa e o comprovante enviado para impressão.');
  closeFiadoCustomer();
  await Promise.all([loadFiado(),loadCustomers(),loadCustomerOptions(),loadCommands()]);
  if($('cash').style.display!=='none')await loadCash();
 }catch(e){alert(e.message)}
}

async function loadSandwichCapacity(){
 try{
  const s=await api('/api/admin/sandwich-capacity');
  $('sandwichLimitSetting').value=Number(s.sandwich_limit||10);
  $('sandwichCapacitySummary').textContent=s.sandwich_paused
   ? `PAUSADOS AUTOMATICAMENTE — ${s.sandwich_active_orders} de ${s.sandwich_limit} pedidos em andamento.`
   : `RECEBENDO PEDIDOS — ${s.sandwich_active_orders} de ${s.sandwich_limit} pedidos de sanduíches em andamento.`;
 }catch(e){$('sandwichCapacitySummary').textContent='Não foi possível consultar o limite: '+e.message;}
}
async function saveSandwichCapacity(){
 const value=Number($('sandwichLimitSetting').value);
 if(!Number.isInteger(value)||value<1||value>200)return alert('Informe um limite inteiro entre 1 e 200.');
 try{
  const s=await api('/api/admin/sandwich-capacity',{method:'PUT',body:JSON.stringify({sandwich_limit:value})});
  $('sandwichCapacitySummary').textContent=s.sandwich_paused
   ? `LIMITE SALVO. Sanduíches pausados: ${s.sandwich_active_orders} de ${s.sandwich_limit} pedidos em andamento.`
   : `LIMITE SALVO. ${s.sandwich_active_orders} de ${s.sandwich_limit} pedidos em andamento.`;
  alert('Limite de pedidos de sanduíches salvo com sucesso.');
 }catch(e){alert(e.message);}
}
async function loadSettings(){const s=await api('/api/admin/settings');$('deliverySetting').value=Number(s.delivery_fee||0).toFixed(2);}
async function saveSettings(){const d=await api('/api/admin/settings',{method:'PUT',body:JSON.stringify({delivery_fee:$('deliverySetting').value})});$('settingsMsg').textContent='Taxa de entrega salva: '+money(d.delivery_fee);}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function escAttr(s){return esc(s).replace(/`/g,'&#96;')}


// ===== Fornecedores e entrada de estoque por XML =====
let suppliersCache=[];
let purchaseDraft=null;
let activeSupplierHistoryId=null;
const supplierFieldIds=['supplierName','supplierFantasy','supplierCnpj','supplierIe','supplierIest','supplierCrt','supplierPhone','supplierEmail','supplierStreet','supplierNumber','supplierComplement','supplierDistrict','supplierCity','supplierCityCode','supplierState','supplierZip','supplierCountry','supplierCountryCode'];
const supplierApiFields=['name','fantasy_name','cnpj','state_registration','state_registration_subst','tax_regime','phone','email','street','number','complement','district','city','city_code','state','zip_code','country','country_code'];
function supplierFormValues(){
 const out={};
 supplierApiFields.forEach((key,i)=>out[key]=String($(supplierFieldIds[i])?.value||'').trim());
 out.cnpj=out.cnpj.replace(/\D/g,'');
 return out;
}
function setSupplierFormValues(x={}){
 supplierApiFields.forEach((key,i)=>{const el=$(supplierFieldIds[i]);if(el)el.value=x[key]||'';});
}
async function loadSuppliers(){
 const box=$('suppliersList');if(box)box.innerHTML='<p>Carregando fornecedores...</p>';
 try{suppliersCache=await api('/api/admin/suppliers');renderSuppliers(suppliersCache);}
 catch(e){if(box)box.innerHTML='<p>Erro ao carregar fornecedores: '+esc(e.message)+'</p>';}
}
function renderSuppliers(rows){
 const box=$('suppliersList');if(!box)return;
 box.innerHTML='<div class="table"><table class="supplier-table"><thead><tr><th>Fornecedor</th><th>CNPJ</th><th>Ações</th></tr></thead><tbody>'+
 (rows||[]).map(x=>`<tr><td><b>${esc(x.name||'')}</b>${x.fantasy_name?`<br><span class="small muted">${esc(x.fantasy_name)}</span>`:''}</td><td>${esc(x.cnpj||'')}</td><td><div class="supplier-actions"><button type="button" onclick="editSupplier(${Number(x.id)})">Editar</button><button type="button" onclick="openSupplierHistory(${Number(x.id)})">Histórico</button></div></td></tr>`).join('')+
 '</tbody></table></div>';
 if(!rows||!rows.length)box.innerHTML='<p>Nenhum fornecedor cadastrado.</p>';
}
function filterSuppliers(){
 const raw=String($('supplierSearch')?.value||'').trim().toLowerCase();
 const digits=raw.replace(/\D/g,'');
 renderSuppliers(suppliersCache.filter(x=>String(x.name||'').toLowerCase().includes(raw)||String(x.fantasy_name||'').toLowerCase().includes(raw)||String(x.cnpj||'').replace(/\D/g,'').includes(digits)));
}
function showSupplierScreen(screen){
 $('supplierListScreen').style.display=screen==='list'?'block':'none';
 $('supplierFormScreen').style.display=screen==='form'?'block':'none';
 $('supplierHistoryScreen').style.display=screen==='history'?'block':'none';
}
function openSupplierForm(){
 clearSupplierForm();$('supplierFormTitle').textContent='Cadastro de Fornecedor';
 showSupplierScreen('form');window.scrollTo({top:0,behavior:'smooth'});
}
function closeSupplierForm(){showSupplierScreen('list');}
function editSupplier(id){
 const x=suppliersCache.find(v=>Number(v.id)===Number(id));if(!x)return;
 $('supplierEditId').value=x.id;setSupplierFormValues(x);
 $('supplierFormTitle').textContent='Editar Fornecedor';
 $('supplierMsg').textContent='Altere os dados necessários e salve.';
 showSupplierScreen('form');window.scrollTo({top:0,behavior:'smooth'});
}
function clearSupplierForm(){
 if($('supplierEditId'))$('supplierEditId').value='';
 setSupplierFormValues({});
 if($('supplierXmlFile'))$('supplierXmlFile').value='';
 if($('supplierMsg'))$('supplierMsg').textContent='';
}
async function saveSupplierFromPanel(){
 const id=$('supplierEditId').value,body=supplierFormValues();
 if(!body.name||body.cnpj.length!==14){$('supplierMsg').textContent='Informe a razão social e um CNPJ válido com 14 dígitos.';return;}
 try{
  const d=await api(id?'/api/admin/suppliers/'+id:'/api/admin/suppliers',{method:id?'PUT':'POST',body:JSON.stringify(body)});
  $('supplierMsg').textContent=d.message||'Fornecedor salvo.';
  await loadSuppliers();showSupplierScreen('list');
 }catch(e){$('supplierMsg').textContent=e.message;}
}
function parseSupplierXml(input){
 const file=input.files&&input.files[0];if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const doc=new DOMParser().parseFromString(reader.result,'text/xml');
   if(doc.querySelector('parsererror'))throw Error('O arquivo não é um XML válido.');
   const emit=doc.getElementsByTagName('emit')[0];if(!emit)throw Error('Não encontrei os dados do emitente neste XML.');
   const addr=Array.from(emit.getElementsByTagName('*')).find(x=>x.localName==='enderEmit');
   const get=(node,tag)=>{const el=Array.from(node?.getElementsByTagName?.('*')||[]).find(x=>x.localName===tag);return el?String(el.textContent||'').trim():'';};
   const data={name:get(emit,'xNome'),fantasy_name:get(emit,'xFant'),cnpj:get(emit,'CNPJ')||get(emit,'CPF'),state_registration:get(emit,'IE'),phone:get(addr,'fone')||get(emit,'fone'),email:get(emit,'email'),street:get(addr,'xLgr'),number:get(addr,'nro'),complement:get(addr,'xCpl'),district:get(addr,'xBairro'),city:get(addr,'xMun'),city_code:get(addr,'cMun'),state:get(addr,'UF'),zip_code:get(addr,'CEP'),country:get(addr,'xPais')};
   setSupplierFormValues(data);
   $('supplierMsg').textContent='Dados do emitente importados do XML. Confira e salve o cadastro.';
  }catch(e){$('supplierMsg').textContent=e.message;alert(e.message);}
 };
 reader.readAsText(file);
}
async function openSupplierHistory(id){
 activeSupplierHistoryId=Number(id);
 const supplier=suppliersCache.find(x=>Number(x.id)===Number(id));if(!supplier)return;
 $('supplierHistoryTitle').textContent='Histórico — '+(supplier.name||'Fornecedor');
 const box=$('supplierHistoryContent');box.innerHTML='<p>Carregando notas fiscais...</p>';
 showSupplierScreen('history');
 try{
  const rows=await api('/api/admin/suppliers/'+id+'/invoices');
  box.innerHTML=rows.length?rows.map(inv=>`<div class="supplier-history-row"><span><b>NF-e ${esc(inv.invoice_number||'—')}</b><br><small>${esc(inv.series||'Série não informada')}</small></span><span>${esc(inv.issue_date||'Data não informada')}</span><b>${money(inv.total)}</b><button type="button" onclick="openSupplierInvoice(${Number(inv.id)})">VER NOTA</button></div>`).join(''):'<p>Nenhuma nota fiscal encontrada para este fornecedor.</p>';
 }catch(e){box.innerHTML='<p>Não foi possível carregar o histórico: '+esc(e.message)+'</p>';}
}
async function openSupplierInvoice(id){
 const box=$('supplierHistoryContent');box.innerHTML='<p>Carregando detalhes da nota...</p>';
 try{const data=await api('/api/admin/purchases/'+encodeURIComponent(id));box.innerHTML=`<div class="supplier-form-head"><button type="button" onclick="openSupplierHistory(${Number(activeSupplierHistoryId)})">← VOLTAR AO HISTÓRICO</button><button type="button" onclick="window.print()">IMPRIMIR / SALVAR PDF</button></div>${renderDanfeHtml(data.invoice||{},data.lines||[])}`;}
 catch(e){box.innerHTML=`<button type="button" onclick="openSupplierHistory(${Number(activeSupplierHistoryId)})">← VOLTAR AO HISTÓRICO</button><p>Não foi possível abrir a nota: ${esc(e.message)}</p>`;}
}
function closeSupplierHistory(){activeSupplierHistoryId=null;showSupplierScreen('list');}
function xmlText(node,tag){
  const el=Array.from(node?.getElementsByTagName?.('*')||[]).find(x=>x.localName===tag);
  return el?String(el.textContent||'').trim():'';
}
function xmlNum(node,tag){
  const raw=xmlText(node,tag);const n=Number(raw);return Number.isFinite(n)?n:0;
}
function xmlTextFromGroup(node,groupTag,tag){
  const group=Array.from(node?.getElementsByTagName?.('*')||[]).find(x=>x.localName===groupTag);
  return xmlText(group||node,tag);
}
function xmlNumFromGroup(node,groupTag,tag){
  const raw=xmlTextFromGroup(node,groupTag,tag);const n=Number(raw);return Number.isFinite(n)?n:0;
}
function xmlLineAcquisitionCost(line){
  // Regra atual do sistema: soma produto, despesas e tributos destacados tratados como custo de aquisição.
  return Math.max(0,
    Number(line.product_value||0)-Number(line.discount||0)+
    Number(line.freight||0)+Number(line.insurance||0)+Number(line.other_expenses||0)+
    Number(line.icms_st||0)+Number(line.fcp_st||0)+Number(line.ipi||0)+Number(line.import_duty||0)
  );
}
function allocateXmlInvoiceRemainder(lines, field, invoiceTotal){
  const already=lines.reduce((sum,line)=>sum+Number(line[field]||0),0);
  const remainder=Math.max(0,Number(invoiceTotal||0)-already);
  if(remainder<=0.000001||!lines.length)return;
  const base=lines.reduce((sum,line)=>sum+Math.max(0,Number(line.product_value||0)),0);
  lines.forEach(line=>{
    const share=base>0?Math.max(0,Number(line.product_value||0))/base:1/lines.length;
    line[field]=Number(line[field]||0)+remainder*share;
  });
}
function parsePurchaseXml(input){
  const file=input.files&&input.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=async()=>{
    try{
      const doc=new DOMParser().parseFromString(reader.result,'text/xml');
      if(doc.querySelector('parsererror'))throw Error('O arquivo não é um XML válido.');
      const inf=doc.getElementsByTagName('infNFe')[0];if(!inf)throw Error('Não encontrei os dados de uma NF-e neste XML.');
      const ide=doc.getElementsByTagName('ide')[0],emit=doc.getElementsByTagName('emit')[0],total=doc.getElementsByTagName('ICMSTot')[0];
      const key=(inf.getAttribute('Id')||'').replace(/^NFe/,'');
      if(!/^\d{44}$/.test(key))throw Error('Não encontrei a chave de acesso de 44 dígitos. Use o XML autorizado da NF-e.');
      const products=await api('/api/admin/products?type=all');
      const dets=Array.from(doc.getElementsByTagName('det'));
      const invoiceTotals={};
      ['vProd','vDesc','vFrete','vSeg','vOutro','vBC','vICMS','vBCST','vST','vFCPST','vIPI','vPIS','vCOFINS','vII','vNF','vTotTrib'].forEach(k=>invoiceTotals[k]=xmlNum(total,k));
      const emitAddr=Array.from(emit.getElementsByTagName('*')).find(x=>x.localName==='enderEmit');const supplier_data={name:xmlText(emit,'xNome'),fantasy_name:xmlText(emit,'xFant'),cnpj:xmlText(emit,'CNPJ')||xmlText(emit,'CPF'),state_registration:xmlText(emit,'IE'),state_registration_subst:xmlText(emit,'IEST'),tax_regime:xmlText(emit,'CRT'),phone:xmlText(emitAddr,'fone')||xmlText(emit,'fone'),email:xmlText(emit,'email'),street:xmlText(emitAddr,'xLgr'),number:xmlText(emitAddr,'nro'),complement:xmlText(emitAddr,'xCpl'),district:xmlText(emitAddr,'xBairro'),city:xmlText(emitAddr,'xMun'),city_code:xmlText(emitAddr,'cMun'),state:xmlText(emitAddr,'UF'),zip_code:xmlText(emitAddr,'CEP'),country:xmlText(emitAddr,'xPais'),country_code:xmlText(emitAddr,'cPais')};purchaseDraft={access_key:key,xml_content:String(reader.result||''),invoice_number:xmlText(ide,'nNF'),series:xmlText(ide,'serie'),supplier_name:xmlText(emit,'xNome'),supplier_cnpj:xmlText(emit,'CNPJ')||xmlText(emit,'CPF'),supplier_data,issue_date:xmlText(ide,'dhEmi')||xmlText(ide,'dEmi'),total:invoiceTotals.vNF,invoice_totals:invoiceTotals,lines:[]};
      purchaseDraft.lines=dets.map((det,i)=>{
        const prod=det.getElementsByTagName('prod')[0],tax=det.getElementsByTagName('imposto')[0];
        const qty=xmlNum(prod,'qCom'),tradeUnit=xmlText(prod,'uCom')||'un';
        const taxQty=xmlNum(prod,'qTrib'),taxUnit=xmlText(prod,'uTrib')||tradeUnit;
        // qTrib é a quantidade total na unidade tributável. Dividir por qCom dá as unidades por embalagem.
        const unitsPerPack=qty>0&&taxQty>0?taxQty/qty:detectUnitsPerPack(xmlText(prod,'xProd')+' '+tradeUnit);
        const productValue=xmlNum(prod,'vProd')||(qty*xmlNum(prod,'vUnCom'));
        const line={
          index:i,product_name:xmlText(prod,'xProd'),code:xmlText(prod,'cProd'),
          barcode:(xmlText(prod,'cEAN')||xmlText(prod,'cEANTrib')||'').replace(/\D/g,''),
          purchase_qty:qty,purchase_unit:tradeUnit,purchase_unit_price:xmlNum(prod,'vUnCom'),
          taxable_qty:taxQty,taxable_unit:taxUnit,units_per_pack:unitsPerPack>0?unitsPerPack:1,
          product_value:productValue,discount:xmlNum(prod,'vDesc'),
          freight:xmlNum(prod,'vFrete'),insurance:xmlNum(prod,'vSeg'),other_expenses:xmlNum(prod,'vOutro'),
          icms_cst:xmlTextFromGroup(tax,'ICMS','CST'),icms_base:xmlNumFromGroup(tax,'ICMS','vBC'),icms_rate:xmlNum(tax,'pICMS'),icms:xmlNum(tax,'vICMS'),
          icms_st_base:xmlNumFromGroup(tax,'ICMS','vBCST'),icms_st_rate:xmlNum(tax,'pICMSST'),icms_st:xmlNum(tax,'vICMSST'),
          fcp_st_base:xmlNumFromGroup(tax,'ICMS','vBCFCPST'),fcp_st_rate:xmlNum(tax,'pFCPST'),fcp_st:xmlNum(tax,'vFCPST'),
          ipi_cst:xmlTextFromGroup(tax,'IPI','CST'),ipi_base:xmlNumFromGroup(tax,'IPI','vBC'),ipi_rate:xmlNum(tax,'pIPI'),ipi:xmlNum(tax,'vIPI'),
          import_duty:xmlNum(tax,'vII'),
          pis_cst:xmlTextFromGroup(tax,'PIS','CST'),pis_base:xmlNumFromGroup(tax,'PIS','vBC'),pis_rate:xmlNum(tax,'pPIS'),pis:xmlNum(tax,'vPIS'),
          cofins_cst:xmlTextFromGroup(tax,'COFINS','CST'),cofins_base:xmlNumFromGroup(tax,'COFINS','vBC'),cofins_rate:xmlNum(tax,'pCOFINS'),cofins:xmlNum(tax,'vCOFINS'),
          total_taxes_info:xmlNum(tax,'vTotTrib'),
          ibs_base:xmlNumFromGroup(tax,'IBSCBS','vBC'),ibs_uf_rate:xmlNum(tax,'pIBSUF'),ibs_uf:xmlNum(tax,'vIBSUF'),
          ibs_mun_rate:xmlNum(tax,'pIBSMun'),ibs_mun:xmlNum(tax,'vIBSMun'),ibs:xmlNum(tax,'vIBS'),
          cbs_rate:xmlNum(tax,'pCBS'),cbs:xmlNum(tax,'vCBS'),
          product_id:'',products
        };
        line.stock_qty=taxQty>0?taxQty:qty*line.units_per_pack;
        line.stock_unit=taxUnit;
        line.line_total=xmlLineAcquisitionCost(line);
        line.unit_cost=line.line_total/Math.max(0.000001,line.stock_qty||qty||1);
        return line;
      });
      // Rateia apenas valores presentes no total da NF-e e ainda não discriminados nos itens.
      for(const [field,totalTag] of [['freight','vFrete'],['insurance','vSeg'],['other_expenses','vOutro'],['icms_st','vST'],['fcp_st','vFCPST'],['ipi','vIPI'],['import_duty','vII']]){
        allocateXmlInvoiceRemainder(purchaseDraft.lines,field,invoiceTotals[totalTag]);
      }
      for(const line of purchaseDraft.lines){
        line.line_total=xmlLineAcquisitionCost(line);
        line.stock_qty=line.taxable_qty>0?line.taxable_qty:Number(line.purchase_qty||0)*Number(line.units_per_pack||1);
        line.stock_unit=line.taxable_unit||line.purchase_unit||'un';
        line.unit_cost=line.line_total/Math.max(0.000001,line.stock_qty||1);
      }
      for(const line of purchaseDraft.lines){const match=await api('/api/admin/products/xml-match',{method:'POST',body:JSON.stringify({supplier_cnpj:purchaseDraft.supplier_cnpj,supplier_code:line.code,barcode:line.barcode,name:line.product_name})});if(match.found){line.product_id=String(match.product.id);line.match_reason=match.reason;}}
      const t=invoiceTotals,acquisitionSum=purchaseDraft.lines.reduce((sum,line)=>sum+Number(line.line_total||0),0),reconciliation=acquisitionSum-Number(t.vNF||0);
      $('purchaseInvoiceInfo').innerHTML=`<b>NF-e ${esc(purchaseDraft.invoice_number)}</b> · ${esc(purchaseDraft.supplier_name)} · <b>Total da nota: ${money(purchaseDraft.total)}</b><br><small>Produtos: ${money(t.vProd)} · Descontos: ${money(t.vDesc)} · ICMS-ST: ${money(t.vST)} · FCP-ST: ${money(t.vFCPST)} · IPI: ${money(t.vIPI)} · Outras despesas: ${money(t.vOutro)}<br>Custo de aquisição calculado: ${money(acquisitionSum)} · Diferença para a NF-e: ${money(reconciliation)}<br>Quantidades obtidas de qCom/qTrib. Abra VER IMPOSTOS em cada produto para conferir os valores fiscais discriminados no XML.</small>`;
      renderPurchaseLines();$('receivePurchaseBtn').disabled=!purchaseDraft.lines.length;
    }catch(e){purchaseDraft=null;$('receivePurchaseBtn').disabled=true;$('purchaseInvoiceInfo').textContent='Erro ao ler XML: '+e.message;alert(e.message);}
  };
  reader.readAsText(file);
}
function xmlTaxMoney(value){return Number(value)>0?money(value):'—';}
function xmlTaxRate(value){return Number(value)>0?Number(value).toLocaleString('pt-BR',{maximumFractionDigits:4})+'%':'—';}
function xmlTaxDetailHtml(line){
  const item=(label,value)=>`<div class="xml-tax-item"><span>${label}</span><b>${xmlTaxMoney(value)}</b></div>`;
  const tax=(label,base,rate,value,cst='')=>`<div class="xml-tax-item xml-tax-row"><span><b>${label}</b>${cst?` <small>CST ${esc(cst)}</small>`:''}<small>Base: ${xmlTaxMoney(base)} · Alíquota: ${xmlTaxRate(rate)}</small></span><b>${xmlTaxMoney(value)}</b></div>`;
  return `<div class="xml-tax-detail-grid">
    <section class="xml-tax-panel"><h4>COMPOSIÇÃO DO CUSTO DE AQUISIÇÃO</h4>
      ${item('Valor dos produtos',line.product_value)}
      <div class="xml-tax-item"><span>Desconto</span><b>${Number(line.discount)>0?'-'+money(line.discount):'—'}</b></div>
      ${item('Frete',line.freight)}
      ${item('Seguro',line.insurance)}
      ${item('Outras despesas',line.other_expenses)}
      ${tax('ICMS-ST',line.icms_st_base,line.icms_st_rate,line.icms_st,line.icms_cst)}
      ${tax('FCP-ST',line.fcp_st_base,line.fcp_st_rate,line.fcp_st)}
      ${tax('IPI',line.ipi_base,line.ipi_rate,line.ipi,line.ipi_cst)}
      ${item('Imposto de importação (II)',line.import_duty)}
      <div class="xml-tax-total"><span>Custo total de aquisição</span><b>${money(line.line_total)}</b></div>
    </section>
    <section class="xml-tax-panel"><h4>IMPOSTOS INFORMADOS NA NOTA</h4>
      ${tax('ICMS próprio',line.icms_base,line.icms_rate,line.icms,line.icms_cst)}
      ${tax('PIS',line.pis_base,line.pis_rate,line.pis,line.pis_cst)}
      ${tax('COFINS',line.cofins_base,line.cofins_rate,line.cofins,line.cofins_cst)}
      ${item('Total de tributos informado (vTotTrib)',line.total_taxes_info)}
      ${item('Base de cálculo IBS',line.ibs_base)}\n      ${item('IBS total',line.ibs)}
      ${tax('IBS estadual',line.ibs_base,line.ibs_uf_rate,line.ibs_uf)}
      ${tax('IBS municipal',line.ibs_base,line.ibs_mun_rate,line.ibs_mun)}
      ${tax('CBS',line.ibs_base,line.cbs_rate,line.cbs)}
      <p class="xml-tax-note">ICMS próprio, PIS, COFINS, vTotTrib, IBS e CBS são exibidos para conferência fiscal. Não são somados novamente ao custo de aquisição nesta tela, evitando duplicidade.</p>
    </section>
  </div>`;
}
function installXmlCompactStyles(){
  if($('xmlCompactStyles'))return;
  const s=document.createElement('style');s.id='xmlCompactStyles';
  s.textContent=`#purchaseInvoiceInfo{padding:8px 10px!important;margin:8px 0!important;font-size:.88rem}
  .xml-compact-wrap{overflow-x:auto;border:1px solid rgba(255,255,255,.12);border-radius:10px}
  .xml-compact-table{width:100%;border-collapse:collapse;min-width:940px;font-size:.82rem}
  .xml-compact-table th,.xml-compact-table td{padding:7px 8px!important;vertical-align:middle;border-bottom:1px solid rgba(255,255,255,.1);white-space:nowrap}
  .xml-compact-table th{font-size:.72rem;letter-spacing:.03em}
  .xml-product-desc{white-space:normal!important;min-width:210px;max-width:270px}
  .xml-product-desc small{display:block;opacity:.72;font-size:.72rem;margin-top:3px}
  .xml-units-input{width:66px!important;min-width:66px!important;padding:6px!important}
  .xml-product-select{width:175px!important;min-width:175px!important;padding:6px!important}
  .xml-register-btn{padding:6px 8px!important;margin-left:4px;font-size:.72rem!important;white-space:nowrap}
  .xml-tax-toggle{padding:6px 9px!important;font-size:.72rem!important;white-space:nowrap}
  .xml-tax-detail-row td{white-space:normal!important;padding:10px!important;background:rgba(0,0,0,.16)}
  .xml-tax-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(280px,1fr));gap:10px;white-space:normal}
  .xml-tax-panel{border:1px solid rgba(255,255,255,.16);border-radius:9px;padding:10px;min-width:0}
  .xml-tax-panel h4{margin:0 0 8px;font-size:.78rem;color:#e5c878}
  .xml-tax-item{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:.78rem}
  .xml-tax-item>span{min-width:0}
  .xml-tax-item small{display:block;opacity:.72;font-size:.7rem;margin-top:2px}
  .xml-tax-total{display:flex;justify-content:space-between;gap:10px;margin-top:8px;padding-top:8px;border-top:2px solid rgba(229,200,120,.5);font-weight:800}
  .xml-tax-note{font-size:.72rem;line-height:1.4;opacity:.8;margin:9px 0 0}
  @media(max-width:760px){.xml-tax-detail-grid{grid-template-columns:1fr}}
  #purchases>p.muted{display:none}#productFormArea>.hint{display:none}`;
  document.head.appendChild(s);
}
function renderPurchaseLines(){
  installXmlCompactStyles();
  const box=$('purchaseLines');if(!box||!purchaseDraft)return;
  const products=purchaseDraft.lines[0]?.products||[];
  box.innerHTML='<div class="xml-compact-wrap"><table class="xml-compact-table"><thead><tr><th>Produto da nota</th><th>Qtd. embalagens</th><th>Unid./emb.</th><th>Total un.</th><th>Valor total</th><th>Custo/un.</th><th>Impostos</th><th>Produto cadastrado</th></tr></thead><tbody>'+purchaseDraft.lines.map((l,i)=>{
    const packs=Math.max(0,Number(l.purchase_qty)||0),units=Math.max(0.0001,Number(l.units_per_pack)||1),total=Number(l.stock_qty)||packs*units,cost=(Number(l.line_total)||0)/Math.max(0.0001,total);
    return `<tr><td class="xml-product-desc"><b>${esc(l.product_name)}</b><small>Cód. ${esc(l.code||'-')} · ${esc(l.purchase_unit||'un')} · ${money(l.purchase_unit_price)} por embalagem</small></td><td>${packs}</td><td><input class="xml-units-input" id="xmlUnitsPerPack_${i}" type="number" min="1" step="1" value="${units}" onchange="setXmlUnitsPerPack(${i},this.value)"></td><td><b id="xmlTotalUnits_${i}">${total}</b></td><td>${money(l.line_total)}</td><td><b id="xmlUnitCost_${i}">${cost.toLocaleString('pt-BR',{minimumFractionDigits:4,maximumFractionDigits:4})}</b></td><td><button type="button" class="xml-tax-toggle" id="xmlTaxToggle_${i}" onclick="toggleXmlTaxes(${i})">VER IMPOSTOS</button></td><td><select class="xml-product-select" id="purchaseProduct_${i}" onchange="setPurchaseLine(${i},'product_id',this.value)"><option value="">Selecione...</option>${products.map(p=>`<option value="${p.id}">${esc(p.internal_code||'')} · ${esc(p.name)}</option>`).join('')}</select><button type="button" class="xml-register-btn" onclick="startXmlProductRegistration(${i})">+ Cadastrar</button></td></tr><tr class="xml-tax-detail-row" id="xmlTaxDetail_${i}" hidden><td colspan="8">${xmlTaxDetailHtml(l)}</td></tr>`;
  }).join('')+'</tbody></table></div>';
  purchaseDraft.lines.forEach((l,i)=>{const sel=$('purchaseProduct_'+i);if(sel)sel.value=String(l.product_id||'');updateXmlCostPreview(i);});
}
function toggleXmlTaxes(i){
  const row=$('xmlTaxDetail_'+i);if(!row)return;
  row.hidden=!row.hidden;
  const button=$('xmlTaxToggle_'+i);if(button)button.textContent=row.hidden?'VER IMPOSTOS':'OCULTAR IMPOSTOS';
}
function setPurchaseLine(i,k,v){if(purchaseDraft&&purchaseDraft.lines[i])purchaseDraft.lines[i][k]=k==='stock_qty'?Number(v):v;}
function setXmlUnitsPerPack(i,v){
  if(!purchaseDraft||!purchaseDraft.lines[i])return;
  const totalUnits=Math.max(0.0001,Number(v)||1);
  purchaseDraft.lines[i].units_per_pack=totalUnits;
  updateXmlCostPreview(i);updateXmlMarkup(i);
}
function updateXmlCostPreview(i){
  if(!purchaseDraft||!purchaseDraft.lines[i])return;
  const l=purchaseDraft.lines[i],totalUnits=Math.max(0.0001,Number(l.purchase_qty)||0)*Math.max(0.0001,Number(l.units_per_pack)||1);
  l.stock_qty=totalUnits;l.stock_unit=l.taxable_unit||l.purchase_unit||'un';l.unit_cost=(Number(l.line_total)||0)/totalUnits;
  const el=$('xmlUnitCost_'+i);
  if(el)el.textContent=Number(l.unit_cost).toLocaleString('pt-BR',{minimumFractionDigits:4,maximumFractionDigits:4});const totalEl=$('xmlTotalUnits_'+i);if(totalEl)totalEl.textContent=totalUnits;
  const cost=$('newXmlCost_'+i);if(cost&&!cost.dataset.touched)cost.value=l.unit_cost.toFixed(4);
  updateXmlMarkup(i);
}
function updateXmlMarkup(i){
  const cost=Number($('newXmlCost_'+i)?.value||purchaseDraft?.lines[i]?.unit_cost||0);
  const sale=Number($('newXmlPrice_'+i)?.value||0);
  const el=$('newXmlMarkup_'+i);if(!el)return;
  if(cost>0&&sale>0){
    const markup=(sale/cost-1)*100,margin=((sale-cost)/sale)*100;
    el.textContent='Markup: '+markup.toFixed(1)+'% · Margem bruta: '+margin.toFixed(1)+'%';
  }else el.textContent='Markup: — · Margem: —';
}
async function receivePurchaseXml(){
  if(!purchaseDraft)return alert('Carregue primeiro o XML da NF-e.');
  if(purchaseDraft.lines.some(l=>!Number(l.product_id)||!(Number(l.stock_qty)>0)||!String(l.stock_unit||'').trim()))return alert('Vincule todos os itens a um produto cadastrado e confira as quantidades.');
  if(!confirm('Confirma a entrada desta NF-e? O estoque dos produtos vinculados será atualizado.'))return;
  const payload={...purchaseDraft,lines:purchaseDraft.lines.map(({products,index,...l})=>{const product=(products||[]).find(p=>Number(p.id)===Number(l.product_id));const baseUnit=String(product?.unit||l.stock_unit||'un');const received=Math.max(0,Number(l.purchase_qty)||0)*Math.max(0.0001,Number(l.units_per_pack)||1);return {...l,package_qty:Number(l.purchase_qty)||0,package_unit:l.purchase_unit,total_units:received,units_per_pack:Math.max(0.0001,Number(l.units_per_pack)||1),stock_qty:received,stock_unit:baseUnit,unit_cost:(Number(l.line_total)||0)/Math.max(0.0001,received),acquisition_total:Number(l.line_total)||0,product_value:Number(l.product_value)||0,discount:Number(l.discount)||0,freight:Number(l.freight)||0,insurance:Number(l.insurance)||0,other_expenses:Number(l.other_expenses)||0,icms:Number(l.icms)||0,icms_st:Number(l.icms_st)||0,fcp_st:Number(l.fcp_st)||0,ipi:Number(l.ipi)||0,import_duty:Number(l.import_duty)||0,pis:Number(l.pis)||0,cofins:Number(l.cofins)||0,total_taxes_info:Number(l.total_taxes_info)||0}})};
  try{const d=await api('/api/admin/purchases/receive',{method:'POST',body:JSON.stringify(payload)});alert(d.message||'Entrada registrada.');purchaseDraft=null;$('purchaseLines').innerHTML='';$('purchaseInvoiceInfo').textContent='Nota recebida com sucesso.';$('receivePurchaseBtn').disabled=true;await loadPurchaseHistory();await loadProducts();}
  catch(e){alert(e.message);}
}
async function recoverPayablesFromXml(input){
 const file=input?.files?.[0];if(!file)return;
 const status=$('recoverPayablesStatus');if(status)status.textContent='Lendo XML e conferindo a nota...';
 try{
  const raw=await file.text();const doc=new DOMParser().parseFromString(raw,'text/xml');
  if(doc.querySelector('parsererror'))throw Error('O arquivo selecionado não é um XML válido.');
  const inf=doc.getElementsByTagName('infNFe')[0];if(!inf)throw Error('Não encontrei uma NF-e neste arquivo.');
  const accessKey=String(inf.getAttribute('Id')||'').replace(/^NFe/,'');
  if(!/^\d{44}$/.test(accessKey))throw Error('Não encontrei a chave de acesso de 44 dígitos no XML.');
  const cobr=Array.from(doc.getElementsByTagName('*')).find(x=>x.localName==='cobr');
  const installments=cobr?Array.from(cobr.getElementsByTagName('*')).filter(x=>x.localName==='dup').map((dup,i)=>{
   const get=t=>{const n=Array.from(dup.getElementsByTagName('*')).find(x=>x.localName===t);return String(n?.textContent||'').trim()};
   return {installment_number:get('nDup')||String(i+1).padStart(3,'0'),due_date:get('dVenc'),amount:Number(get('vDup').replace(',','.'))||0};
  }).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.due_date)&&Number.isFinite(x.amount)&&x.amount>0):[];
  if(!installments.length)throw Error('Este XML não contém duplicatas com vencimento e valor válidos.');
  const inv=doc.getElementsByTagName('ide')[0];
  const result=await api('/api/admin/payables/recover',{method:'POST',body:JSON.stringify({access_key:accessKey,installments})});
  if(status)status.textContent=result.message||'Recuperação concluída.';
  alert(result.message||'Boletos recuperados.');
  await loadPayables();
 }catch(e){if(status)status.textContent='Não foi possível recuperar: '+e.message;alert('Não foi possível recuperar os boletos: '+e.message);}
 finally{if(input)input.value='';}
}

let payablesLoaded=false;
function payablesDate(v){if(!v)return '—';const d=new Date(String(v).slice(0,10)+'T12:00:00');return Number.isNaN(d.getTime())?String(v):d.toLocaleDateString('pt-BR');}
async function loadPayables(){
  const box=$('payablesList');if(!box)return;
  try{const rows=await api('/api/admin/payables');payablesLoaded=true;
    const todayKey=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const today=new Date(todayKey+'T12:00:00');
    const pending=rows.filter(x=>x.status!=='paid');
    const daysUntil=x=>Math.round((new Date(String(x.due_date).slice(0,10)+'T12:00:00')-today)/86400000);
    const openTotal=pending.reduce((a,x)=>a+Number(x.amount||0),0);
    const overdueRows=pending.filter(x=>daysUntil(x)<0);
    const upcomingRows=pending.filter(x=>daysUntil(x)>=0&&daysUntil(x)<=7);
    const overdueTotal=overdueRows.reduce((a,x)=>a+Number(x.amount||0),0);
    const upcomingTotal=upcomingRows.reduce((a,x)=>a+Number(x.amount||0),0);
    const statusLabel=x=>{if(x.status==='paid')return 'PAGO';const d=daysUntil(x);if(d<0)return 'VENCIDO';if(d===0)return 'VENCE HOJE';if(d<=3)return 'ATÉ 3 DIAS';if(d<=7)return 'ATÉ 7 DIAS';return 'EM ABERTO';};
    box.innerHTML=`<div class="payables-summary"><div class="payables-card total"><span>TOTAL A PAGAR</span><strong>${money(openTotal)}</strong></div><div class="payables-card overdue"><span>TOTAL VENCIDO</span><strong>${money(overdueTotal)}</strong></div><div class="payables-card upcoming"><span>PRÓXIMOS 7 DIAS</span><strong>${money(upcomingTotal)}</strong></div></div>`+
      (rows.length?`<div class="table"><table><thead><tr><th>Fornecedor / Nota</th><th>Parcela</th><th>Vencimento</th><th>Valor</th><th>Status</th><th>Ação</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.supplier_name||'Fornecedor')}<br><small>NF-e ${esc(x.invoice_number||'—')}</small></td><td>${esc(x.installment_number||'—')}</td><td>${payablesDate(x.due_date)}</td><td>${money(x.amount)}</td><td>${statusLabel(x)}</td><td>${x.status==='paid'?'—':`<button type="button" onclick="markPayablePaid(${Number(x.id)})">MARCAR PAGO</button>`}</td></tr>`).join('')}</tbody></table></div>`:'<p>Nenhuma parcela cadastrada. Importe uma NF-e que contenha duplicatas para começar.</p>');
  }catch(e){box.innerHTML='<p>Não foi possível carregar a agenda: '+esc(e.message)+'</p>';}
}
async function markPayablePaid(id){if(!confirm('Confirma que esta parcela foi paga? Esta ação não lança saída no caixa.'))return;try{await api('/api/admin/payables/'+id+'/paid',{method:'POST',body:JSON.stringify({})});await loadPayables();}catch(e){alert(e.message);}}
function danfeText(node,tag){const el=Array.from(node?.getElementsByTagName?.('*')||[]).find(x=>x.localName===tag);return el?String(el.textContent||'').trim():'';}
function danfeMoney(v){return money(Number(v)||0);}
function renderDanfeHtml(inv,lines){
  const raw=String(inv.xml_content||'');
  if(!raw){
    return `<div class="danfe-paper"><div class="danfe-top"><b>DANFE · DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRÔNICA</b><span>NF-e ${esc(inv.invoice_number||'')} · Série ${esc(inv.series||'')}</span></div><div class="danfe-grid"><section><b>EMITENTE / FORNECEDOR</b><h3>${esc(inv.supplier_name||'Fornecedor não identificado')}</h3><p>CNPJ: ${esc(inv.supplier_cnpj||'Não armazenado')}</p></section><section><b>IDENTIFICAÇÃO DA NOTA</b><p>Número: ${esc(inv.invoice_number||'—')} · Série: ${esc(inv.series||'—')}</p><p>Emissão: ${esc(inv.issue_date||'—')}</p><p>Chave de acesso: ${esc(inv.access_key||'—')}</p></section></div><div class="danfe-total">VALOR TOTAL DA NOTA <strong>${danfeMoney(inv.total)}</strong></div><h4>PRODUTOS / SERVIÇOS</h4>${renderDanfeLines(lines)}<p class="danfe-note">Esta nota foi recebida antes da gravação do XML original no histórico. Os dados fiscais detalhados não estão disponíveis para esta nota antiga.</p></div>`;
  }
  const doc=new DOMParser().parseFromString(raw,'text/xml');
  const by=(parent,tag)=>danfeText(parent,tag);
  const inf=doc.getElementsByTagName('infNFe')[0],ide=doc.getElementsByTagName('ide')[0],emit=doc.getElementsByTagName('emit')[0],dest=doc.getElementsByTagName('dest')[0],total=doc.getElementsByTagName('ICMSTot')[0],transp=doc.getElementsByTagName('transp')[0],pag=doc.getElementsByTagName('pag')[0];
  const addr=(n)=>[by(n,'xLgr'),by(n,'nro'),by(n,'xBairro'),by(n,'xMun'),by(n,'UF'),by(n,'CEP')].filter(Boolean).join(', ');
  const fiscalLines=Array.from(doc.getElementsByTagName('det')).map(d=>{const pr=d.getElementsByTagName('prod')[0],tax=d.getElementsByTagName('imposto')[0];return {code:by(pr,'cProd'),name:by(pr,'xProd'),ncm:by(pr,'NCM'),cfop:by(pr,'CFOP'),unit:by(pr,'uCom'),qty:by(pr,'qCom'),unitPrice:by(pr,'vUnCom'),total:by(pr,'vProd'),tax:tax?by(tax,'vTotTrib'):''};});
  const totals=['vProd','vDesc','vFrete','vSeg','vOutro','vBC','vICMS','vIPI','vPIS','vCOFINS','vNF'].map(k=>[k,by(total,k)]);
  const labels={vProd:'Produtos',vDesc:'Desconto',vFrete:'Frete',vSeg:'Seguro',vOutro:'Outras despesas',vBC:'Base ICMS',vICMS:'ICMS',vIPI:'IPI',vPIS:'PIS',vCOFINS:'COFINS',vNF:'TOTAL DA NOTA'};
  const key=(inf?.getAttribute('Id')||'').replace(/^NFe/,'')||inv.access_key||'';
  return `<div class="danfe-paper"><div class="danfe-top"><b>DANFE</b><span>Documento Auxiliar da Nota Fiscal Eletrônica</span><strong>0 · ENTRADA</strong><span>NF-e ${esc(by(ide,'nNF')||inv.invoice_number)} · Série ${esc(by(ide,'serie')||inv.series)} · Folha 1/1</span></div><div class="danfe-grid"><section><b>IDENTIFICAÇÃO DO EMITENTE</b><h3>${esc(by(emit,'xNome'))}</h3><p>${esc(addr(emit))}</p><p>CNPJ: ${esc(by(emit,'CNPJ')||by(emit,'CPF'))} · IE: ${esc(by(emit,'IE'))}</p><p>Telefone: ${esc(by(emit,'fone'))}</p></section><section><b>CONTROLE DO FISCO</b><div class="danfe-barcode">${esc(key)}</div><p>Chave de acesso: ${esc(key)}</p><p>Protocolo: ${esc(by(doc,'nProt'))}</p></section></div><div class="danfe-grid"><section><b>NATUREZA DA OPERAÇÃO</b><p>${esc(by(ide,'natOp'))}</p><b>DESTINATÁRIO / REMETENTE</b><h3>${esc(by(dest,'xNome'))}</h3><p>CNPJ/CPF: ${esc(by(dest,'CNPJ')||by(dest,'CPF'))}</p><p>${esc(addr(dest))}</p><p>Emissão: ${esc(by(ide,'dhEmi')||by(ide,'dEmi'))}</p></section><section><b>INFORMAÇÕES COMPLEMENTARES</b><p>${esc(by(doc,'infCpl')||'—')}</p><b>TRANSPORTADOR</b><p>${esc(by(transp,'xNome')||'Não informado')}</p></section></div><h4>DADOS DOS PRODUTOS / SERVIÇOS</h4><div class="danfe-table-wrap"><table class="danfe-table"><thead><tr><th>Código</th><th>Descrição</th><th>NCM</th><th>CFOP</th><th>Qtd.</th><th>Un.</th><th>Valor un.</th><th>Valor total</th></tr></thead><tbody>${fiscalLines.map(l=>`<tr><td>${esc(l.code)}</td><td>${esc(l.name)}</td><td>${esc(l.ncm)}</td><td>${esc(l.cfop)}</td><td>${esc(l.qty)}</td><td>${esc(l.unit)}</td><td>${danfeMoney(l.unitPrice)}</td><td>${danfeMoney(l.total)}</td></tr>`).join('')}</tbody></table></div><div class="danfe-totals">${totals.filter(x=>x[1]!==''&&Number(x[1])!==0).map(([k,v])=>`<span>${esc(labels[k])}: <b>${danfeMoney(v)}</b></span>`).join('')}<strong>VALOR TOTAL DA NF-e: ${danfeMoney(by(total,'vNF')||inv.total)}</strong></div><div class="danfe-stock"><b>CONFERÊNCIA DE ESTOQUE</b>${renderDanfeLines(lines)}</div><div class="danfe-foot">Documento de conferência gerado a partir do XML autorizado. Os valores fiscais originais foram preservados.</div></div>`;
}
function renderDanfeLines(lines){return `<div class="danfe-table-wrap"><table class="danfe-table"><thead><tr><th>Produto vinculado</th><th>Qtd. comprada</th><th>Embalagem</th><th>Valor da linha</th><th>Estoque recebido</th><th>Custo unitário</th></tr></thead><tbody>${(lines||[]).map(l=>{const qty=Number(l.stock_qty)||0,cost=qty>0?(Number(l.line_total)||0)/qty:0;return `<tr><td>${esc(l.current_product_name||l.product_name||'Produto')}<small>${esc(l.code||'')}</small></td><td>${esc(l.purchase_qty||0)}</td><td>${esc(l.purchase_unit||'-')}</td><td>${money(l.line_total)}</td><td>${esc(l.stock_qty||0)} ${esc(l.stock_unit||'un')}</td><td>${cost.toLocaleString('pt-BR',{minimumFractionDigits:4,maximumFractionDigits:4})}</td></tr>`}).join('')}</tbody></table></div>`;}
async function togglePurchaseInvoice(id){
  const history=$('purchaseHistory'),detail=$('purchaseInvoiceDetail');
  if(detail){detail.remove();history.style.display='block';return;}
  history.style.display='none';
  let screen=$('purchaseInvoiceScreen');if(!screen){screen=document.createElement('div');screen.id='purchaseInvoiceScreen';screen.className='purchase-invoice-screen';$('purchases').appendChild(screen);}
  screen.style.display='block';screen.innerHTML='<p>Carregando DANFE...</p>';
  try{const data=await api('/api/admin/purchases/'+encodeURIComponent(id));const inv=data.invoice||{},lines=data.lines||[];screen.innerHTML=`<div class="purchase-detail-actions"><button type="button" onclick="closePurchaseInvoice()">← VOLTAR AO HISTÓRICO</button><button type="button" onclick="window.print()">IMPRIMIR / SALVAR PDF</button></div>${renderDanfeHtml(inv,lines)}`;screen.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){screen.innerHTML=`<button onclick="closePurchaseInvoice()">← VOLTAR AO HISTÓRICO</button><p>Não foi possível abrir a nota: ${esc(e.message)}</p>`;}
}
function closePurchaseInvoice(){const screen=$('purchaseInvoiceScreen');if(screen)screen.style.display='none';$('purchaseHistory').style.display='block';$('purchaseHistory').scrollIntoView({behavior:'smooth',block:'start'});}
async function loadPurchaseHistory(){
  try{const invoices=await api('/api/admin/purchases');$('purchaseHistory').innerHTML=(invoices||[]).map(x=>`<button type="button" class="purchase-history-row" data-purchase-row="${x.id}" onclick="togglePurchaseInvoice(${Number(x.id)})"><span><b>${esc(x.supplier_name||'Fornecedor não identificado')}</b><small>${esc(x.issue_date||x.created_at||'')}</small></span><span>NF-e ${esc(x.invoice_number||'—')}</span><strong>${money(x.total)}</strong><span class="purchase-history-open">VER NOTA ▸</span></button>${String(x.invoice_number||'').trim()==='2776027'?`<button type="button" class="purchase-test-reset" onclick="event.stopPropagation();resetTestPurchase2776027()">EXCLUIR LANÇAMENTO DE TESTE</button>`:''}`).join('')||'<p>Nenhuma nota recebida.</p>';const oldScreen=$('purchaseInvoiceScreen');if(oldScreen)oldScreen.style.display='none';$('purchaseHistory').style.display='block';installPurchaseHistoryStyles();}
  catch(e){$('purchaseHistory').innerHTML='<p>Erro ao carregar histórico: '+esc(e.message)+'</p>';}
}

async function resetTestPurchase2776027(){
 if(!confirm('Confirma excluir o lançamento de TESTE da NF-e 2776027 e estornar as quantidades que ela acrescentou ao estoque? Os produtos cadastrados e os vínculos com o fornecedor serão preservados.'))return;
 try{const result=await api('/api/admin/purchases/test-reset/2776027',{method:'DELETE'});alert(result.message||'Lançamento de teste excluído.');await loadPurchaseHistory();await loadProducts();}
 catch(e){alert('Não foi possível excluir o lançamento: '+e.message);}
}
function installPurchaseHistoryStyles(){
  if(document.getElementById('purchaseHistoryStyles'))return;
  const s=document.createElement('style');s.id='purchaseHistoryStyles';
  s.textContent=`#inventoryHistory{display:none!important}#purchases>h3:nth-of-type(2){display:none!important}#purchases{padding:12px!important}#purchases>h2{margin:0 0 8px!important;font-size:1.15rem}#purchases>.row{gap:8px!important;margin:6px 0!important}#purchaseLines{margin-top:6px!important}.xml-compact-table th,.xml-compact-table td{padding:5px 6px!important}.purchase-invoice-screen{margin-top:10px}.purchase-detail-actions{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:8px 0}.danfe-paper{background:#fff;color:#171717;padding:16px;border:1px solid #bbb;border-radius:4px;font:12px Arial,sans-serif}.danfe-top{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;border:2px solid #333;padding:8px;margin-bottom:8px}.danfe-top b{font-size:22px}.danfe-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}.danfe-grid section{border:1px solid #777;padding:7px;min-width:0}.danfe-grid section>b,.danfe-paper h4{font-size:10px;letter-spacing:.04em}.danfe-paper h3{margin:5px 0;font-size:14px}.danfe-paper p{margin:4px 0;overflow-wrap:anywhere}.danfe-barcode{font-family:monospace;word-break:break-all;padding:8px;background:#f1f1f1}.danfe-table-wrap{overflow:auto}.danfe-table{width:100%;border-collapse:collapse;font-size:10px}.danfe-table th,.danfe-table td{border:1px solid #777;padding:5px;text-align:left;vertical-align:top}.danfe-table small{display:block}.danfe-totals{display:flex;gap:8px;flex-wrap:wrap;border:1px solid #777;padding:8px;margin:8px 0}.danfe-totals span{padding:3px 7px;background:#f3f3f3}.danfe-totals strong{width:100%;text-align:right;font-size:15px}.danfe-stock{margin-top:12px;border-top:2px solid #333;padding-top:8px}.danfe-note,.danfe-foot{font-size:10px;color:#555;margin-top:10px}@media print{body *{visibility:hidden!important}#purchaseInvoiceScreen,#purchaseInvoiceScreen *{visibility:visible!important}#purchaseInvoiceScreen{position:absolute;left:0;top:0;width:100%;margin:0}.purchase-detail-actions{display:none!important}.danfe-paper{border:0;padding:0}}@media(max-width:700px){.danfe-grid{grid-template-columns:1fr}.danfe-paper{padding:8px}.danfe-table{font-size:9px}}.purchase-history-row{display:grid;grid-template-columns:minmax(180px,1.5fr) minmax(90px,.7fr) minmax(90px,.6fr) auto;align-items:center;gap:12px;width:100%;text-align:left;padding:11px 13px;margin:4px 0;border:1px solid rgba(255,255,255,.14);border-radius:9px;background:rgba(255,255,255,.035);color:inherit;cursor:pointer}.purchase-history-row span:first-child{display:flex;flex-direction:column;gap:3px}.purchase-history-row small{opacity:.7}.purchase-history-row strong{white-space:nowrap}.purchase-history-open{font-size:.72rem;opacity:.8;white-space:nowrap}.purchase-test-reset{grid-column:1/-1;justify-self:start;background:#9b2525;color:#fff;border:0;border-radius:6px;padding:7px 10px;font-weight:700;cursor:pointer}@media(max-width:650px){.purchase-history-row{grid-template-columns:1fr auto;gap:6px}.purchase-history-row span:nth-child(2){grid-column:1}.purchase-history-row strong{grid-column:2;grid-row:1}.purchase-history-open{grid-column:2;grid-row:2;text-align:right}}`;
  document.head.appendChild(s);
}


window.addEventListener('popstate',function(){
  if(xmlReturnLine!==null){returnFromXmlProduct();}
});


// ===== Limpeza segura dos dados de teste =====
function installTestCleanupPanel(){
  const section=$('settings');
  if(!section||$('testDataCleanupPanel'))return;
  const panel=document.createElement('div');
  panel.id='testDataCleanupPanel';
  panel.style.cssText='margin-top:24px;padding:16px;border:1px solid #b42318;border-radius:12px;background:rgba(180,35,24,.08)';
  panel.innerHTML=`
    <h3 style="margin-top:0;color:#b42318">Limpeza geral dos dados de teste</h3>
    <p>Esta rotina apaga comandas, itens de comandas, pedidos do site, pagamentos, registros de fiado, caixa, filas de impressão e movimentações de estoque. Também zera as quantidades dos estoques principal e secundário.</p>
    <p><b>Serão preservados:</b> cadastro de produtos, preços, códigos, categorias, unidades, clientes, limites e autorizações de fiado, fornecedores, notas fiscais, configurações e fichas técnicas.</p>
    <p style="font-weight:800;color:#b42318">Atenção: a operação é definitiva. Confira se o backup está guardado antes de continuar.</p>
    <button type="button" id="checkTestDataCleanup" style="background:#555;color:#fff;border:0;border-radius:8px;padding:11px 15px;font-weight:900;cursor:pointer;margin-right:8px" onclick="checkTestDataCleanup()">VERIFICAR BANCO ANTES</button>\n    <button type="button" id="runTestDataCleanup" style="background:#b42318;color:#fff;border:0;border-radius:8px;padding:11px 15px;font-weight:900;cursor:pointer" onclick="runTestDataCleanup()">LIMPAR DADOS DE TESTE</button>
    <p id="testDataCleanupStatus" class="muted" role="status"></p>
  `;
  section.appendChild(panel);
}
async function checkTestDataCleanup(){
  const status=$('testDataCleanupStatus'),button=$('checkTestDataCleanup');
  if(button)button.disabled=true;
  if(status)status.textContent='Consultando a estrutura do banco. Nenhum dado será alterado...';
  try{
    const result=await api('/api/admin/test-data/clean-check');
    if(!result.ready){
      const detail=[...(result.missing_tables||[]).map(x=>'Tabela ausente: '+x),...(result.missing_product_columns||[]).map(x=>'Coluna ausente: products.'+x)].join('\\n');
      if(status)status.textContent='VERIFICAÇÃO NÃO APROVADA. '+detail;
      alert('Não execute a limpeza. Foram encontrados itens ausentes:\\n'+detail);
      return;
    }
    const refs=result.external_foreign_key_references||[];
    if(refs.length){
      const detail=refs.join(', ');
      if(status)status.textContent='ATENÇÃO: existem referências adicionais: '+detail;
      alert('A estrutura principal foi encontrada, mas há tabelas adicionais ligadas por chaves estrangeiras: '+detail+'\\n\\nNão execute a limpeza ainda. Precisamos revisar essas dependências.');
      return;
    }
    if(status)status.textContent='VERIFICAÇÃO ESTRUTURAL APROVADA · '+result.database+' · '+result.present_tables+'/'+result.required_tables+' tabelas. Nenhum dado foi alterado.';
    alert('Verificação estrutural aprovada. Banco: '+result.database+'. Tabelas verificadas: '+result.present_tables+'/'+result.required_tables+'.\\n\\nNenhum dado foi alterado. Aguarde a conferência final antes de clicar em LIMPAR.');
  }catch(e){
    if(status)status.textContent='Não foi possível verificar: '+e.message;
    alert('Verificação não concluída: '+e.message+'\\nNenhum dado foi alterado.');
  }finally{if(button)button.disabled=false;}
}
async function runTestDataCleanup(){
  const button=$('runTestDataCleanup'),status=$('testDataCleanupStatus');
  const check=await api('/api/admin/test-data/clean-check').catch(e=>({ok:false,error:e.message}));
  if(!check.ok||!check.ready||(check.external_foreign_key_references||[]).length){
    alert('A limpeza foi bloqueada porque a verificação prévia não está aprovada. Nenhum dado foi apagado.\\n'+(check.error||'Verifique as tabelas e dependências do banco.'));
    if(status)status.textContent='Limpeza bloqueada: verificação prévia não aprovada.';
    return;
  }
  if(!confirm('CONFIRMA A LIMPEZA GERAL? Serão apagados os dados operacionais de teste e todo o estoque principal e secundário será zerado. Os cadastros e configurações serão preservados. Esta ação não pode ser desfeita.'))return;
  const phrase=prompt('Para autorizar, digite exatamente: LIMPAR TESTES ESPETINHO');
  if(phrase!=='LIMPAR TESTES ESPETINHO'){
    alert('Confirmação não reconhecida. Nenhum dado foi apagado.');
    return;
  }
  if(button)button.disabled=true;
  if(status)status.textContent='Executando limpeza. Aguarde e não feche esta página...';
  try{
    const result=await api('/api/admin/test-data/clean',{
      method:'POST',
      body:JSON.stringify({confirm:'LIMPAR_TESTES_ESPETINHO'})
    });
    if(status)status.textContent='Limpeza concluída com sucesso.';
    alert(result.message||'Limpeza concluída. Os dados operacionais de teste foram apagados e as quantidades de estoque foram zeradas. Os cadastros preservados continuam no sistema.');
  }catch(e){
    if(status)status.textContent='A limpeza não foi confirmada pelo servidor: '+e.message;
    alert('Não foi possível concluir a limpeza: '+e.message+'\\n\\nNenhuma confirmação de sucesso foi recebida. Não tente repetir antes de verificar o estado do sistema.');
  }finally{
    if(button)button.disabled=false;
  }
}


let pickupProducts=[],pickupCart=[],pickupCategory='Todos';
const pickupCategoryDefs=[['Todos','▦'],['Bebidas','🍺'],['Sorvetes','🍦'],['Açaí','🥣'],['Lanches','🍔'],['Porções','🍟'],['Salgados','🥟']];
function pickupCategoryOf(p){const c=String(p.category||p.category_name||p.categoria||'').toLowerCase(),n=String(p.name||'').toLowerCase();if(/bebida|cerveja|refrigerante|suco|água|cachaça/.test(c+' '+n))return 'Bebidas';if(/sorvete|picolé/.test(c+' '+n))return 'Sorvetes';if(/açaí|acai/.test(c+' '+n))return 'Açaí';if(/lanche|sanduíche|hambúrguer/.test(c+' '+n))return 'Lanches';if(/porção|porcao|batata frita|contra filé|tilápia|frango passarinho/.test(c+' '+n))return 'Porções';if(/salgado|coxinha|kibe|esfirra|pastel/.test(c+' '+n))return 'Salgados';return 'Outros';}
function pickupEmoji(cat){return ({Bebidas:'🍺',Sorvetes:'🍦','Açaí':'🥣',Lanches:'🍔',Porções:'🍟',Salgados:'🥟',Outros:'🛍️'})[cat]||'🛍️';}
async function pickupInit(){try{pickupProducts=await api('/api/admin/products');pickupProducts=pickupProducts.filter(p=>(p.active===true||p.active===1)&&String(p.product_type||'venda')!=='insumo');pickupRenderCategories();pickupRenderCatalog();pickupRenderCart();await pickupLoadSales();$('pickupSearch')?.focus({preventScroll:true});}catch(e){$('pickupMessage').textContent=e.message;}}
function pickupRenderCategories(){const box=$('pickupCategories');if(!box)return;const cats=[...pickupCategoryDefs,['Outros','🛍️']];box.innerHTML=cats.map(([name,icon])=>`<button type="button" class="pickup-category ${pickupCategory===name?'active':''}" onclick="pickupSetCategory('${name}')"><span>${icon}</span>${name}</button>`).join('');}
function pickupSetCategory(name){pickupCategory=name;pickupRenderCategories();pickupRenderCatalog();}
function pickupSaleVariants(p){let opts=[];try{opts=JSON.parse(p.sale_options||'[]')}catch(_){}return opts.length?opts.map(o=>({key:o.key,label:o.label||'Unidade',price:Number(o.price??p.price)})):[{key:'',label:'Unidade',price:Number(p.price||0)}];}
function pickupRenderCatalog(){const box=$('pickupCatalog');if(!box)return;const term=String($('pickupSearch')?.value||'').trim().toLowerCase();const rows=[];pickupProducts.forEach(p=>{const cat=pickupCategoryOf(p);if(pickupCategory!=='Todos'&&cat!==pickupCategory)return;pickupSaleVariants(p).forEach(v=>{const label=`${p.name} ${v.label}`;if(!term||label.toLowerCase().includes(term))rows.push({p,v,cat,label});});});box.innerHTML=rows.length?rows.map((x,i)=>`<button type="button" class="pickup-product" onclick="pickupAddVariant(${Number(x.p.id)},decodeURIComponent('${encodeURIComponent(String(x.v.key))}'))" title="Adicionar ${esc(x.label)}"><span class="emoji">${pickupEmoji(x.cat)}</span><span class="name">${esc(x.p.name)}${x.v.label&&x.v.label!=='Unidade'?'<br>'+esc(x.v.label):''}</span><strong>${money(x.v.price)}</strong></button>`).join(''):'<p class="muted">Nenhum produto encontrado nesta categoria.</p>';}
function pickupAddVariant(productId,key){const p=pickupProducts.find(x=>Number(x.id)===Number(productId));if(!p)return;const v=pickupSaleVariants(p).find(x=>String(x.key)===String(key))||pickupSaleVariants(p)[0];const id=`${p.id}::${String(v.key)}`;let line=pickupCart.find(x=>x.key===id);if(line){if(line.qty>=300){alert('Limite de 300 unidades por item.');return;}line.qty++;}else pickupCart.push({key:id,product_id:p.id,name:p.name,label:v.label,qty:1,price:v.price,sale_option_key:v.key});pickupRenderCart();}
function pickupChangeQty(i,delta){const line=pickupCart[i];if(!line)return;line.qty=Math.max(0,Math.min(300,line.qty+delta));if(!line.qty)pickupCart.splice(i,1);pickupRenderCart();}
function pickupRemoveItem(i){pickupCart.splice(i,1);pickupRenderCart();}
function pickupClearCart(){if(!pickupCart.length)return;pickupCart=[];pickupRenderCart();}
function pickupSetPayment(value){$('pickupPayment').value=value;document.querySelectorAll('#pickupSales [data-payment]').forEach(b=>b.classList.toggle('selected',b.dataset.payment===value));}
function pickupRenderCart(){const box=$('pickupCart'),total=pickupCart.reduce((n,x)=>n+x.qty*x.price,0),units=pickupCart.reduce((n,x)=>n+x.qty,0);if(!pickupCart.length){box.innerHTML='<p class="muted">Nenhum produto adicionado.</p>';}else{box.innerHTML='<table><thead><tr><th>Item</th><th>Qtd.</th><th>Total</th><th></th></tr></thead><tbody>'+pickupCart.map((x,i)=>`<tr><td><b>${esc(x.name)}</b><br><small>${esc(x.label)}</small></td><td><div class="pickup-qty"><button type="button" onclick="pickupChangeQty(${i},-1)" aria-label="Diminuir">−</button><b>${x.qty}</b><button type="button" onclick="pickupChangeQty(${i},1)" aria-label="Aumentar">+</button></div></td><td><b>${money(x.price*x.qty)}</b></td><td><button type="button" class="pickup-remove" onclick="pickupRemoveItem(${i})" aria-label="Remover">×</button></td></tr>`).join('')+'</tbody></table>';}$('pickupTotal').textContent=money(total);$('pickupItemCount').textContent=`${pickupCart.length} itens · ${units} unidades`;const finish=$('pickupFinishButton');if(finish)finish.disabled=!pickupCart.length;}
async function pickupFinishSale(){const button=$('pickupFinishButton');if(button?.disabled||!pickupCart.length)return;const msg=$('pickupMessage');button.disabled=true;msg.textContent='Registrando venda e gerando fichas...';try{const r=await api('/api/admin/pickup-sales',{method:'POST',body:JSON.stringify({customer:$('pickupCustomer').value,payment:$('pickupPayment').value,items:pickupCart.map(({product_id,qty,sale_option_key})=>({product_id,qty,sale_option_key}))})});msg.textContent=`Venda nº ${String(r.sale_number).padStart(3,'0')} confirmada · ${r.queued??r.tickets} ficha(s) na fila de impressão · Total: ${money(r.total)}.${r.print_failed?` Atenção: ${r.print_failed} ficha(s) não entraram na fila; use 2ª via no histórico.`:' Aguarde a impressora concluir.'}`;pickupCart=[];$('pickupCustomer').value='';pickupRenderCart();await pickupLoadSales();}catch(e){msg.textContent='Não foi possível concluir: '+e.message;}finally{button.disabled=!pickupCart.length;}}
async function pickupLoadSales(){const rows=await api('/api/admin/pickup-sales');$('pickupSalesHistory').innerHTML=rows.length?'<table><thead><tr><th>Venda</th><th>Cliente</th><th>Total</th><th>Pagamento</th><th>Fichas</th><th></th></tr></thead><tbody>'+rows.map(x=>{const total=(x.tickets||[]).reduce((n,t)=>n+Number(t.qty),0),done=(x.tickets||[]).filter(t=>t.status==='redeemed').reduce((n,t)=>n+Number(t.qty),0);return `<tr><td>${String(x.sale_number).padStart(3,'0')}</td><td>${esc(x.customer||'Não identificado')}</td><td>${money(x.total)}</td><td>${esc(x.payment)}</td><td>${done}/${total} retiradas</td><td><button onclick="pickupReprint(${x.id})">2ª via</button></td></tr>`}).join('')+'</tbody></table>':'<p class="muted">Nenhuma venda por ficha registrada.</p>';}
async function pickupCleanTestSales(){const status=$('pickupCleanStatus');if(!confirm('Confirma apagar SOMENTE as vendas de teste 001, 002 e 003? O sistema tentará recompor o estoque usando os registros rastreados.'))return;const phrase=prompt('Digite exatamente: LIMPAR SOMENTE FICHAS 001 002 003');if(phrase!=='LIMPAR SOMENTE FICHAS 001 002 003'){alert('Confirmação não reconhecida. Nada foi alterado.');return;}status.textContent='Executando limpeza seletiva...';try{const r=await api('/api/admin/pickup-sales/clean-test-001-003',{method:'POST',body:JSON.stringify({confirm:phrase})});status.textContent=r.message;alert(r.message);await pickupLoadSales();}catch(e){status.textContent='Limpeza não concluída: '+e.message;alert('A limpeza não foi confirmada: '+e.message);}}
async function pickupReprint(id){if(!confirm('Enviar segunda via de todas as fichas desta venda para impressão?'))return;try{const r=await api('/api/admin/pickup-sales/'+id+'/reprint',{method:'POST'});alert('Segundas vias enviadas: '+r.printed);}catch(e){alert(e.message);}}
$('pickupSearch')?.addEventListener('input',pickupRenderCatalog);


// Tela Produtos: menu único de cadastro e alternância entre venda e insumos.
function toggleProductCreateMenu(){
 const menu=$('productCreateMenu');if(!menu)return;
 menu.style.display=menu.style.display==='none'?'block':'none';
}
function closeProductCreateMenu(){const menu=$('productCreateMenu');if(menu)menu.style.display='none';}
function openSaleProductRegistration(){
 closeProductCreateMenu();
 $('insumoArea').style.display='none';$('salesProductArea').style.display='block';
 newProductForm();
}
async function openInsumoRegistration(){
 closeProductCreateMenu();
 $('insumoArea').style.display='none';$('salesProductArea').style.display='block';
 newProductForm();
 if($('pProductType'))$('pProductType').value='insumo';
 updateProductTypeForm();
 $('productFormTitle').textContent='Cadastrar Insumo de Produção';
 $('saveBtn').textContent='CADASTRAR INSUMO';
}
async function loadInsumos(){
 const box=$('insumosList');if(box)box.innerHTML='<p>Carregando insumos...</p>';
 try{
  const rows=await api('/api/admin/products?type=insumo');
  window.cachedInsumos=rows||[];
  if(box)box.innerHTML='<div class="table"><table><thead><tr><th>Insumo</th><th>Categoria</th><th>Unidade</th><th>Custo</th><th>Estoque</th><th>Status</th><th>Ações</th></tr></thead><tbody>'+
   (window.cachedInsumos.map(p=>`<tr><td><b>${esc(p.name)}</b><br><span class="small">${esc(p.internal_code||'')}</span></td><td>${esc(p.category||'')}</td><td>${esc(p.unit||'un')}</td><td>${money(p.cost_price)}</td><td>${esc(p.stock)} ${esc(p.unit||'un')}</td><td>${p.active?'Ativo':'Inativo'}</td><td><button type="button" onclick="editInsumo(${Number(p.id)})">Editar</button> ${p.active?`<button type="button" onclick="deactivateInsumo(${Number(p.id)})">Inativar</button>`:'—'}</td></tr>`).join('')||'<tr><td colspan="7">Nenhum insumo cadastrado.</td></tr>')+
   '</tbody></table></div>';
  const supplier=$('insumoSupplier');
  if(supplier){
   const keep=supplier.value;
   const suppliers=await api('/api/admin/suppliers');
   supplier.innerHTML='<option value="">Fornecedor preferencial (opcional)</option>'+(suppliers||[]).map(s=>`<option value="${Number(s.id)}">${esc(s.name)}</option>`).join('');
   supplier.value=keep;
  }
 }catch(e){if(box)box.innerHTML='<p>Não foi possível carregar os insumos: '+esc(e.message)+'</p>';}
}
function clearInsumoForm(){
 ['insumoEditId','insumoName','insumoBarcode','insumoBrand','insumoCost','insumoStock','insumoMin','insumoSecondaryQty','insumoSecondaryUnit','insumoDescription'].forEach(id=>{if($(id))$(id).value='';});
 if($('insumoCategory'))$('insumoCategory').selectedIndex=0;
 if($('insumoSupplier'))$('insumoSupplier').value='';
 if($('insumoUnit'))$('insumoUnit').value='un';
 if($('insumoStock'))$('insumoStock').value='0';
 if($('insumoMin'))$('insumoMin').value='0';
 if($('insumoMsg'))$('insumoMsg').textContent='';
 if($('saveInsumoBtn'))$('saveInsumoBtn').textContent='CADASTRAR INSUMO';
}
function editInsumo(id){
 const p=(window.cachedInsumos||[]).find(x=>Number(x.id)===Number(id));if(!p)return;
 $('insumoEditId').value=p.id;$('insumoName').value=p.name||'';$('insumoCategory').value=p.category||'Outros insumos';
 $('insumoBarcode').value=p.barcode||'';$('insumoBrand').value=p.brand||'';$('insumoUnit').value=p.unit||'un';
 $('insumoCost').value=p.cost_price??0;$('insumoStock').value=p.stock??0;$('insumoMin').value=p.min_stock??0;
 $('insumoSecondaryQty').value=p.stock_secondary??0;$('insumoSecondaryUnit').value=p.stock_secondary_unit||'';
 $('insumoDescription').value=p.description||'';$('insumoSupplier').value=p.supplier_id||'';
 $('saveInsumoBtn').textContent='SALVAR ALTERAÇÕES';$('insumoMsg').textContent='Editando '+(p.internal_code||'insumo')+'.';
}
async function saveInsumo(){
 const body={name:$('insumoName').value.trim(),category:$('insumoCategory').value||'Outros insumos',
 barcode:$('insumoBarcode').value.trim(),brand:$('insumoBrand').value.trim(),unit:$('insumoUnit').value.trim()||'un',
 cost_price:toNumber($('insumoCost').value),price:0,stock:toNumber($('insumoStock').value),min_stock:toNumber($('insumoMin').value),
 stock_secondary:toNumber($('insumoSecondaryQty').value),stock_secondary_unit:$('insumoSecondaryUnit').value.trim(),
 description:$('insumoDescription').value.trim(),supplier_id:$('insumoSupplier').value||null,
 product_type:'insumo',active:true,print_site:false,print_command:false,sale_options:[]};
 if(!body.name){$('insumoMsg').textContent='Informe o nome do insumo.';return;}
 if(![body.cost_price,body.stock,body.min_stock,body.stock_secondary].every(Number.isFinite)||[body.cost_price,body.stock,body.min_stock,body.stock_secondary].some(v=>v<0)){
  $('insumoMsg').textContent='Confira custo e quantidades: use valores numéricos iguais ou maiores que zero.';return;
 }
 try{
  const id=$('insumoEditId').value;
  await api(id?'/api/admin/products/'+id:'/api/admin/products',{method:id?'PUT':'POST',body:JSON.stringify(body)});
  clearInsumoForm();$('insumoMsg').textContent='Insumo salvo com sucesso.';await loadInsumos();
 }catch(e){$('insumoMsg').textContent='Não foi possível salvar: '+e.message;}
}
async function deactivateInsumo(id){
 if(!confirm('Inativar este insumo? O cadastro e o histórico serão preservados.'))return;
 try{await api('/api/admin/products/'+id,{method:'DELETE'});await loadInsumos();}
 catch(e){alert('Não foi possível inativar o insumo: '+e.message);}
}

