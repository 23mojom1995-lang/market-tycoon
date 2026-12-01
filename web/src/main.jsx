import React,{useEffect,useState} from "react";
import{createRoot}from"react-dom/client";
import"./style.css";

const API=import.meta.env.VITE_API_URL||"http://localhost:3001";
const demo=import.meta.env.VITE_DEMO_MODE==="true";
function App(){
 const [tab,setTab]=useState("home"),[data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [companyName,setCompanyName]=useState("Моя компания"),[sector,setSector]=useState("TRADE");
 const [product,setProduct]=useState("wood"),[qty,setQty]=useState(10),[price,setPrice]=useState(120);
 const tg=window.Telegram?.WebApp;
 useEffect(()=>{tg?.ready();tg?.expand();load()},[]);
 const headers=()=>({"Content-Type":"application/json",...(demo?{"x-demo-user":"demo"}:{"x-telegram-init-data":tg?.initData||""})});
 async function api(path,opts={}){const r=await fetch(API+path,{...opts,headers:{...headers(),...(opts.headers||{})}});const j=await r.json();if(!r.ok)throw Error(j.error||"Ошибка сервера");return j}
 async function load(){try{setData(await api("/api/me"));setError("")}catch(e){setError(e.message)}}
 async function action(fn){setBusy(true);setError("");try{await fn();await load()}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function createCompany(e){e.preventDefault();await action(()=>api("/api/company",{method:"POST",body:JSON.stringify({name:companyName,sector})}))}
 async function grant(){await action(()=>api("/api/demo/grant-stock",{method:"POST",body:JSON.stringify({productId:product,quantity:100})}))}
 async function list(e){e.preventDefault();await action(()=>api("/api/listings",{method:"POST",body:JSON.stringify({productId:product,quantity:Number(qty),unitPrice:Number(price)})}))}
 async function buy(id){await action(()=>api(`/api/listings/${id}/buy`,{method:"POST",body:"{}"}))}
 const money=n=>Number(n||0).toLocaleString("ru-RU")+" MT";
 const tabs=[["home","⌂","Обзор"],["market","⇄","Рынок"],["company","▦","Компания"],["rating","♛","Рейтинг"]];
 return <main className="app">
  <header><div><div className="eyebrow">PERSISTENT WORLD · SEASON 01</div><h1>MARKET <span>TYCOON</span></h1></div><div className="avatar">MT</div></header>
  {demo&&<div className="demo-banner">ДЕМО-РЕЖИМ · виртуальная экономика</div>}
  {error&&<div className="error">{error}</div>}
  {!data?<section className="panel"><h2>Подключение</h2><p>{error||"Загрузка игрового мира…"}</p><button onClick={load}>Повторить</button></section>:<>
   <section className="balance panel"><div className="muted">КАПИТАЛ КОМПАНИИ</div><div className="amount">{money(data.player.wallet)}</div><div className="sub">Постоянный мир · Сезон 01</div><div className="stats"><div><b>{data.inventory.reduce((a,x)=>a+x.quantity,0)}</b><small>Единиц на складе</small></div><div><b>{data.listings.length}</b><small>Открытых лотов</small></div><div><b>{data.transactions.length}</b><small>Операций</small></div></div></section>
   {tab==="home"&&<><section className="panel"><div className="section-title">Экономический обзор <span>LIVE</span></div><p className="muted">Здесь начинается твоя история предпринимателя. Создай компанию, получи товар и выйди на общий рынок.</p><div className="quick"><button onClick={()=>setTab("company")}>Создать компанию</button><button className="secondary" onClick={()=>setTab("market")}>Открыть рынок</button></div></section><section className="panel"><h3>Последние операции</h3>{data.transactions.length?data.transactions.map(t=><div className="line" key={t.id}><span>{t.description}</span><b>{money(t.amount)}</b></div>):<p className="muted">Операций пока нет.</p>}</section></>}
   {tab==="company"&&<section className="panel"><h2>Моя компания</h2>{data.player.company?<><div className="company-card"><div className="building">▥</div><div><b>{data.player.company.name}</b><small>{({TRADE:"Торговля",PRODUCTION:"Производство",LOGISTICS:"Логистика",REAL_ESTATE:"Недвижимость"})[data.player.company.sector]}</small></div></div><h3>Склад</h3>{data.inventory.map(x=><div className="line" key={x.id}><span>{x.product.name}</span><b>{x.quantity} ед.</b></div>)}{demo&&<button className="secondary full" onClick={grant}>+ Получить 100 ед. древесины (тест)</button>}</>:<form onSubmit={createCompany}><label>Название компании</label><input value={companyName} onChange={e=>setCompanyName(e.target.value)} minLength="3" maxLength="32"/><label>Отрасль</label><select value={sector} onChange={e=>setSector(e.target.value)}><option value="TRADE">Торговля</option><option value="PRODUCTION">Производство</option><option value="LOGISTICS">Логистика</option><option value="REAL_ESTATE">Недвижимость</option></select><button disabled={busy}>Зарегистрировать компанию</button></form>}</section>}
   {tab==="market"&&<><section className="panel"><h2>Торговая площадка</h2><p className="muted">Покупай товары у других игроков. Комиссия сделки — 2%.</p><form onSubmit={list}><label>Товар для продажи</label><select value={product} onChange={e=>setProduct(e.target.value)}>{data.products.map(p=><option key={p.id} value={p.id}>{p.name} · базовая цена {p.basePrice} MT</option>)}</select><div className="formrow"><div><label>Количество</label><input type="number" min="1" value={qty} onChange={e=>setQty(e.target.value)}/></div><div><label>Цена за единицу</label><input type="number" min="1" value={price} onChange={e=>setPrice(e.target.value)}/></div></div><button disabled={busy}>Выставить товар</button></form></section><section className="panel"><h3>Открытые предложения</h3>{data.listings.length?data.listings.map(l=><div className="listing" key={l.id}><div><b>{l.product.name}</b><small>{l.seller.company?.name||l.seller.firstName||"Игрок"} · {l.quantity} ед.</small><strong>{money(l.unitPrice)} / ед.</strong></div><button disabled={busy||l.sellerId===data.player.id} onClick={()=>buy(l.id)}>{l.sellerId===data.player.id?"Ваш лот":"Купить"}</button></div>):<p className="muted">Пока нет предложений. Стань первым продавцом!</p>}</section></>}
   {tab==="rating"&&<section className="panel"><h2>Сезонный рейтинг</h2><p className="muted">Рейтинг капитала — базовый ориентир сезона. В полной версии добавим прибыль, оборот и долю рынка.</p><button className="secondary full" onClick={()=>action(async()=>{const r=await api("/api/leaderboard");setData(d=>({...d,leaderboard:r}))})}>Обновить рейтинг</button>{(data.leaderboard||[]).map(x=><div className="line"><span>#{x.rank} · {x.name}</span><b>{money(x.balance)}</b></div>)}</section>}
  </>}
  <nav>{tabs.map(([id,ico,label])=><button className={tab===id?"selected":""} onClick={()=>setTab(id)} key={id}><b>{ico}</b><small>{label}</small></button>)}</nav>
  <footer>MARKET TYCOON · MVP 0.1 · Игровые MT не имеют денежной стоимости</footer>
 </main>
}
createRoot(document.getElementById("root")).render(<App/>);
