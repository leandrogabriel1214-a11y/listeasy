const STORAGE_KEY = "lista-facil-v1";
const $ = (s) => document.querySelector(s);
const state = { lists: load(), activeId: null, filter: "all" };
const icons = ["🛒","🥑","🏡","🧺","🥦","🛍️"];
function load(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []}catch{return []}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state.lists));$("#listCount").textContent=state.lists.length}
function uid(){return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2)}
function active(){return state.lists.find(l=>l.id===state.activeId)}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2200)}
function dateText(){return new Intl.DateTimeFormat("pt-BR",{weekday:"short",day:"2-digit",month:"short"}).format(new Date()).replace(".","")}
function showLists(){state.activeId=null;$("#listsView").hidden=false;$("#detailView").hidden=true;$("#currentListTitle").textContent="Minhas listas";$("#subtitle").textContent="Tudo organizado para sua próxima compra.";renderLists()}
function renderLists(){
  save();const grid=$("#listGrid");grid.innerHTML="";$("#emptyLists").hidden=state.lists.length>0;
  state.lists.forEach((list,i)=>{const total=list.items.length,done=list.items.filter(x=>x.done).length,pct=total?Math.round(done/total*100):0;
    const card=document.createElement("button");card.className="list-card";card.type="button";
    card.innerHTML=`<div class="card-top"><span class="card-emoji">${icons[i%icons.length]}</span><span class="card-arrow">↗</span></div><h3></h3><div class="card-meta">${total} ${total===1?"item":"itens"} · ${done} concluídos</div><div class="mini-track"><div style="width:${pct}%"></div></div><div class="card-bottom"><span>${pct}% concluído</span><span>${dateText()}</span></div>`;
    card.querySelector("h3").textContent=list.name;card.addEventListener("click",()=>openList(list.id));grid.append(card);
  });
}
function openList(id){state.activeId=id;state.filter="all";$("#listsView").hidden=true;$("#detailView").hidden=false;$("#currentListTitle").textContent="Sua lista";$("#subtitle").textContent="Um item de cada vez. Você consegue!";$(".filters .active")?.classList.remove("active");$('.filter[data-filter="all"]').classList.add("active");renderDetail()}
function renderDetail(){
  const list=active();if(!list)return showLists();
  const total=list.items.length,done=list.items.filter(x=>x.done).length,pct=total?Math.round(done/total*100):0;
  $("#detailTitle").textContent=list.name;$("#progressNumber").textContent=pct+"%";$("#progressBar").style.width=pct+"%";$("#progressCaption").textContent=`${done} de ${total} ${total===1?"item":"itens"} concluídos`;$ ("itemsCount").textContent=`${total} ${total===1?"item":"itens"}`;
  const container=$("#itemsContainer");container.innerHTML="";const shown=list.items.filter(x=>state.filter==="all"||(state.filter==="open"&&!x.done)||(state.filter==="done"&&x.done));
  $("#emptyItems").hidden=total>0;
  if(shown.length){const wrap=document.createElement("div");wrap.className="item-list";shown.forEach(item=>{
    const row=document.createElement("div");row.className="item-row"+(item.done?" done":"");
    const check=document.createElement("button");check.className="check";check.type="button";check.setAttribute("aria-label",item.done?"Marcar como pendente":"Marcar como concluído");check.textContent=item.done?"✓":"";
    check.onclick=()=>{item.done=!item.done;save();renderDetail()};
    const info=document.createElement("div");info.className="item-info";const name=document.createElement("span");name.className="item-name";name.textContent=item.name;const sub=document.createElement("div");sub.className="item-sub";sub.textContent=item.category;info.append(name,sub);
    const qty=document.createElement("span");qty.className="qty";qty.textContent="× "+item.qty;
    const remove=document.createElement("button");remove.className="remove-item";remove.type="button";remove.title="Remover item";remove.textContent="×";remove.onclick=()=>{list.items=list.items.filter(x=>x.id!==item.id);save();renderDetail();toast("Item removido")};
    row.append(check,info,qty,remove);wrap.append(row);
  });container.append(wrap)}
  $("#clearDoneBtn").hidden=done===0;
}
function createList(name){const list={id:uid(),name,items:[],createdAt:Date.now()};state.lists.unshift(list);save();openList(list.id);toast("Lista criada!")}
function openDialog(){$("#listName").value="";$("#listDialog").showModal();setTimeout(()=>$("#listName").focus(),50)}
$("#newListBtn").onclick=openDialog;$("#emptyNewList").onclick=openDialog;
$("#listForm").addEventListener("submit",e=>{if(e.submitter?.value==="cancel")return;e.preventDefault();const name=$("#listName").value.trim();if(!name)return;$("#listDialog").close();createList(name)});
$("#backBtn").onclick=showLists;
$("#allListsBtn").onclick=showLists;
$("#addForm").addEventListener("submit",e=>{e.preventDefault();const name=$("#itemName").value.trim(),qty=Math.max(1,Math.min(999,Number($("#itemQty").value)||1));if(!name)return;active().items.push({id:uid(),name,qty,category:$("#itemCategory").value,done:false});$("#itemName").value="";$("#itemQty").value="1";$("#itemName").focus();save();renderDetail();toast("Item adicionado à lista")});
document.querySelectorAll(".filter").forEach(btn=>btn.onclick=()=>{state.filter=btn.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===btn));renderDetail()});
$("#clearDoneBtn").onclick=()=>{const list=active();list.items=list.items.filter(x=>!x.done);save();renderDetail();toast("Itens concluídos removidos")};
$("#deleteListBtn").onclick=()=>{const list=active();if(!list)return;if(confirm(`Excluir a lista "${list.name}"? Essa ação não pode ser desfeita.`)){state.lists=state.lists.filter(x=>x.id!==list.id);showLists();toast("Lista excluída")}};
$("#shareBtn").onclick=async()=>{const list=active();if(!list)return;const text=`${list.name}\n`+list.items.map(x=>`${x.done?"☑":"☐"} ${x.name} — qtd. ${x.qty} (${x.category})`).join("\n");try{if(navigator.share)await navigator.share({title:list.name,text});else{await navigator.clipboard.writeText(text);toast("Lista copiada para compartilhar!")}}catch(e){if(e.name!=="AbortError")toast("Não foi possível compartilhar agora")}};
$("#today").textContent=dateText();save();renderLists();
