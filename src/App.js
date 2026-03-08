import React, { useState, useEffect, useMemo } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from "firebase/firestore";

// ─── FIREBASE CONFIG ──────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyDJReM0-VPcyjHNSxobuQu40_To46w_7CA",
  authDomain: "version1-a1dff.firebaseapp.com",
  projectId: "version1-a1dff",
  storageBucket: "version1-a1dff.firebasestorage.app",
  messagingSenderId: "334493218059",
  appId: "1:334493218059:web:e19299b550359b9f60de0e",
  measurementId: "G-S3XP21FZSS"
};

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const STAGES = ["Planned","Material Issued","Machining","Assembly","Testing","Packing","Dispatched"];
const STAGE_COLOR = {
  Planned:"#64748b","Material Issued":"#f97316",
  Machining:"#f59e0b",Assembly:"#3b82f6",
  Testing:"#8b5cf6",Packing:"#06b6d4",Dispatched:"#10b981"
};
const PRI_COLOR = {Urgent:"#ef4444",High:"#f97316",Medium:"#f59e0b",Low:"#10b981"};
const OEM_BRANDS = ["Own Brand","AquaKing","FlowMaster","HydroForce","PumpPro","AquaTech","WaterWise","BluePump","PowerFlow","AquaMax","HydroPlus","FlowKing","PumpStar","AquaLine","WaterPro","BlueStar","PowerPump","HydroMax","FlowPlus","AquaForce"];
const PUMP_MODELS = ["Submersible Pump 0.5HP","Submersible Pump 1HP","Submersible Pump 1.5HP","Submersible Pump 2HP","Monoblock Pump 1HP","Monoblock Pump 2HP","Monoblock Pump 3HP","Centrifugal Pump 2HP","Centrifugal Pump 3HP","Centrifugal Pump 5HP","Solar Pump 0.5HP","Solar Pump 1HP","Openwell Pump 1HP","Openwell Pump 2HP","Jet Pump 1HP"];

function today(){ return new Date().toISOString().split("T")[0]; }
function daysUntil(dateStr){ if(!dateStr) return 999; return Math.ceil((new Date(dateStr)-new Date())/86400000); }
function fmtDate(d){ if(!d) return "—"; return new Date(d).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}); }

// ─── UI HELPERS ───────────────────────────────────────────────────────────────
function Badge({text,color,size="sm"}){
  return <span style={{display:"inline-block",padding:"2px 8px",borderRadius:4,fontSize:size==="xs"?"10px":"11px",fontWeight:700,background:color+"22",color,border:`1px solid ${color}44`}}>{text}</span>;
}
function Progress({pct,color}){
  return <div style={{height:6,borderRadius:3,background:"var(--border)",overflow:"hidden",position:"relative"}}>
    <div style={{position:"absolute",left:0,top:0,height:"100%",width:`${Math.min(pct,100)}%`,background:color||"var(--accent)",borderRadius:3,transition:"width 0.5s ease"}}/>
  </div>;
}
function KpiCard({label,value,color,sub,icon}){
  return <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:12,padding:"18px 20px",position:"relative",overflow:"hidden"}}>
    <div style={{position:"absolute",top:0,right:0,width:56,height:56,background:`radial-gradient(circle at top right,${color}20,transparent)`,borderRadius:12}}/>
    {icon&&<div style={{fontSize:20,marginBottom:8,opacity:0.7}}>{icon}</div>}
    <div style={{fontSize:28,fontWeight:800,fontFamily:"'JetBrains Mono',monospace",color,letterSpacing:"-1px",marginBottom:4}}>{value}</div>
    <div style={{fontSize:12,fontWeight:700,color:"var(--text)"}}>{label}</div>
    {sub&&<div style={{fontSize:11,color:"var(--muted)",marginTop:2}}>{sub}</div>}
  </div>;
}
function Inp({value,onChange,placeholder,type="text",style={}}){
  return <input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}
    style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"9px 12px",color:"var(--text)",fontSize:13,width:"100%",outline:"none",fontFamily:"'Syne',sans-serif",...style}}/>;
}
function Sel({value,onChange,children,style={}}){
  return <select value={value} onChange={e=>onChange(e.target.value)}
    style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"9px 12px",color:"var(--text)",fontSize:13,width:"100%",outline:"none",fontFamily:"'Syne',sans-serif",...style}}>
    {children}
  </select>;
}
function Btn({children,onClick,variant="primary",size="md",style={}}){
  const base={padding:size==="sm"?"6px 12px":"9px 18px",borderRadius:8,border:"none",cursor:"pointer",fontSize:size==="sm"?12:13,fontWeight:700,fontFamily:"'Syne',sans-serif",transition:"all 0.2s",...style};
  const vars={primary:{background:"var(--accent)",color:"#0a0e1a"},ghost:{background:"transparent",color:"var(--muted)",border:"1px solid var(--border)"},danger:{background:"rgba(239,68,68,0.1)",color:"#ef4444",border:"1px solid rgba(239,68,68,0.2)"},success:{background:"rgba(16,185,129,0.1)",color:"#10b981",border:"1px solid rgba(16,185,129,0.2)"}};
  return <button onClick={onClick} style={{...base,...vars[variant]}}>{children}</button>;
}
function Modal({open,onClose,title,children,width=520}){
  if(!open) return null;
  return <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",zIndex:100,display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}}>
    <div onClick={e=>e.stopPropagation()} style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:16,padding:28,width,maxWidth:"95vw",maxHeight:"90vh",overflowY:"auto",animation:"fadeIn 0.2s ease"}}>
      <div style={{fontSize:16,fontWeight:800,color:"var(--accent)",marginBottom:20}}>{title}</div>
      {children}
    </div>
  </div>;
}
function FormRow({children}){ return <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>{children}</div>; }
function FormGroup({label,children}){ return <div style={{marginBottom:12}}><label style={{fontSize:11,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>{label}</label>{children}</div>; }
function ModalFooter({onCancel,onConfirm,confirmLabel="Save"}){
  return <div style={{display:"flex",gap:10,justifyContent:"flex-end",marginTop:20}}>
    <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
    <Btn onClick={onConfirm}>{confirmLabel}</Btn>
  </div>;
}

// ─── DELIVERY ALERTS ──────────────────────────────────────────────────────────
function DeliveryAlerts({orders}){
  const urgent=orders.filter(o=>o.stage!=="Dispatched"&&daysUntil(o.dueDate)<=3);
  const soon=orders.filter(o=>o.stage!=="Dispatched"&&daysUntil(o.dueDate)>3&&daysUntil(o.dueDate)<=7);
  if(!urgent.length&&!soon.length) return null;
  return <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:20}}>
    {urgent.map(o=>{
      const d=daysUntil(o.dueDate);
      return <div key={o.id} style={{background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.3)",borderRadius:10,padding:"10px 16px",display:"flex",alignItems:"center",gap:12}}>
        <span style={{fontSize:18}}>🚨</span>
        <div style={{flex:1}}><span style={{fontWeight:700,fontSize:13,color:"#ef4444"}}>{d<=0?"OVERDUE":d===1?"DUE TOMORROW":`DUE IN ${d} DAYS`}</span><span style={{color:"var(--muted)",fontSize:13,marginLeft:8}}>{o.id} · {o.product} · {o.brand} · {o.qty} units</span></div>
        <Badge text={fmtDate(o.dueDate)} color="#ef4444"/>
      </div>;
    })}
    {soon.map(o=>{
      const d=daysUntil(o.dueDate);
      return <div key={o.id} style={{background:"rgba(245,158,11,0.08)",border:"1px solid rgba(245,158,11,0.25)",borderRadius:10,padding:"10px 16px",display:"flex",alignItems:"center",gap:12}}>
        <span style={{fontSize:18}}>⚠️</span>
        <div style={{flex:1}}><span style={{fontWeight:700,fontSize:13,color:"#f59e0b"}}>DUE IN {d} DAYS</span><span style={{color:"var(--muted)",fontSize:13,marginLeft:8}}>{o.id} · {o.product} · {o.brand} · {o.qty} units</span></div>
        <Badge text={fmtDate(o.dueDate)} color="#f59e0b"/>
      </div>;
    })}
  </div>;
}

// ─── LOADING SPINNER ──────────────────────────────────────────────────────────
function Loader(){
  return <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100%",flexDirection:"column",gap:16}}>
    <div style={{width:40,height:40,border:"3px solid var(--border)",borderTop:"3px solid var(--accent)",borderRadius:"50%",animation:"spin 0.8s linear infinite"}}/>
    <div style={{fontSize:13,color:"var(--muted)"}}>Connecting to database...</div>
  </div>;
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App(){
  const [tab,setTab]               = useState("dashboard");
  const [inventory,setInventory]   = useState([]);
  const [orders,setOrders]         = useState([]);
  const [loading,setLoading]       = useState(true);
  const [notif,setNotif]           = useState(null);
  const [time,setTime]             = useState(new Date());

  // Inventory modal
  const [showInvModal,setShowInvModal] = useState(false);
  const [editInvId,setEditInvId]   = useState(null);
  const [invForm,setInvForm]       = useState({code:"",name:"",category:"Raw Material",qty:"",unit:"pcs",reorder:"",location:"Store A"});
  const [invSearch,setInvSearch]   = useState("");
  const [invFilter,setInvFilter]   = useState("All");

  // WO modal
  const [showWOModal,setShowWOModal] = useState(false);
  const [editWOId,setEditWOId]     = useState(null);
  const [expandedWO,setExpandedWO] = useState(null);
  const [woForm,setWoForm]         = useState({product:"",brand:"Own Brand",qty:"",priority:"Medium",stage:"Planned",startDate:"",dueDate:"",assignedTo:"",notes:"",bomItems:[],milestones:[]});
  const [woSearch,setWoSearch]     = useState("");
  const [woFilter,setWoFilter]     = useState("All");
  const [woSort,setWoSort]         = useState("dueDate");
  const [bomLine,setBomLine]       = useState({material:"",qty:"",unit:"pcs"});
  const [mstone,setMstone]         = useState({label:"",date:""});

  useEffect(()=>{ const t=setInterval(()=>setTime(new Date()),1000); return()=>clearInterval(t); },[]);

  // ── FIREBASE REAL-TIME LISTENERS ────────────────────────────────────────────
  useEffect(()=>{
    let loaded=0;
    const check=()=>{ loaded++; if(loaded>=2) setLoading(false); };
    const unsubInv = onSnapshot(collection(db,"inventory"),snap=>{
      setInventory(snap.docs.map(d=>({...d.data(),id:d.id})));
      check();
    });
    const unsubWO = onSnapshot(collection(db,"workorders"),snap=>{
      setOrders(snap.docs.map(d=>({...d.data(),id:d.id})));
      check();
    });
    return()=>{ unsubInv(); unsubWO(); };
  },[]);

  const notify=(msg,type="success")=>{ setNotif({msg,type}); setTimeout(()=>setNotif(null),3500); };

  const lowStock  = useMemo(()=>inventory.filter(i=>i.qty<=i.reorder),[inventory]);
  const fgStock   = useMemo(()=>inventory.filter(i=>i.category==="Finished Good").reduce((s,i)=>s+i.qty,0),[inventory]);
  const activeWOs = useMemo(()=>orders.filter(o=>o.stage!=="Dispatched").length,[orders]);
  const dueAlerts = useMemo(()=>orders.filter(o=>o.stage!=="Dispatched"&&daysUntil(o.dueDate)<=7).length,[orders]);

  // ── INVENTORY CRUD ──────────────────────────────────────────────────────────
  const openAddInv=()=>{ setEditInvId(null); setInvForm({code:"",name:"",category:"Raw Material",qty:"",unit:"pcs",reorder:"",location:"Store A"}); setShowInvModal(true); };
  const openEditInv=(item)=>{ setEditInvId(item.id); setInvForm({code:item.code,name:item.name,category:item.category,qty:item.qty,unit:item.unit,reorder:item.reorder,location:item.location}); setShowInvModal(true); };
  const saveInv=async()=>{
    if(!invForm.code||!invForm.name||invForm.qty===""){ notify("Fill all required fields","error"); return; }
    const data={...invForm,qty:+invForm.qty,reorder:+invForm.reorder,updated:today()};
    if(editInvId){ await updateDoc(doc(db,"inventory",editInvId),data); notify("Item updated ✓"); }
    else { await addDoc(collection(db,"inventory"),data); notify("Item added ✓"); }
    setShowInvModal(false);
  };
  const deleteInv=async(id)=>{ await deleteDoc(doc(db,"inventory",id)); notify("Item deleted"); };
  const updateQty=async(id,delta)=>{
    const item=inventory.find(i=>i.id===id);
    if(item) await updateDoc(doc(db,"inventory",id),{qty:Math.max(0,item.qty+delta),updated:today()});
  };

  // ── WORK ORDER CRUD ─────────────────────────────────────────────────────────
  const blankWO=()=>({product:"",brand:"Own Brand",qty:"",priority:"Medium",stage:"Planned",startDate:today(),dueDate:"",assignedTo:"",notes:"",bomItems:[],milestones:[]});
  const openAddWO=()=>{ setEditWOId(null); setWoForm(blankWO()); setBomLine({material:"",qty:"",unit:"pcs"}); setMstone({label:"",date:""}); setShowWOModal(true); };
  const openEditWO=(wo)=>{ setEditWOId(wo.id); setWoForm({product:wo.product,brand:wo.brand,qty:wo.qty,priority:wo.priority,stage:wo.stage,startDate:wo.startDate||"",dueDate:wo.dueDate||"",assignedTo:wo.assignedTo||"",notes:wo.notes||"",bomItems:wo.bomItems||[],milestones:wo.milestones||[]}); setBomLine({material:"",qty:"",unit:"pcs"}); setMstone({label:"",date:""}); setShowWOModal(true); };
  const saveWO=async()=>{
    if(!woForm.product||!woForm.qty||!woForm.dueDate){ notify("Fill required fields","error"); return; }
    if(editWOId){
      await updateDoc(doc(db,"workorders",editWOId),{...woForm,qty:+woForm.qty,updated:today()});
      notify("Work order updated ✓");
    } else {
      const id=`WO-${new Date().getFullYear()}-${String(orders.length+1).padStart(3,"0")}`;
      await addDoc(collection(db,"workorders"),{...woForm,id,qty:+woForm.qty,produced:0,updated:today()});
      notify(`${id} created ✓`);
    }
    setShowWOModal(false);
  };
  const deleteWO=async(id)=>{ await deleteDoc(doc(db,"workorders",id)); notify("Work order deleted"); };
  const advanceStage=async(id)=>{
    const wo=orders.find(o=>o.id===id); if(!wo) return;
    const idx=STAGES.indexOf(wo.stage);
    if(idx<STAGES.length-1){ await updateDoc(doc(db,"workorders",id),{stage:STAGES[idx+1],updated:today()}); notify("Stage advanced ✓"); }
  };
  const updateProduced=async(id,val)=>{
    const wo=orders.find(o=>o.id===id); if(!wo) return;
    await updateDoc(doc(db,"workorders",id),{produced:Math.min(+val,wo.qty)});
  };
  const toggleMilestone=async(woId,idx)=>{
    const wo=orders.find(o=>o.id===woId); if(!wo) return;
    const ms=[...wo.milestones]; ms[idx]={...ms[idx],done:!ms[idx].done};
    await updateDoc(doc(db,"workorders",woId),{milestones:ms});
  };

  // BOM helpers
  const addBomLine=()=>{ if(!bomLine.material||!bomLine.qty) return; setWoForm(p=>({...p,bomItems:[...p.bomItems,{...bomLine,id:Date.now()}]})); setBomLine({material:"",qty:"",unit:"pcs"}); };
  const removeBomLine=(id)=>setWoForm(p=>({...p,bomItems:p.bomItems.filter(b=>b.id!==id)}));
  const addMilestone=()=>{ if(!mstone.label||!mstone.date) return; setWoForm(p=>({...p,milestones:[...p.milestones,{...mstone,done:false,id:Date.now()}]})); setMstone({label:"",date:""}); };
  const removeMilestone=(id)=>setWoForm(p=>({...p,milestones:p.milestones.filter(m=>m.id!==id)}));

  const filteredOrders=useMemo(()=>{
    let arr=[...orders];
    if(woSearch) arr=arr.filter(o=>(o.id+o.product+o.brand+(o.assignedTo||"")).toLowerCase().includes(woSearch.toLowerCase()));
    if(woFilter!=="All") arr=arr.filter(o=>o.stage===woFilter);
    arr.sort((a,b)=>{
      if(woSort==="dueDate") return new Date(a.dueDate)-new Date(b.dueDate);
      if(woSort==="priority"){ const po={Urgent:0,High:1,Medium:2,Low:3}; return po[a.priority]-po[b.priority]; }
      if(woSort==="stage") return STAGES.indexOf(a.stage)-STAGES.indexOf(b.stage);
      return 0;
    });
    return arr;
  },[orders,woSearch,woFilter,woSort]);

  const filteredInv=useMemo(()=>inventory.filter(i=>{
    const ms=(i.name||"").toLowerCase().includes(invSearch.toLowerCase())||(i.code||"").toLowerCase().includes(invSearch.toLowerCase());
    const mf=invFilter==="All"||i.category===invFilter||(invFilter==="Low Stock"&&i.qty<=i.reorder);
    return ms&&mf;
  }),[inventory,invSearch,invFilter]);

  // ── CSS ──────────────────────────────────────────────────────────────────────
  const css=`
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
    :root{--bg:#080d18;--surface:#0f1623;--surface2:#141d2e;--border:#1a2540;--accent:#00c8ff;--accent2:#00ff9d;--text:#dde6f0;--muted:#4d6080;}
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Syne',sans-serif;background:var(--bg);color:var(--text);overflow:hidden}
    input,select,button,textarea{font-family:'Syne',sans-serif}
    ::-webkit-scrollbar{width:4px;height:4px}
    ::-webkit-scrollbar-track{background:transparent}
    ::-webkit-scrollbar-thumb{background:var(--border);border-radius:2px}
    @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.35}}
    @keyframes spin{to{transform:rotate(360deg)}}
    .fa{animation:fadeIn 0.3s ease both}
    .live{width:7px;height:7px;border-radius:50%;background:var(--accent2);animation:pulse 1.6s infinite;display:inline-block}
    textarea{background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:9px 12px;color:var(--text);font-size:13px;width:100%;outline:none;resize:vertical;min-height:70px}
  `;

  // ── SIDEBAR ───────────────────────────────────────────────────────────────────
  const Sidebar=()=>(
    <div style={{width:210,minWidth:210,background:"var(--surface)",borderRight:"1px solid var(--border)",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"20px 18px 16px",borderBottom:"1px solid var(--border)"}}>
        <div style={{fontSize:16,fontWeight:800,color:"var(--accent)",letterSpacing:"-0.5px",lineHeight:1.2}}>AquaDrive<br/>ERP</div>
        <div style={{fontSize:10,color:"var(--muted)",fontWeight:600,letterSpacing:"1px",textTransform:"uppercase",marginTop:3}}>Coimbatore · Manufacturing</div>
      </div>
      <nav style={{flex:1,padding:"10px 8px",display:"flex",flexDirection:"column",gap:2}}>
        {[{id:"dashboard",icon:"◈",label:"Dashboard"},{id:"inventory",icon:"▦",label:"Inventory"},{id:"production",icon:"⚙",label:"Production Planner"}].map(t=>(
          <div key={t.id} onClick={()=>setTab(t.id)} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:8,cursor:"pointer",fontSize:13,fontWeight:tab===t.id?700:500,color:tab===t.id?"var(--accent)":"var(--muted)",background:tab===t.id?"rgba(0,200,255,0.07)":"transparent",border:tab===t.id?"1px solid rgba(0,200,255,0.15)":"1px solid transparent",transition:"all 0.18s"}}>
            <span style={{fontSize:16}}>{t.icon}</span>{t.label}
            {t.id==="production"&&dueAlerts>0&&<span style={{marginLeft:"auto",background:"rgba(239,68,68,0.2)",color:"#ef4444",border:"1px solid rgba(239,68,68,0.3)",borderRadius:10,padding:"1px 6px",fontSize:10,fontWeight:700}}>{dueAlerts}</span>}
          </div>
        ))}
      </nav>
      <div style={{padding:"14px 16px",borderTop:"1px solid var(--border)"}}>
        <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:5}}><span className="live"/><span style={{fontSize:11,color:"var(--accent2)",fontWeight:600}}>Live · Firebase Connected</span></div>
        <div style={{fontSize:10,color:"var(--muted)"}}>{inventory.length} inventory items</div>
        <div style={{fontSize:10,color:"var(--muted)",marginTop:2}}>{orders.length} work orders</div>
      </div>
    </div>
  );

  // ── TOPBAR ────────────────────────────────────────────────────────────────────
  const Topbar=()=>{
    const titles={dashboard:"Dashboard",inventory:"Inventory / Stores",production:"Production Planner"};
    return <div style={{padding:"13px 24px",borderBottom:"1px solid var(--border)",background:"var(--surface)",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
      <div>
        <div style={{fontSize:16,fontWeight:800}}>{titles[tab]}</div>
        <div style={{fontSize:11,color:"var(--muted)"}}>{new Date().toLocaleDateString("en-IN",{weekday:"long",day:"2-digit",month:"long",year:"numeric"})}</div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:14}}>
        {lowStock.length>0&&<span onClick={()=>setTab("inventory")} style={{cursor:"pointer",padding:"3px 10px",borderRadius:4,fontSize:11,fontWeight:700,background:"rgba(239,68,68,0.1)",color:"#ef4444",border:"1px solid rgba(239,68,68,0.25)"}}>⚠ {lowStock.length} Low Stock</span>}
        {dueAlerts>0&&<span onClick={()=>setTab("production")} style={{cursor:"pointer",padding:"3px 10px",borderRadius:4,fontSize:11,fontWeight:700,background:"rgba(245,158,11,0.1)",color:"#f59e0b",border:"1px solid rgba(245,158,11,0.25)"}}>🔔 {dueAlerts} Due Soon</span>}
        <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:13,color:"var(--muted)"}}>{time.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit"})}</span>
        <div style={{width:32,height:32,borderRadius:"50%",background:"linear-gradient(135deg,var(--accent),var(--accent2))",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,color:"#080d18"}}>A</div>
      </div>
    </div>;
  };

  // ── DASHBOARD ──────────────────────────────────────────────────────────────────
  const Dashboard=()=>{
    const stageCount=STAGES.map(s=>({stage:s,count:orders.filter(o=>o.stage===s).length}));
    const brandCount=[...new Set(orders.map(o=>o.brand))].map(b=>({brand:b,count:orders.filter(o=>o.brand===b).length})).sort((a,b)=>b.count-a.count).slice(0,6);
    return <div style={{display:"flex",flexDirection:"column",gap:20}}>
      <DeliveryAlerts orders={orders}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16}}>
        <KpiCard label="Active Work Orders" value={activeWOs} color="var(--accent)" icon="⚙" sub={`${orders.length} total orders`}/>
        <KpiCard label="Finished Goods" value={fgStock} color="var(--accent2)" icon="▦" sub="units ready to dispatch"/>
        <KpiCard label="Low Stock Alerts" value={lowStock.length} color={lowStock.length>0?"#ef4444":"var(--accent2)"} icon="⚠" sub={lowStock.length>0?"Items need reorder":"All items stocked OK"}/>
        <KpiCard label="Due This Week" value={dueAlerts} color={dueAlerts>0?"#f59e0b":"var(--accent2)"} icon="🔔" sub="orders need attention"/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:16}}>
        <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:12,padding:20}}>
          <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>⚠ Low Stock Items</div>
          <div style={{fontSize:11,color:"var(--muted)",marginBottom:14}}>{lowStock.length} items need reorder</div>
          {lowStock.length===0
            ? <div style={{textAlign:"center",color:"var(--accent2)",fontSize:12,padding:"24px 0"}}>✓ All items above reorder level</div>
            : <div style={{display:"flex",flexDirection:"column",gap:8,maxHeight:260,overflowY:"auto"}}>
                {lowStock.map(item=>(
                  <div key={item.id} style={{background:"rgba(239,68,68,0.05)",border:"1px solid rgba(239,68,68,0.15)",borderRadius:8,padding:"10px 12px"}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                      <span style={{fontSize:12,fontWeight:600}}>{item.name}</span>
                      <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:11,color:"#ef4444"}}>{item.qty}/{item.reorder}</span>
                    </div>
                    <Progress pct={Math.round((item.qty/item.reorder)*100)} color="#ef4444"/>
                    <div style={{fontSize:10,color:"var(--muted)",marginTop:4}}>{item.code} · {item.location}</div>
                  </div>
                ))}
              </div>
          }
        </div>
        <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:12,padding:20}}>
          <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>Production Pipeline</div>
          <div style={{fontSize:11,color:"var(--muted)",marginBottom:14}}>Work orders by stage</div>
          {orders.length===0
            ? <div style={{textAlign:"center",color:"var(--muted)",fontSize:12,padding:"24px 0"}}>No work orders yet</div>
            : stageCount.map(({stage,count})=>(
              <div key={stage} style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                <div style={{display:"flex",alignItems:"center",gap:7}}>
                  <div style={{width:8,height:8,borderRadius:"50%",background:STAGE_COLOR[stage]}}/>
                  <span style={{fontSize:12,color:"var(--muted)"}}>{stage}</span>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <div style={{width:80,height:4,borderRadius:2,background:"var(--border)",overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${orders.length?Math.round((count/orders.length)*100):0}%`,background:STAGE_COLOR[stage],borderRadius:2}}/>
                  </div>
                  <Badge text={count} color={STAGE_COLOR[stage]}/>
                </div>
              </div>
            ))
          }
        </div>
        <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:12,padding:20}}>
          <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>OEM Brand Orders</div>
          <div style={{fontSize:11,color:"var(--muted)",marginBottom:14}}>Active orders by brand</div>
          {orders.length===0
            ? <div style={{textAlign:"center",color:"var(--muted)",fontSize:12,padding:"24px 0"}}>No orders yet</div>
            : brandCount.map(({brand,count})=>(
              <div key={brand} style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                <span style={{fontSize:12,color:"var(--muted)",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{brand}</span>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <div style={{width:60,height:4,borderRadius:2,background:"var(--border)",overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${Math.round((count/orders.length)*100)}%`,background:"var(--accent)",borderRadius:2}}/>
                  </div>
                  <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:12,color:"var(--accent)",minWidth:16,textAlign:"right"}}>{count}</span>
                </div>
              </div>
            ))
          }
        </div>
      </div>
      {orders.filter(o=>o.stage!=="Dispatched").length>0&&(
        <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:12,padding:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
            <div style={{fontSize:13,fontWeight:700}}>Upcoming Deadlines</div>
            <Btn variant="ghost" size="sm" onClick={()=>setTab("production")}>View All →</Btn>
          </div>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
              <thead><tr>{["Order ID","Product","Brand","Qty","Stage","Due Date","Days Left","Assigned"].map(h=><th key={h} style={{padding:"8px 12px",textAlign:"left",fontSize:11,fontWeight:600,color:"var(--muted)",textTransform:"uppercase",letterSpacing:"0.7px",borderBottom:"1px solid var(--border)",whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
              <tbody>
                {orders.filter(o=>o.stage!=="Dispatched").sort((a,b)=>new Date(a.dueDate)-new Date(b.dueDate)).slice(0,5).map(o=>{
                  const d=daysUntil(o.dueDate);
                  const dc=d<=0?"#ef4444":d<=3?"#ef4444":d<=7?"#f59e0b":"var(--accent2)";
                  return <tr key={o.id}>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}><span style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--accent)",fontSize:12}}>{o.id}</span></td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontWeight:600}}>{o.product}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}><Badge text={o.brand} color="var(--accent)"/></td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontFamily:"'JetBrains Mono',monospace",fontWeight:700}}>{o.qty}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}><Badge text={o.stage} color={STAGE_COLOR[o.stage]}/></td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontFamily:"'JetBrains Mono',monospace",fontSize:12,color:"var(--muted)"}}>{fmtDate(o.dueDate)}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}><span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:13,color:dc}}>{d<=0?"OVERDUE":d===1?"Tomorrow":`${d}d`}</span></td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontSize:12,color:"var(--muted)"}}>{o.assignedTo||"—"}</td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>;
  };

  // ── INVENTORY PAGE ────────────────────────────────────────────────────────────
  const InventoryPage=()=>(
    <div style={{display:"flex",flexDirection:"column",gap:20}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16}}>
        <KpiCard label="Total SKUs" value={inventory.length} color="var(--accent)"/>
        <KpiCard label="Raw Materials" value={inventory.filter(i=>i.category==="Raw Material").length} color="#8b5cf6"/>
        <KpiCard label="Finished Goods" value={fgStock+" units"} color="var(--accent2)"/>
        <KpiCard label="Low Stock" value={lowStock.length} color={lowStock.length>0?"#ef4444":"var(--accent2)"}/>
      </div>
      <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:12,padding:20}}>
        <div style={{display:"flex",gap:10,marginBottom:18,flexWrap:"wrap",alignItems:"center"}}>
          <div style={{flex:1,minWidth:200,position:"relative"}}>
            <span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"var(--muted)",fontSize:15,pointerEvents:"none"}}>⌕</span>
            <input value={invSearch} onChange={e=>setInvSearch(e.target.value)} placeholder="Search items..." style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"9px 12px 9px 32px",color:"var(--text)",fontSize:13,width:"100%",outline:"none"}}/>
          </div>
          {["All","Raw Material","Finished Good","Low Stock"].map(f=>(
            <Btn key={f} variant={invFilter===f?"primary":"ghost"} size="sm" onClick={()=>setInvFilter(f)}>{f}</Btn>
          ))}
          <Btn onClick={openAddInv}>+ Add Item</Btn>
        </div>
        <div style={{overflowX:"auto"}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
            <thead><tr>{["Code","Item Name","Category","Stock Qty","Unit","Reorder Lvl","Location","Status","Last Updated","Actions"].map(h=><th key={h} style={{padding:"9px 12px",textAlign:"left",fontSize:11,fontWeight:600,color:"var(--muted)",textTransform:"uppercase",letterSpacing:"0.7px",borderBottom:"1px solid var(--border)",whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
            <tbody>
              {filteredInv.length===0
                ? <tr><td colSpan={10} style={{padding:"40px",textAlign:"center",color:"var(--muted)",fontSize:13}}>No items yet. Click "+ Add Item" to get started!</td></tr>
                : filteredInv.map(item=>{
                  const low=item.qty<=item.reorder;
                  return <tr key={item.id}>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}><span style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--accent)",fontSize:11}}>{item.code}</span></td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontWeight:600}}>{item.name}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}><Badge text={item.category} color={item.category==="Raw Material"?"#8b5cf6":"#00ff9d"}/></td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <button onClick={()=>updateQty(item.id,-1)} style={{width:22,height:22,borderRadius:4,border:"1px solid var(--border)",background:"transparent",color:"var(--muted)",cursor:"pointer",fontSize:14,lineHeight:1,fontFamily:"monospace"}}>−</button>
                        <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:14,color:low?"#ef4444":"var(--accent2)",minWidth:40,textAlign:"center"}}>{item.qty}</span>
                        <button onClick={()=>updateQty(item.id,1)} style={{width:22,height:22,borderRadius:4,border:"1px solid var(--border)",background:"transparent",color:"var(--muted)",cursor:"pointer",fontSize:14,lineHeight:1,fontFamily:"monospace"}}>+</button>
                      </div>
                    </td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",color:"var(--muted)",fontSize:12}}>{item.unit}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontFamily:"'JetBrains Mono',monospace",fontSize:12,color:"var(--muted)"}}>{item.reorder}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontSize:12,color:"var(--muted)"}}>{item.location}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}><Badge text={low?"⚠ Low":"✓ OK"} color={low?"#ef4444":"#10b981"}/></td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)",fontFamily:"'JetBrains Mono',monospace",fontSize:11,color:"var(--muted)"}}>{item.updated||"—"}</td>
                    <td style={{padding:"10px 12px",borderBottom:"1px solid rgba(26,37,64,0.5)"}}>
                      <div style={{display:"flex",gap:6}}>
                        <Btn variant="ghost" size="sm" onClick={()=>openEditInv(item)}>Edit</Btn>
                        <Btn variant="danger" size="sm" onClick={()=>deleteInv(item.id)}>✕</Btn>
                      </div>
                    </td>
                  </tr>;
                })
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  // ── PRODUCTION PAGE ───────────────────────────────────────────────────────────
  const ProductionPage=()=>(
    <div style={{display:"flex",flexDirection:"column",gap:20}}>
      <DeliveryAlerts orders={orders}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16}}>
        <KpiCard label="Active Orders" value={activeWOs} color="var(--accent)"/>
        <KpiCard label="Dispatched" value={orders.filter(o=>o.stage==="Dispatched").length} color="var(--accent2)"/>
        <KpiCard label="Due This Week" value={dueAlerts} color={dueAlerts>0?"#f59e0b":"var(--accent2)"}/>
        <KpiCard label="OEM Brands" value={[...new Set(orders.map(o=>o.brand))].length} color="#8b5cf6"/>
      </div>
      <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:12,padding:20}}>
        <div style={{display:"flex",gap:10,marginBottom:18,flexWrap:"wrap",alignItems:"center"}}>
          <div style={{flex:1,minWidth:180,position:"relative"}}>
            <span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"var(--muted)",fontSize:15,pointerEvents:"none"}}>⌕</span>
            <input value={woSearch} onChange={e=>setWoSearch(e.target.value)} placeholder="Search orders..." style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"9px 12px 9px 32px",color:"var(--text)",fontSize:13,width:"100%",outline:"none"}}/>
          </div>
          <Sel value={woFilter} onChange={setWoFilter} style={{width:160}}><option value="All">All Stages</option>{STAGES.map(s=><option key={s}>{s}</option>)}</Sel>
          <Sel value={woSort} onChange={setWoSort} style={{width:150}}><option value="dueDate">Sort: Due Date</option><option value="priority">Sort: Priority</option><option value="stage">Sort: Stage</option></Sel>
          <Btn onClick={openAddWO}>+ New Work Order</Btn>
        </div>
        {filteredOrders.length===0
          ? <div style={{textAlign:"center",padding:"48px 0",color:"var(--muted)",fontSize:14}}>No work orders yet. Create your first one!</div>
          : filteredOrders.map(wo=>{
            const pct=wo.qty>0?Math.round(((wo.produced||0)/wo.qty)*100):0;
            const d=daysUntil(wo.dueDate);
            const isExp=expandedWO===wo.id;
            const dColor=d<=0?"#ef4444":d<=3?"#ef4444":d<=7?"#f59e0b":"var(--accent2)";
            const msTotal=wo.milestones?.length||0;
            const msDone=wo.milestones?.filter(m=>m.done).length||0;
            return <div key={wo.id} style={{background:"var(--surface2)",border:`1px solid ${isExp?"var(--accent)":"var(--border)"}`,borderRadius:12,marginBottom:10,overflow:"hidden",transition:"border-color 0.2s"}}>
              <div onClick={()=>setExpandedWO(isExp?null:wo.id)} style={{padding:"14px 18px",cursor:"pointer",display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
                <span style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--accent)",fontSize:12,minWidth:110}}>{wo.id}</span>
                <div style={{flex:1,minWidth:150}}>
                  <div style={{fontWeight:700,fontSize:14}}>{wo.product}</div>
                  <div style={{fontSize:11,color:"var(--muted)",marginTop:2}}>Brand: <span style={{color:"var(--text)",fontWeight:600}}>{wo.brand}</span> · {wo.qty} units</div>
                </div>
                <Badge text={wo.priority} color={PRI_COLOR[wo.priority]}/>
                <Badge text={wo.stage} color={STAGE_COLOR[wo.stage]}/>
                <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:2}}>
                  <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:12,color:dColor,fontWeight:700}}>{d<=0?"OVERDUE":d===1?"Tomorrow":`${d}d left`}</span>
                  <span style={{fontSize:11,color:"var(--muted)"}}>{fmtDate(wo.dueDate)}</span>
                </div>
                {wo.assignedTo&&<span style={{fontSize:12,color:"var(--muted)"}}>{wo.assignedTo}</span>}
                <span style={{color:"var(--muted)",fontSize:12,marginLeft:"auto"}}>{isExp?"▲":"▼"}</span>
              </div>
              <div style={{padding:"0 18px 12px"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{fontSize:11,color:"var(--muted)"}}>Production: {wo.produced||0}/{wo.qty} units</span>
                  <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:11,color:STAGE_COLOR[wo.stage]}}>{pct}%</span>
                </div>
                <Progress pct={pct} color={STAGE_COLOR[wo.stage]}/>
                {msTotal>0&&<div style={{fontSize:11,color:"var(--muted)",marginTop:4}}>Milestones: {msDone}/{msTotal} done</div>}
              </div>
              {isExp&&(
                <div onClick={e=>e.stopPropagation()} style={{borderTop:"1px solid var(--border)",padding:"16px 18px",display:"flex",flexDirection:"column",gap:16}}>
                  <div>
                    <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.8px"}}>Production Stage</div>
                    <div style={{display:"flex",alignItems:"center",gap:0,overflowX:"auto",paddingBottom:4}}>
                      {STAGES.map((s,i)=>{
                        const done=STAGES.indexOf(wo.stage)>i;
                        const active=wo.stage===s;
                        return <div key={s} style={{display:"flex",alignItems:"center"}}>
                          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                            <div style={{width:28,height:28,borderRadius:"50%",background:active?STAGE_COLOR[s]:done?STAGE_COLOR[s]+"66":"var(--border)",border:`2px solid ${active||done?STAGE_COLOR[s]:"var(--border)"}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:active?"#fff":done?"#fff":"var(--muted)",transition:"all 0.3s"}}>{done&&!active?"✓":i+1}</div>
                            <span style={{fontSize:9,color:active?"var(--text)":"var(--muted)",whiteSpace:"nowrap",fontWeight:active?700:400}}>{s}</span>
                          </div>
                          {i<STAGES.length-1&&<div style={{width:24,height:2,background:done?STAGE_COLOR[s]+"66":"var(--border)",margin:"0 2px",marginBottom:14,flexShrink:0}}/>}
                        </div>;
                      })}
                    </div>
                    {wo.stage!=="Dispatched"&&<Btn variant="success" size="sm" style={{marginTop:10}} onClick={()=>advanceStage(wo.id)}>→ Advance to {STAGES[STAGES.indexOf(wo.stage)+1]}</Btn>}
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                    <div>
                      <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.8px"}}>Update Production Qty</div>
                      <div style={{display:"flex",alignItems:"center",gap:8}}>
                        <Inp type="number" value={wo.produced||0} onChange={v=>updateProduced(wo.id,v)} style={{width:100}}/>
                        <span style={{fontSize:12,color:"var(--muted)"}}>/ {wo.qty} units</span>
                      </div>
                    </div>
                    {wo.notes&&<div>
                      <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.8px"}}>Notes</div>
                      <div style={{fontSize:13,color:"var(--muted)",background:"var(--surface)",border:"1px solid var(--border)",borderRadius:8,padding:"9px 12px"}}>{wo.notes}</div>
                    </div>}
                  </div>
                  {wo.bomItems?.length>0&&(
                    <div>
                      <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.8px"}}>Bill of Materials</div>
                      {wo.bomItems.map(b=>(
                        <div key={b.id} style={{display:"flex",justifyContent:"space-between",background:"var(--surface)",border:"1px solid var(--border)",borderRadius:8,padding:"8px 12px",marginBottom:6}}>
                          <span style={{fontSize:13}}>{b.material}</span>
                          <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:12,color:"var(--accent)"}}>{b.qty} {b.unit}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {wo.milestones?.length>0&&(
                    <div>
                      <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.8px"}}>Milestones</div>
                      {wo.milestones.map((m,idx)=>(
                        <div key={m.id} onClick={()=>toggleMilestone(wo.id,idx)} style={{display:"flex",alignItems:"center",gap:10,background:"var(--surface)",border:`1px solid ${m.done?"var(--accent2)44":"var(--border)"}`,borderRadius:8,padding:"8px 12px",cursor:"pointer",marginBottom:6,transition:"all 0.2s"}}>
                          <div style={{width:18,height:18,borderRadius:4,border:`2px solid ${m.done?"var(--accent2)":"var(--border)"}`,background:m.done?"rgba(0,255,157,0.15)":"transparent",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"var(--accent2)",flexShrink:0}}>{m.done?"✓":""}</div>
                          <span style={{fontSize:13,flex:1,textDecoration:m.done?"line-through":"none",color:m.done?"var(--muted)":"var(--text)"}}>{m.label}</span>
                          <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:11,color:"var(--muted)"}}>{fmtDate(m.date)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{display:"flex",gap:8,paddingTop:4,borderTop:"1px solid var(--border)"}}>
                    <Btn variant="ghost" size="sm" onClick={()=>openEditWO(wo)}>✏ Edit Order</Btn>
                    <Btn variant="danger" size="sm" onClick={()=>deleteWO(wo.id)}>✕ Delete</Btn>
                  </div>
                </div>
              )}
            </div>;
          })
        }
      </div>
    </div>
  );

  // ── MODALS ────────────────────────────────────────────────────────────────────
  const InvModal=()=>(
    <Modal open={showInvModal} onClose={()=>setShowInvModal(false)} title={editInvId?"Edit Inventory Item":"+ Add Inventory Item"}>
      <FormRow><FormGroup label="Item Code *"><Inp value={invForm.code} onChange={v=>setInvForm(p=>({...p,code:v}))} placeholder="e.g. RM-001"/></FormGroup><FormGroup label="Unit"><Inp value={invForm.unit} onChange={v=>setInvForm(p=>({...p,unit:v}))} placeholder="pcs / kg / mtr"/></FormGroup></FormRow>
      <FormGroup label="Item Name *"><Inp value={invForm.name} onChange={v=>setInvForm(p=>({...p,name:v}))} placeholder="e.g. Cast Iron Casing 3HP"/></FormGroup>
      <FormRow><FormGroup label="Quantity *"><Inp type="number" value={invForm.qty} onChange={v=>setInvForm(p=>({...p,qty:v}))} placeholder="0"/></FormGroup><FormGroup label="Reorder Level"><Inp type="number" value={invForm.reorder} onChange={v=>setInvForm(p=>({...p,reorder:v}))} placeholder="0"/></FormGroup></FormRow>
      <FormRow>
        <FormGroup label="Category"><Sel value={invForm.category} onChange={v=>setInvForm(p=>({...p,category:v}))}><option>Raw Material</option><option>Finished Good</option><option>Spare Part</option><option>Packing Material</option></Sel></FormGroup>
        <FormGroup label="Location"><Sel value={invForm.location} onChange={v=>setInvForm(p=>({...p,location:v}))}>{["Store A","Store B","Store C","FG Store","Tool Room"].map(l=><option key={l}>{l}</option>)}</Sel></FormGroup>
      </FormRow>
      <ModalFooter onCancel={()=>setShowInvModal(false)} onConfirm={saveInv} confirmLabel={editInvId?"Update Item":"Add Item"}/>
    </Modal>
  );

  const WOModal=()=>(
    <Modal open={showWOModal} onClose={()=>setShowWOModal(false)} title={editWOId?"Edit Work Order":"+ New Work Order"} width={600}>
      <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.8px"}}>Order Details</div>
      <FormRow><FormGroup label="Pump Model *"><Sel value={woForm.product} onChange={v=>setWoForm(p=>({...p,product:v}))}><option value="">Select model...</option>{PUMP_MODELS.map(m=><option key={m}>{m}</option>)}</Sel></FormGroup><FormGroup label="Brand / OEM *"><Sel value={woForm.brand} onChange={v=>setWoForm(p=>({...p,brand:v}))}>{OEM_BRANDS.map(b=><option key={b}>{b}</option>)}</Sel></FormGroup></FormRow>
      <FormRow><FormGroup label="Quantity *"><Inp type="number" value={woForm.qty} onChange={v=>setWoForm(p=>({...p,qty:v}))} placeholder="0"/></FormGroup><FormGroup label="Priority"><Sel value={woForm.priority} onChange={v=>setWoForm(p=>({...p,priority:v}))}>{["Urgent","High","Medium","Low"].map(x=><option key={x}>{x}</option>)}</Sel></FormGroup></FormRow>
      <FormRow><FormGroup label="Start Date"><Inp type="date" value={woForm.startDate} onChange={v=>setWoForm(p=>({...p,startDate:v}))}/></FormGroup><FormGroup label="Due Date *"><Inp type="date" value={woForm.dueDate} onChange={v=>setWoForm(p=>({...p,dueDate:v}))}/></FormGroup></FormRow>
      <FormRow><FormGroup label="Assigned To"><Inp value={woForm.assignedTo} onChange={v=>setWoForm(p=>({...p,assignedTo:v}))} placeholder="e.g. Rajan K."/></FormGroup><FormGroup label="Initial Stage"><Sel value={woForm.stage} onChange={v=>setWoForm(p=>({...p,stage:v}))}>{STAGES.map(s=><option key={s}>{s}</option>)}</Sel></FormGroup></FormRow>
      <FormGroup label="Notes / Special Instructions"><textarea value={woForm.notes} onChange={e=>setWoForm(p=>({...p,notes:e.target.value}))} placeholder="Special instructions, packing requirements, customer notes..."/></FormGroup>
      <div style={{borderTop:"1px solid var(--border)",paddingTop:14,marginTop:4}}>
        <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.8px"}}>Bill of Materials (optional)</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 80px 80px auto",gap:8,marginBottom:8}}>
          <Inp value={bomLine.material} onChange={v=>setBomLine(p=>({...p,material:v}))} placeholder="Material name"/>
          <Inp type="number" value={bomLine.qty} onChange={v=>setBomLine(p=>({...p,qty:v}))} placeholder="Qty"/>
          <Inp value={bomLine.unit} onChange={v=>setBomLine(p=>({...p,unit:v}))} placeholder="Unit"/>
          <Btn size="sm" onClick={addBomLine}>Add</Btn>
        </div>
        {woForm.bomItems.map(b=>(
          <div key={b.id} style={{display:"flex",justifyContent:"space-between",background:"var(--surface2)",borderRadius:6,padding:"7px 10px",marginBottom:4,fontSize:12}}>
            <span>{b.material}</span>
            <div style={{display:"flex",gap:10,alignItems:"center"}}><span style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--accent)"}}>{b.qty} {b.unit}</span><span style={{cursor:"pointer",color:"var(--muted)"}} onClick={()=>removeBomLine(b.id)}>✕</span></div>
          </div>
        ))}
      </div>
      <div style={{borderTop:"1px solid var(--border)",paddingTop:14,marginTop:4}}>
        <div style={{fontSize:12,fontWeight:700,color:"var(--muted)",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.8px"}}>Milestones (optional)</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 140px auto",gap:8,marginBottom:8}}>
          <Inp value={mstone.label} onChange={v=>setMstone(p=>({...p,label:v}))} placeholder="e.g. Machining complete"/>
          <Inp type="date" value={mstone.date} onChange={v=>setMstone(p=>({...p,date:v}))}/>
          <Btn size="sm" onClick={addMilestone}>Add</Btn>
        </div>
        {woForm.milestones.map(m=>(
          <div key={m.id} style={{display:"flex",justifyContent:"space-between",background:"var(--surface2)",borderRadius:6,padding:"7px 10px",marginBottom:4,fontSize:12}}>
            <span>{m.label}</span>
            <div style={{display:"flex",gap:10,alignItems:"center"}}><span style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--muted)",fontSize:11}}>{fmtDate(m.date)}</span><span style={{cursor:"pointer",color:"var(--muted)"}} onClick={()=>removeMilestone(m.id)}>✕</span></div>
          </div>
        ))}
      </div>
      <ModalFooter onCancel={()=>setShowWOModal(false)} onConfirm={saveWO} confirmLabel={editWOId?"Update Order":"Create Order"}/>
    </Modal>
  );

  // ── RENDER ────────────────────────────────────────────────────────────────────
  return <>
    <style>{css}</style>
    <div style={{display:"flex",height:"100vh",overflow:"hidden"}}>
      <Sidebar/>
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        <Topbar/>
        <div style={{flex:1,overflowY:"auto",padding:24}}>
          {loading
            ? <Loader/>
            : <div className="fa">
                {tab==="dashboard"  && <Dashboard/>}
                {tab==="inventory"  && <InventoryPage/>}
                {tab==="production" && <ProductionPage/>}
              </div>
          }
        </div>
      </div>
    </div>
    <InvModal/>
    <WOModal/>
    {notif&&<div style={{position:"fixed",bottom:24,right:24,background:notif.type==="error"?"rgba(239,68,68,0.12)":"rgba(0,255,157,0.08)",border:`1px solid ${notif.type==="error"?"#ef4444":"var(--accent2)"}`,borderRadius:10,padding:"12px 18px",color:notif.type==="error"?"#ef4444":"var(--accent2)",fontSize:13,fontWeight:700,zIndex:200,animation:"fadeIn 0.3s ease"}}>{notif.msg}</div>}
  </>;
}