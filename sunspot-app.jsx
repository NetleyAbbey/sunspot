/**
 * SUNSPOT — Sun Lounger Management App
 * 
 * SETUP:
 * 1. Run sunspot-supabase-setup.sql in your Supabase SQL Editor
 * 2. Replace SUPABASE_URL and SUPABASE_ANON_KEY below with your project values
 *    (Supabase dashboard → Settings → API)
 * 3. In Supabase dashboard → Database → Replication → enable the 'loungers' table
 * 4. Deploy to Vercel — set env vars VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
 * 
 * Dependencies (package.json):
 *   @supabase/supabase-js, qrcode.react
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { QRCodeSVG } from "qrcode.react";

// ─── CONFIG — replace with your Supabase project values ──────────────────────
const SUPABASE_URL = typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL
  ? import.meta.env.VITE_SUPABASE_URL
  : "https://YOUR_PROJECT.supabase.co";

const SUPABASE_ANON_KEY = typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY
  ? import.meta.env.VITE_SUPABASE_ANON_KEY
  : "YOUR_ANON_KEY";

const APP_BASE_URL = typeof window !== 'undefined' ? window.location.origin : "https://sunspot.app";
const HOTEL_SLUG = "grand-azul"; // matches seed data

// ─── DEMO MODE — used when Supabase isn't configured ─────────────────────────
const IS_DEMO = SUPABASE_URL.includes("YOUR_PROJECT");

const supabase = IS_DEMO ? null : createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────
const C = {
  sand: "#F5E6C8", sandLight: "#FDF6E9",
  ocean: "#1A4A6B", oceanDeep: "#0D2E45", oceanLight: "#2E6E9E",
  coral: "#E8724A", coralLight: "#F09070",
  gold: "#D4A843", goldLight: "#F0C866",
  white: "#FEFDF8", grey: "#8A9BAD", greyLight: "#E8EEF4",
  success: "#4A9B6F", warning: "#E8A020",
  bg: "#F0F4F8",
};

const FONT = {
  display: "'Playfair Display', Georgia, serif",
  body: "'DM Sans', system-ui, sans-serif",
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: ${FONT.body}; background: ${C.sandLight}; }
  input:focus { outline: none; }
  button:focus-visible { outline: 2px solid ${C.ocean}; outline-offset: 2px; }
  
  @keyframes fadeUp   { from { opacity:0; transform:translateY(16px) } to { opacity:1; transform:none } }
  @keyframes fadeIn   { from { opacity:0 } to { opacity:1 } }
  @keyframes pulse    { 0%,100% { opacity:1; transform:scale(1) } 50% { opacity:.55; transform:scale(.9) } }
  @keyframes spin     { to { transform:rotate(360deg) } }
  @keyframes float    { 0%,100% { transform:translateY(0) } 50% { transform:translateY(-7px) } }
  @keyframes slideIn  { from { opacity:0; transform:translateX(-10px) } to { opacity:1; transform:none } }
  @keyframes bounce   { 0%,100% { transform:scale(1) } 40% { transform:scale(1.12) } 70% { transform:scale(.96) } }

  .fade-up  { animation: fadeUp  .4s ease both }
  .fade-in  { animation: fadeIn  .3s ease both }
  .slide-in { animation: slideIn .3s ease both }
  .float    { animation: float 3s ease-in-out infinite }
  .pulse-dot { animation: pulse 1.8s ease-in-out infinite }

  .btn-primary {
    width:100%; padding:15px; border-radius:100px; border:none;
    background: linear-gradient(135deg, ${C.ocean}, ${C.oceanLight});
    color:white; font-family:${FONT.body}; font-size:16px; font-weight:600;
    cursor:pointer; box-shadow:0 6px 20px rgba(26,74,107,.28);
    transition: transform .15s, box-shadow .15s;
  }
  .btn-primary:hover { transform:translateY(-2px); box-shadow:0 10px 28px rgba(26,74,107,.35); }
  .btn-primary:active { transform:translateY(0); }

  .btn-ghost {
    width:100%; padding:13px; border-radius:100px;
    border:1.5px solid ${C.greyLight}; background:white;
    color:${C.grey}; font-family:${FONT.body}; font-size:14px;
    cursor:pointer; transition:border-color .15s, color .15s;
  }
  .btn-ghost:hover { border-color:${C.ocean}; color:${C.ocean}; }

  .card {
    background:white; border-radius:18px; padding:24px;
    box-shadow:0 4px 24px rgba(0,0,0,.07);
  }

  .lounger-tile {
    width:52px; height:64px; border-radius:10px;
    display:flex; flex-direction:column; align-items:center; justify-content:center;
    cursor:pointer; transition:transform .15s, box-shadow .15s;
    border:2px solid transparent; position:relative;
  }
  .lounger-tile:hover { transform:scale(1.1); box-shadow:0 6px 18px rgba(0,0,0,.14); }
  .lounger-tile.free   { background:linear-gradient(135deg,#E8F5EE,#C8EDD8); border-color:${C.success}; }
  .lounger-tile.occupied { background:linear-gradient(135deg,#FDE8E8,#F5C6C6); border-color:#E74C3C; cursor:default; }
  .lounger-tile.away   { background:linear-gradient(135deg,#FEF3E2,#FAE0B2); border-color:${C.warning}; cursor:default; }
  .lounger-tile.nudged { background:linear-gradient(135deg,#FEF3E2,#FAE0B2); border-color:${C.warning}; cursor:default; }
  .lounger-tile.mine   { background:linear-gradient(135deg,#E8F0FE,#C8D8FA); border-color:${C.ocean}; box-shadow:0 4px 16px rgba(26,74,107,.25); }
  .lounger-tile:hover.occupied, .lounger-tile:hover.away { transform:none; }
`;

// ─── DEMO DATA ────────────────────────────────────────────────────────────────
const makeDemoLoungers = () => {
  const statuses = ["free","free","free","occupied","occupied","away","free","occupied","free","away"];
  return Array.from({length:20},(_,i)=>({
    id: i+1,
    number: i+1,
    area: i < 10 ? "Pool" : "Beach",
    row_pos: Math.floor(i%10/5),
    col_pos: i%5,
    status: statuses[i%statuses.length],
    guest_room: statuses[i%statuses.length]!=="free" ? `${200+i*7}` : null,
    claimed_at: statuses[i%statuses.length]!=="free" ? new Date(Date.now()-Math.random()*3.6e6).toISOString() : null,
    away_since: statuses[i%statuses.length]==="away" ? new Date(Date.now()-Math.random()*1.8e6).toISOString() : null,
  }));
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const minutesAgo = (iso) => {
  if (!iso) return null;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
};

const claimUrl = (hotelSlug, number) => `${APP_BASE_URL}/claim/${hotelSlug}/${number}`;

function StatusBadge({ status }) {
  const map = {
    free:     { label:"Free",       bg:"#E8F5EE", color:C.success,  dot:C.success  },
    occupied: { label:"Occupied",   bg:"#FDE8E8", color:"#C0392B",  dot:"#E74C3C"  },
    away:     { label:"Away",       bg:"#FEF3E2", color:"#B7770D",  dot:C.warning  },
    nudged:   { label:"Nudge Sent", bg:"#FEF3E2", color:"#B7770D",  dot:C.warning  },
  };
  const s = map[status] || map.free;
  return (
    <span style={{
      display:"inline-flex",alignItems:"center",gap:5,
      padding:"3px 10px",borderRadius:100,background:s.bg,
      color:s.color,fontSize:12,fontWeight:600,letterSpacing:".03em",
    }}>
      <span style={{
        width:6,height:6,borderRadius:"50%",background:s.dot,
        animation: status==="nudged" ? "pulse 1.2s infinite" : "none",
      }}/>
      {s.label}
    </span>
  );
}

function Spinner() {
  return <div style={{
    width:36,height:36,borderRadius:"50%",
    border:`3px solid ${C.greyLight}`,borderTopColor:C.ocean,
    animation:"spin .8s linear infinite",margin:"40px auto",
  }}/>;
}

// ─── SUPABASE HOOKS ───────────────────────────────────────────────────────────
function useLoungers(area) {
  const [loungers, setLoungers] = useState(null);
  const [hotel, setHotel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (IS_DEMO) {
      setHotel({ id:"demo", name:"Grand Azul Resort", slug:HOTEL_SLUG, max_away_minutes:45, grace_minutes:10, lunch_minutes:90 });
      setLoungers(makeDemoLoungers());
      setLoading(false);
      return;
    }
    try {
      const { data: h } = await supabase.from("hotels").select("*").eq("slug", HOTEL_SLUG).single();
      setHotel(h);
      const { data: l, error: e } = await supabase.from("loungers").select("*").eq("hotel_id", h.id).order("number");
      if (e) throw e;
      setLoungers(l);
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    load();
    if (IS_DEMO || !supabase) return;
    // Real-time subscription
    let hotelId;
    supabase.from("hotels").select("id").eq("slug",HOTEL_SLUG).single().then(({data:h})=>{
      hotelId = h?.id;
      if (!hotelId) return;
      const channel = supabase
        .channel("loungers-live")
        .on("postgres_changes", {
          event:"*", schema:"public", table:"loungers",
          filter:`hotel_id=eq.${hotelId}`
        }, payload => {
          setLoungers(prev => {
            if (!prev) return prev;
            if (payload.eventType === "UPDATE") return prev.map(l => l.id===payload.new.id ? payload.new : l);
            if (payload.eventType === "INSERT") return [...prev, payload.new];
            if (payload.eventType === "DELETE") return prev.filter(l => l.id!==payload.old.id);
            return prev;
          });
        })
        .subscribe();
      return () => supabase.removeChannel(channel);
    });
  }, [load]);

  const filtered = area ? loungers?.filter(l => l.area === area) : loungers;
  return { loungers: filtered, allLoungers: loungers, hotel, loading, error, reload: load };
}

async function dbClaim(hotelId, lounger, guestRoom) {
  if (IS_DEMO) return { error: null };
  const { error } = await supabase.from("loungers").update({
    status: "occupied",
    guest_room: guestRoom,
    claimed_at: new Date().toISOString(),
    away_since: null,
    nudge_sent_at: null,
  }).eq("id", lounger.id).eq("status","free"); // only claim if still free
  if (!error) {
    await supabase.from("lounger_events").insert({
      hotel_id: hotelId, lounger_id: lounger.id, lounger_number: lounger.number,
      event_type: "claimed", guest_room: guestRoom, area: lounger.area,
    });
  }
  return { error };
}

async function dbRelease(hotelId, lounger, reason = "released") {
  if (IS_DEMO) return { error: null };
  const { error } = await supabase.from("loungers").update({
    status: "free", guest_room: null, claimed_at: null,
    away_since: null, nudge_sent_at: null,
  }).eq("id", lounger.id);
  if (!error) {
    await supabase.from("lounger_events").insert({
      hotel_id: hotelId, lounger_id: lounger.id, lounger_number: lounger.number,
      event_type: reason, guest_room: lounger.guest_room, area: lounger.area,
    });
  }
  return { error };
}

async function dbSetAway(hotelId, lounger) {
  if (IS_DEMO) return { error: null };
  const { error } = await supabase.from("loungers").update({
    status: "away",
    away_since: new Date().toISOString(),
  }).eq("id", lounger.id);
  if (!error) {
    await supabase.from("lounger_events").insert({
      hotel_id: hotelId, lounger_id: lounger.id, lounger_number: lounger.number,
      event_type: "away", guest_room: lounger.guest_room, area: lounger.area,
    });
  }
  return { error };
}

// ─── LANDING PAGE ─────────────────────────────────────────────────────────────
function LandingPage({ onEnter }) {
  return (
    <div style={{
      minHeight:"100vh",
      background:`linear-gradient(160deg,${C.oceanDeep} 0%,${C.ocean} 50%,${C.oceanLight} 100%)`,
      display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
      padding:"32px", position:"relative", overflow:"hidden", fontFamily:FONT.body,
    }}>
      {[380,260,150].map((s,i)=>(
        <div key={i} style={{
          position:"absolute",top:-70,right:-70,width:s,height:s,borderRadius:"50%",
          border:`1px solid rgba(212,168,67,${.07+i*.07})`,pointerEvents:"none",
        }}/>
      ))}

      <div style={{textAlign:"center",animation:"fadeUp .8s ease both",maxWidth:480,zIndex:1}}>
        <div className="float" style={{
          width:76,height:76,borderRadius:"50%",
          background:`radial-gradient(circle,${C.goldLight},${C.gold})`,
          display:"flex",alignItems:"center",justifyContent:"center",
          margin:"0 auto 28px",fontSize:34,
          boxShadow:`0 0 40px rgba(212,168,67,.4),0 8px 24px rgba(0,0,0,.3)`,
        }}>☀️</div>

        <h1 style={{
          fontFamily:FONT.display,fontSize:"clamp(44px,8vw,68px)",fontWeight:700,
          color:C.white,letterSpacing:"-1px",lineHeight:1.05,marginBottom:10,
        }}>SunSpot</h1>

        <p style={{fontSize:18,color:C.gold,letterSpacing:".12em",textTransform:"uppercase",fontWeight:500,marginBottom:18}}>
          Your spot, sorted.
        </p>
        <p style={{color:"rgba(255,255,255,.6)",fontSize:16,lineHeight:1.75,marginBottom:44,fontWeight:300}}>
          Claim your sun lounger in seconds. No towel-saving. No 6am scrambles. Just fair, transparent access for every guest.
        </p>

        {IS_DEMO && (
          <div style={{
            background:"rgba(212,168,67,.15)",border:"1px solid rgba(212,168,67,.3)",
            borderRadius:12,padding:"10px 16px",marginBottom:28,
            fontSize:13,color:C.goldLight,lineHeight:1.5,
          }}>
            🎭 <strong>Demo mode</strong> — Configure your Supabase keys to go live. All interactions are local only.
          </div>
        )}

        <div style={{display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap",marginBottom:48}}>
          {[
            {label:"Guest View →",action:"guest",primary:true},
            {label:"Hotel Dashboard",action:"hotel",primary:false},
          ].map(btn=>(
            <button key={btn.action} onClick={()=>onEnter(btn.action)} style={{
              padding:"15px 32px",borderRadius:100,fontFamily:FONT.body,
              fontSize:16,fontWeight:btn.primary?600:500,cursor:"pointer",
              border:btn.primary?"none":`1.5px solid rgba(255,255,255,.25)`,
              background:btn.primary?`linear-gradient(135deg,${C.gold},${C.coral})`:"rgba(255,255,255,.08)",
              color:"white",
              boxShadow:btn.primary?"0 8px 24px rgba(232,114,74,.4)":"none",
              backdropFilter:btn.primary?"none":"blur(8px)",
              transition:"transform .15s,box-shadow .15s",
            }}
            onMouseEnter={e=>{e.target.style.transform="translateY(-2px)"}}
            onMouseLeave={e=>{e.target.style.transform="none"}}
            >{btn.label}</button>
          ))}
        </div>

        <div style={{display:"flex",gap:24,justifyContent:"center",flexWrap:"wrap",color:"rgba(255,255,255,.4)",fontSize:13}}>
          {["QR Claim","Number Entry","Live Map","Smart Nudges","Hotel Dashboard","White Label"].map(f=>(
            <span key={f} style={{display:"flex",alignItems:"center",gap:5}}>
              <span style={{color:C.gold}}>✦</span>{f}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── QR MODAL ─────────────────────────────────────────────────────────────────
function QRModal({ lounger, hotel, onClose }) {
  const url = claimUrl(hotel?.slug || HOTEL_SLUG, lounger.number);
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard?.writeText(url).then(()=>{
      setCopied(true); setTimeout(()=>setCopied(false), 2000);
    });
  };

  return (
    <div onClick={onClose} style={{
      position:"fixed",inset:0,background:"rgba(13,46,69,.75)",
      display:"flex",alignItems:"center",justifyContent:"center",
      zIndex:1000,padding:20,animation:"fadeIn .2s ease",
      backdropFilter:"blur(4px)",
    }}>
      <div onClick={e=>e.stopPropagation()} className="fade-up" style={{
        background:"white",borderRadius:24,padding:"32px 28px",
        textAlign:"center",maxWidth:340,width:"100%",
        boxShadow:"0 24px 60px rgba(0,0,0,.25)",
      }}>
        <h3 style={{fontFamily:FONT.display,fontSize:22,color:C.oceanDeep,marginBottom:4}}>
          Lounger #{lounger.number}
        </h3>
        <p style={{color:C.grey,fontSize:14,marginBottom:24}}>{lounger.area} Area</p>

        {/* QR Code */}
        <div style={{
          display:"inline-block",padding:16,borderRadius:16,
          background:C.oceanDeep,marginBottom:20,
          boxShadow:"0 8px 24px rgba(13,46,69,.3)",
        }}>
          <QRCodeSVG
            value={url}
            size={160}
            bgColor={C.oceanDeep}
            fgColor="white"
            level="H"
            includeMargin={false}
          />
        </div>

        <div style={{
          background:C.sandLight,borderRadius:10,padding:"10px 14px",
          fontSize:12,color:C.ocean,marginBottom:20,
          wordBreak:"break-all",lineHeight:1.5,
          border:`1px solid ${C.sand}`,
        }}>
          {url}
        </div>

        <div style={{display:"flex",gap:10,marginBottom:16}}>
          <button onClick={copy} style={{
            flex:1,padding:"11px",borderRadius:100,
            border:`1.5px solid ${C.greyLight}`,background:"white",
            color:copied?C.success:C.ocean,fontFamily:FONT.body,fontSize:14,
            cursor:"pointer",fontWeight:500,transition:"color .2s",
          }}>
            {copied ? "✓ Copied!" : "📋 Copy URL"}
          </button>
          <button onClick={onClose} style={{
            flex:1,padding:"11px",borderRadius:100,
            border:"none",background:C.ocean,
            color:"white",fontFamily:FONT.body,fontSize:14,cursor:"pointer",fontWeight:500,
          }}>
            Close
          </button>
        </div>

        <p style={{fontSize:12,color:C.grey,lineHeight:1.5}}>
          Print this QR code and attach it to lounger #{lounger.number}. Guests scan to claim instantly — or enter the number manually.
        </p>
      </div>
    </div>
  );
}

// ─── GUEST APP ────────────────────────────────────────────────────────────────
function GuestApp({ onBack }) {
  const [area, setArea] = useState("Pool");
  const { loungers, hotel, loading, error, reload } = useLoungers(area);
  const [myLounger, setMyLounger] = useState(null); // lounger object
  const [view, setView] = useState("map"); // map | entry | confirm | claimed | nudge
  const [targetLounger, setTargetLounger] = useState(null);
  const [roomNumber, setRoomNumber] = useState("");
  const [entryNumber, setEntryNumber] = useState("");
  const [entryError, setEntryError] = useState("");
  const [working, setWorking] = useState(false);
  const nudgeTimer = useRef(null);

  // Simulate nudge after 8s in demo (represents 45 min in production)
  const startNudgeTimer = useCallback(() => {
    clearTimeout(nudgeTimer.current);
    nudgeTimer.current = setTimeout(() => setView("nudge"), IS_DEMO ? 8000 : 45*60*1000);
  }, []);

  useEffect(() => () => clearTimeout(nudgeTimer.current), []);

  const freeCount = loungers?.filter(l => l.status === "free").length ?? 0;

  const selectLounger = (l) => {
    if (l.id === myLounger?.id) { setView("claimed"); return; }
    if (l.status !== "free") return;
    setTargetLounger(l);
    setEntryError("");
    setView("confirm");
  };

  const handleNumberEntry = () => {
    const num = parseInt(entryNumber, 10);
    if (!num) { setEntryError("Please enter a lounger number."); return; }
    const found = loungers?.find(l => l.number === num) ||
                  // check other area too
                  null;
    if (!found) { setEntryError(`Lounger #${num} not found in ${area} area.`); return; }
    if (found.status !== "free") { setEntryError(`Lounger #${num} is currently ${found.status}. Please choose another.`); return; }
    selectLounger(found);
  };

  const claim = async () => {
    if (!roomNumber.trim()) return;
    setWorking(true);

    if (IS_DEMO) {
      // Demo: update local state
      setMyLounger({ ...targetLounger, status:"occupied", guest_room:roomNumber, claimed_at:new Date().toISOString() });
      setView("claimed");
      startNudgeTimer();
      setWorking(false);
      return;
    }

    const { error } = await dbClaim(hotel.id, targetLounger, roomNumber.trim());
    if (error) {
      setEntryError("That lounger was just taken — please choose another.");
      setView("map");
    } else {
      const updated = { ...targetLounger, status:"occupied", guest_room:roomNumber, claimed_at:new Date().toISOString() };
      setMyLounger(updated);
      setView("claimed");
      startNudgeTimer();
      reload();
    }
    setWorking(false);
  };

  const release = async () => {
    clearTimeout(nudgeTimer.current);
    if (!IS_DEMO && myLounger) await dbRelease(hotel?.id, myLounger, "released");
    setMyLounger(null);
    setView("map");
    if (!IS_DEMO) reload();
  };

  const confirmStillHere = () => {
    setView("claimed");
    startNudgeTimer();
  };

  const setAway = async () => {
    if (!IS_DEMO && myLounger) await dbSetAway(hotel?.id, myLounger);
    clearTimeout(nudgeTimer.current);
    setView("claimed");
  };

  // ── RENDER ──

  const Header = () => (
    <div style={{
      background:`linear-gradient(135deg,${C.oceanDeep},${C.ocean})`,
      padding:"18px 20px 22px",position:"relative",overflow:"hidden",flexShrink:0,
    }}>
      <div style={{position:"absolute",top:-24,right:-24,width:130,height:130,borderRadius:"50%",background:"rgba(212,168,67,.08)"}}/>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
        <button onClick={onBack} style={{
          background:"rgba(255,255,255,.1)",border:"none",color:"white",
          width:36,height:36,borderRadius:"50%",cursor:"pointer",fontSize:16,
        }}>←</button>
        <div style={{textAlign:"center"}}>
          <div style={{color:C.gold,fontSize:11,fontWeight:600,letterSpacing:".15em",textTransform:"uppercase"}}>
            {hotel?.name || "Grand Azul Resort"}
          </div>
          <div style={{color:"rgba(255,255,255,.35)",fontSize:10,marginTop:1}}>Powered by SunSpot</div>
        </div>
        <div style={{width:36,height:36,borderRadius:"50%",background:C.gold,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>☀️</div>
      </div>
      <div style={{color:"white"}}>
        <h2 style={{fontFamily:FONT.display,fontSize:21,fontWeight:600}}>Sun Loungers</h2>
        <div style={{display:"flex",gap:12,marginTop:8,flexWrap:"wrap"}}>
          <div style={{background:"rgba(255,255,255,.1)",borderRadius:8,padding:"7px 14px",textAlign:"center"}}>
            <div style={{color:C.goldLight,fontSize:20,fontWeight:700}}>{loading?"…":freeCount}</div>
            <div style={{color:"rgba(255,255,255,.55)",fontSize:11}}>Free now</div>
          </div>
          {myLounger && (
            <div style={{background:"rgba(74,155,111,.2)",borderRadius:8,padding:"7px 14px",textAlign:"center",border:"1px solid rgba(74,155,111,.3)"}}>
              <div style={{color:"#7ED4A8",fontSize:20,fontWeight:700}}>#{myLounger.number}</div>
              <div style={{color:"rgba(255,255,255,.55)",fontSize:11}}>Your spot</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const AreaTabs = () => (
    <div style={{display:"flex",background:"white",borderBottom:`1px solid ${C.greyLight}`,flexShrink:0}}>
      {["Pool","Beach"].map(a=>(
        <button key={a} onClick={()=>setArea(a)} style={{
          flex:1,padding:"12px",border:"none",background:"none",cursor:"pointer",
          fontFamily:FONT.body,fontSize:14,fontWeight:area===a?600:400,
          color:area===a?C.ocean:C.grey,
          borderBottom:area===a?`2px solid ${C.ocean}`:"2px solid transparent",
          transition:"all .2s",
        }}>
          {a==="Pool"?"🏊 Pool Area":"🏖️ Beach Area"}
        </button>
      ))}
    </div>
  );

  return (
    <div style={{minHeight:"100vh",background:C.sandLight,fontFamily:FONT.body,maxWidth:420,margin:"0 auto",display:"flex",flexDirection:"column"}}>
      <Header/>
      <AreaTabs/>
      <div style={{flex:1,padding:"20px",overflowY:"auto"}}>

        {loading && <Spinner/>}
        {error && <div style={{color:C.coral,padding:16,textAlign:"center",fontSize:14}}>⚠️ {error}</div>}

        {/* MAP */}
        {!loading && view==="map" && (
          <div className="fade-up">
            <div style={{display:"flex",gap:12,marginBottom:14,flexWrap:"wrap"}}>
              {[{color:C.success,label:"Free — tap to claim"},{color:"#E74C3C",label:"Occupied"},{color:C.warning,label:"Away"}].map(i=>(
                <div key={i.label} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,color:C.grey}}>
                  <div style={{width:7,height:7,borderRadius:"50%",background:i.color}}/>
                  {i.label}
                </div>
              ))}
            </div>

            <div className="card" style={{marginBottom:14}}>
              <div style={{fontSize:11,color:C.grey,marginBottom:14,fontWeight:600,letterSpacing:".06em"}}>
                {area.toUpperCase()} AREA
              </div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:8}}>
                {loungers?.map(l=>{
                  const isMine = l.id === myLounger?.id || l.number === myLounger?.number;
                  return (
                    <div
                      key={l.id}
                      onClick={()=>selectLounger(l)}
                      className={`lounger-tile ${isMine?"mine":l.status}`}
                    >
                      {isMine && (
                        <div className="pulse-dot" style={{
                          position:"absolute",top:-5,right:-5,width:12,height:12,
                          borderRadius:"50%",background:C.ocean,border:"2px solid white",
                        }}/>
                      )}
                      <span style={{fontSize:18}}>{isMine?"⭐":l.status==="free"?"🏖️":l.status==="away"?"⏳":"🚫"}</span>
                      <span style={{fontSize:10,fontWeight:700,color:C.oceanDeep,marginTop:1}}>#{l.number}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Number entry fallback */}
            <div className="card">
              <div style={{fontSize:14,fontWeight:600,color:C.oceanDeep,marginBottom:4}}>
                📱 Enter lounger number
              </div>
              <div style={{fontSize:13,color:C.grey,marginBottom:14,lineHeight:1.5}}>
                Scan the QR code on the lounger, or type its number directly.
              </div>
              <div style={{display:"flex",gap:8}}>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 7"
                  value={entryNumber}
                  onChange={e=>{setEntryNumber(e.target.value);setEntryError("");}}
                  onKeyDown={e=>e.key==="Enter"&&handleNumberEntry()}
                  style={{
                    flex:1,padding:"12px 14px",borderRadius:100,
                    border:`1.5px solid ${entryError?C.coral:C.greyLight}`,
                    fontFamily:FONT.body,fontSize:16,color:C.oceanDeep,
                    background:"white",
                  }}
                />
                <button onClick={handleNumberEntry} style={{
                  padding:"12px 20px",borderRadius:100,border:"none",
                  background:C.ocean,color:"white",fontFamily:FONT.body,
                  fontSize:14,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap",
                }}>
                  Go →
                </button>
              </div>
              {entryError && <p style={{color:C.coral,fontSize:13,marginTop:8}}>{entryError}</p>}
            </div>
          </div>
        )}

        {/* CONFIRM CLAIM */}
        {view==="confirm" && targetLounger && (
          <div className="fade-up card">
            <div style={{textAlign:"center",marginBottom:20}}>
              <div style={{
                width:64,height:64,borderRadius:"50%",
                background:`linear-gradient(135deg,${C.sandLight},${C.sand})`,
                display:"flex",alignItems:"center",justifyContent:"center",
                margin:"0 auto 12px",fontSize:28,
                border:`2px solid ${C.gold}`,
              }}>🏖️</div>
              <h3 style={{fontFamily:FONT.display,fontSize:22,color:C.oceanDeep}}>Lounger #{targetLounger.number}</h3>
              <p style={{color:C.grey,fontSize:14,marginTop:4}}>{area} Area · Free</p>
            </div>

            <div style={{
              background:C.sandLight,borderRadius:12,padding:"14px 16px",
              marginBottom:20,fontSize:13,color:C.ocean,lineHeight:1.6,
              border:`1px solid ${C.sand}`,
            }}>
              <strong>Fair use:</strong> Your spot is held for up to {hotel?.max_away_minutes||45} minutes when you step away. You'll receive a nudge before it's released.
            </div>

            <label style={{display:"block",fontSize:14,fontWeight:600,color:C.oceanDeep,marginBottom:6}}>
              Your room number
            </label>
            <input
              type="text"
              placeholder="e.g. 214"
              value={roomNumber}
              onChange={e=>setRoomNumber(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&claim()}
              style={{
                width:"100%",padding:"13px 16px",borderRadius:100,
                border:`1.5px solid ${C.greyLight}`,fontFamily:FONT.body,
                fontSize:16,color:C.oceanDeep,marginBottom:16,
              }}
            />

            <button className="btn-primary" onClick={claim} disabled={!roomNumber.trim()||working}
              style={{opacity:!roomNumber.trim()||working?.5:1,marginBottom:10}}>
              {working?"Claiming…":"✓ Claim Lounger #"+targetLounger.number}
            </button>
            <button className="btn-ghost" onClick={()=>{setView("map");setTargetLounger(null);}}>
              Back to map
            </button>
          </div>
        )}

        {/* CLAIMED */}
        {view==="claimed" && myLounger && (
          <div className="fade-up">
            <div style={{
              background:`linear-gradient(135deg,${C.ocean},${C.oceanDeep})`,
              borderRadius:20,padding:"28px 24px",textAlign:"center",
              boxShadow:`0 8px 32px rgba(13,46,69,.25)`,marginBottom:14,
              position:"relative",overflow:"hidden",
            }}>
              <div style={{position:"absolute",top:-30,right:-30,width:120,height:120,borderRadius:"50%",background:"rgba(212,168,67,.08)"}}/>
              <div className="float" style={{fontSize:48,marginBottom:12}}>☀️</div>
              <div style={{color:C.gold,fontSize:11,fontWeight:600,letterSpacing:".12em",textTransform:"uppercase",marginBottom:6}}>
                You're all set
              </div>
              <h3 style={{fontFamily:FONT.display,fontSize:28,color:"white",marginBottom:4}}>
                Lounger #{myLounger.number}
              </h3>
              <p style={{color:"rgba(255,255,255,.5)",fontSize:14,marginBottom:24}}>
                {area} Area · Room {myLounger.guest_room}
              </p>
              <div style={{background:"rgba(255,255,255,.08)",borderRadius:12,padding:"13px",marginBottom:22,fontSize:13,color:"rgba(255,255,255,.7)",lineHeight:1.6}}>
                ⏱ You'll get a nudge after <strong style={{color:C.goldLight}}>{hotel?.max_away_minutes||45} min</strong> away. Tap to confirm or your spot will be released.
                {IS_DEMO && <span style={{color:C.goldLight}}> (demo: nudge fires in ~8 sec)</span>}
              </div>
              <div style={{display:"flex",gap:10}}>
                <button onClick={setAway} style={{
                  flex:1,padding:"12px",borderRadius:100,
                  border:"1.5px solid rgba(255,255,255,.2)",background:"rgba(255,255,255,.08)",
                  color:"white",fontFamily:FONT.body,fontSize:13,cursor:"pointer",
                }}>🍽 Going for lunch</button>
                <button onClick={release} style={{
                  flex:1,padding:"12px",borderRadius:100,
                  border:"1.5px solid rgba(232,114,74,.3)",background:"rgba(232,114,74,.15)",
                  color:C.coralLight,fontFamily:FONT.body,fontSize:13,cursor:"pointer",
                }}>Release spot</button>
              </div>
            </div>
            <button className="btn-ghost" onClick={()=>setView("map")}>← Back to map</button>
          </div>
        )}

        {/* NUDGE */}
        {view==="nudge" && (
          <div className="fade-up card" style={{textAlign:"center",border:`2px solid ${C.warning}`}}>
            <div style={{
              width:72,height:72,borderRadius:"50%",background:"#FEF3E2",
              display:"flex",alignItems:"center",justifyContent:"center",
              margin:"0 auto 18px",fontSize:32,animation:"bounce .6s ease",
            }}>⏰</div>
            <h3 style={{fontFamily:FONT.display,fontSize:22,color:C.oceanDeep,marginBottom:8}}>
              Still at your lounger?
            </h3>
            <p style={{color:C.grey,fontSize:14,lineHeight:1.7,marginBottom:26}}>
              Lounger #{myLounger?.number} has been unoccupied for {hotel?.max_away_minutes||45} minutes.
              Confirm you're still using it, or it'll be released in <strong style={{color:C.warning}}>{hotel?.grace_minutes||10} minutes</strong>.
            </p>
            <button className="btn-primary" onClick={confirmStillHere}
              style={{background:`linear-gradient(135deg,${C.success},#3A8A5F)`,boxShadow:`0 6px 20px rgba(74,155,111,.3)`,marginBottom:10}}>
              ✓ Yes, I'm still here
            </button>
            <button className="btn-ghost" onClick={release}>Release my spot</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── HOTEL DASHBOARD ──────────────────────────────────────────────────────────
function HotelDashboard({ onBack }) {
  const { allLoungers, hotel, loading, error, reload } = useLoungers(null);
  const [view, setView] = useState("overview");
  const [filter, setFilter] = useState("all");
  const [qrLounger, setQrLounger] = useState(null);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    if (IS_DEMO) {
      setEvents([
        {id:1,created_at:new Date(Date.now()-3*60000).toISOString(),event_type:"claimed",lounger_number:7,guest_room:"412",area:"Pool"},
        {id:2,created_at:new Date(Date.now()-7*60000).toISOString(),event_type:"away",lounger_number:12,guest_room:"205",area:"Beach"},
        {id:3,created_at:new Date(Date.now()-19*60000).toISOString(),event_type:"auto_released",lounger_number:14,guest_room:"318",area:"Beach"},
        {id:4,created_at:new Date(Date.now()-30*60000).toISOString(),event_type:"claimed",lounger_number:3,guest_room:"101",area:"Pool"},
        {id:5,created_at:new Date(Date.now()-45*60000).toISOString(),event_type:"nudged",lounger_number:8,guest_room:"220",area:"Pool"},
      ]);
      return;
    }
    if (!hotel) return;
    supabase.from("lounger_events").select("*")
      .eq("hotel_id",hotel.id).order("created_at",{ascending:false}).limit(20)
      .then(({data})=>setEvents(data||[]));
  },[hotel]);

  const stats = {
    total: allLoungers?.length || 0,
    free: allLoungers?.filter(l=>l.status==="free").length || 0,
    occupied: allLoungers?.filter(l=>l.status==="occupied").length || 0,
    away: allLoungers?.filter(l=>l.status==="away").length || 0,
    util: allLoungers?.length ? Math.round(allLoungers.filter(l=>l.status!=="free").length/allLoungers.length*100) : 0,
  };

  const filtered = filter==="all" ? allLoungers : allLoungers?.filter(l=>l.status===filter);

  const doRelease = async (l) => {
    if (IS_DEMO) {
      // local update in demo
      reload(); return;
    }
    await dbRelease(hotel?.id, l, "staff_released");
    reload();
  };

  const eventLabel = (type) => ({
    claimed:"Claimed", released:"Released", auto_released:"Auto-released",
    away:"Away mode", nudged:"Nudge sent", confirmed:"Confirmed", staff_released:"Staff released",
  }[type] || type);

  const eventIcon = (type) => ({
    claimed:"✅", released:"🔓", auto_released:"⏰",
    away:"🍽", nudged:"🔔", confirmed:"✓", staff_released:"🛎",
  }[type] || "•");

  const StatCard = ({label,value,sub,color,icon}) => (
    <div className="card fade-up" style={{borderLeft:`4px solid ${color}`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
        <div>
          <div style={{fontSize:30,fontWeight:700,color:C.oceanDeep}}>{value}</div>
          <div style={{fontSize:13,color:C.grey,marginTop:2}}>{label}</div>
          {sub&&<div style={{fontSize:11,color,marginTop:4,fontWeight:500}}>{sub}</div>}
        </div>
        <span style={{fontSize:24}}>{icon}</span>
      </div>
    </div>
  );

  return (
    <div style={{minHeight:"100vh",background:C.bg,fontFamily:FONT.body,display:"flex"}}>

      {/* Sidebar */}
      <div style={{width:220,background:C.oceanDeep,display:"flex",flexDirection:"column",flexShrink:0}}>
        <div style={{padding:"22px 20px 20px",borderBottom:"1px solid rgba(255,255,255,.08)"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:36,height:36,borderRadius:"50%",background:`radial-gradient(${C.goldLight},${C.gold})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>☀️</div>
            <div>
              <div style={{color:"white",fontFamily:FONT.display,fontSize:15,fontWeight:600}}>SunSpot</div>
              <div style={{color:"rgba(255,255,255,.3)",fontSize:10}}>Hotel Management</div>
            </div>
          </div>
        </div>

        <nav style={{padding:"14px 12px",flex:1}}>
          {[{icon:"⊞",label:"Overview",key:"overview"},{icon:"📋",label:"Lounger List",key:"list"},{icon:"🖨️",label:"Print QR Codes",key:"qr"},{icon:"⚙️",label:"Settings",key:"settings"}].map(item=>(
            <button key={item.key} onClick={()=>setView(item.key)} style={{
              width:"100%",padding:"10px 12px",borderRadius:10,border:"none",
              background:view===item.key?"rgba(255,255,255,.1)":"none",
              color:view===item.key?"white":"rgba(255,255,255,.42)",
              fontFamily:FONT.body,fontSize:14,fontWeight:view===item.key?600:400,
              cursor:"pointer",textAlign:"left",display:"flex",alignItems:"center",gap:10,
              marginBottom:3,transition:"all .15s",
              borderLeft:view===item.key?`3px solid ${C.gold}`:"3px solid transparent",
            }}>
              <span>{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>

        <div style={{padding:"16px 20px"}}>
          <button onClick={onBack} style={{
            width:"100%",padding:"9px",borderRadius:10,
            border:"1px solid rgba(255,255,255,.1)",background:"none",
            color:"rgba(255,255,255,.35)",fontFamily:FONT.body,fontSize:13,cursor:"pointer",
          }}>← Back to home</button>
          {IS_DEMO && <div style={{marginTop:10,color:"rgba(255,255,255,.2)",fontSize:10,textAlign:"center",lineHeight:1.5}}>Demo mode — add Supabase keys to go live</div>}
        </div>
      </div>

      {/* Main */}
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        {/* Topbar */}
        <div style={{background:"white",padding:"16px 28px",borderBottom:`1px solid ${C.greyLight}`,display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
          <div>
            <h1 style={{fontFamily:FONT.display,fontSize:21,color:C.oceanDeep}}>
              {({overview:"Dashboard",list:"Lounger List",qr:"QR Codes",settings:"Settings"})[view]}
            </h1>
            <p style={{fontSize:13,color:C.grey,marginTop:1}}>{hotel?.name || "Grand Azul Resort"} · Pool & Beach Areas</p>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <div style={{display:"flex",alignItems:"center",gap:6,background:"#E8F5EE",padding:"6px 12px",borderRadius:100,fontSize:12,color:C.success,fontWeight:600}}>
              <div className="pulse-dot" style={{width:6,height:6,borderRadius:"50%",background:C.success}}/>
              {IS_DEMO?"Demo":"Live"}
            </div>
            <button onClick={reload} style={{padding:"6px 14px",borderRadius:100,border:`1.5px solid ${C.greyLight}`,background:"none",color:C.grey,fontFamily:FONT.body,fontSize:13,cursor:"pointer"}}>
              ↻ Refresh
            </button>
          </div>
        </div>

        <div style={{flex:1,overflowY:"auto",padding:"24px 28px"}}>
          {loading && <Spinner/>}

          {/* OVERVIEW */}
          {!loading && view==="overview" && (
            <div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16,marginBottom:24}}>
                <StatCard label="Total Loungers" value={stats.total} icon="🏖️" color={C.ocean}/>
                <StatCard label="Available Now" value={stats.free} sub="Ready to claim" icon="✅" color={C.success}/>
                <StatCard label="Occupied" value={stats.occupied} icon="👤" color={C.coral}/>
                <StatCard label="Utilisation" value={`${stats.util}%`} sub={stats.util>=70?"Above target":"Below target"} icon="📊" color={C.gold}/>
              </div>

              {/* Area mini maps */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:24}}>
                {["Pool","Beach"].map(a=>{
                  const aLoungers = allLoungers?.filter(l=>l.area===a)||[];
                  return (
                    <div key={a} className="card">
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                        <h3 style={{fontSize:15,fontWeight:600,color:C.oceanDeep}}>{a==="Pool"?"🏊":"🌊"} {a} Area</h3>
                        <span style={{fontSize:13,color:C.grey}}>{aLoungers.filter(l=>l.status==="free").length}/{aLoungers.length} free</span>
                      </div>
                      <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:5}}>
                        {aLoungers.map(l=>(
                          <div key={l.id} style={{
                            height:28,borderRadius:5,display:"flex",alignItems:"center",justifyContent:"center",
                            fontSize:9,fontWeight:700,color:C.oceanDeep,cursor:"pointer",
                            background:l.status==="free"?"#C8EDD8":l.status==="occupied"?"#F5C6C6":"#FAE0B2",
                            border:`1.5px solid ${l.status==="free"?C.success:l.status==="occupied"?"#E74C3C":C.warning}`,
                            transition:"transform .1s",
                          }}
                          onMouseEnter={e=>e.currentTarget.style.transform="scale(1.12)"}
                          onMouseLeave={e=>e.currentTarget.style.transform="none"}
                          onClick={()=>{ setFilter("all"); setView("list"); }}
                          >{l.number}</div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Activity feed */}
              <div className="card">
                <h3 style={{fontSize:15,fontWeight:600,color:C.oceanDeep,marginBottom:16}}>Recent Activity</h3>
                {events.length===0 && <p style={{color:C.grey,fontSize:14}}>No activity yet.</p>}
                {events.map((ev,i)=>(
                  <div key={ev.id} className="slide-in" style={{
                    display:"flex",alignItems:"center",justifyContent:"space-between",
                    padding:"10px 0",borderBottom:i<events.length-1?`1px solid ${C.greyLight}`:"none",
                    animationDelay:`${i*.04}s`,
                  }}>
                    <div style={{display:"flex",alignItems:"center",gap:12}}>
                      <span style={{fontSize:14}}>{eventIcon(ev.event_type)}</span>
                      <div>
                        <div style={{fontSize:13,fontWeight:500,color:C.oceanDeep}}>
                          {eventLabel(ev.event_type)} — Lounger #{ev.lounger_number}
                        </div>
                        <div style={{fontSize:12,color:C.grey}}>Room {ev.guest_room} · {ev.area} · {minutesAgo(ev.created_at)}m ago</div>
                      </div>
                    </div>
                    <StatusBadge status={ev.event_type==="claimed"?"occupied":ev.event_type==="released"||ev.event_type==="auto_released"?"free":"away"}/>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LOUNGER LIST */}
          {!loading && view==="list" && (
            <div>
              <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"}}>
                {["all","free","occupied","away","nudged"].map(f=>(
                  <button key={f} onClick={()=>setFilter(f)} style={{
                    padding:"7px 16px",borderRadius:100,fontFamily:FONT.body,fontSize:13,
                    fontWeight:filter===f?600:400,cursor:"pointer",
                    border:filter===f?"none":`1.5px solid ${C.greyLight}`,
                    background:filter===f?C.ocean:"white",
                    color:filter===f?"white":C.grey,transition:"all .15s",
                  }}>{f.charAt(0).toUpperCase()+f.slice(1)}</button>
                ))}
              </div>
              <div className="card" style={{padding:0,overflow:"hidden"}}>
                <table style={{width:"100%",borderCollapse:"collapse"}}>
                  <thead>
                    <tr style={{borderBottom:`2px solid ${C.greyLight}`,background:C.sandLight}}>
                      {["#","Area","Status","Guest Room","Claimed","Action","QR"].map(h=>(
                        <th key={h} style={{padding:"11px 14px",textAlign:"left",fontSize:11,fontWeight:700,color:C.grey,textTransform:"uppercase",letterSpacing:".05em"}}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered?.map((l,i)=>(
                      <tr key={l.id} className="slide-in" style={{borderBottom:`1px solid ${C.greyLight}`,animationDelay:`${i*.025}s`}}>
                        <td style={{padding:"11px 14px",fontWeight:700,color:C.oceanDeep,fontSize:15}}>#{l.number}</td>
                        <td style={{padding:"11px 14px",fontSize:13,color:C.grey}}>{l.area}</td>
                        <td style={{padding:"11px 14px"}}><StatusBadge status={l.status}/></td>
                        <td style={{padding:"11px 14px",fontSize:13,color:C.oceanDeep}}>{l.guest_room||"—"}</td>
                        <td style={{padding:"11px 14px",fontSize:13,color:C.grey}}>{l.claimed_at?`${minutesAgo(l.claimed_at)}m ago`:"—"}</td>
                        <td style={{padding:"11px 14px"}}>
                          {l.status!=="free"&&(
                            <button onClick={()=>doRelease(l)} style={{
                              padding:"5px 12px",borderRadius:100,
                              border:`1px solid ${C.coral}`,background:"none",
                              color:C.coral,fontSize:12,cursor:"pointer",fontFamily:FONT.body,
                            }}>Release</button>
                          )}
                        </td>
                        <td style={{padding:"11px 14px"}}>
                          <button onClick={()=>setQrLounger(l)} style={{
                            padding:"5px 12px",borderRadius:100,
                            border:`1px solid ${C.ocean}`,background:"none",
                            color:C.ocean,fontSize:12,cursor:"pointer",fontFamily:FONT.body,
                          }}>QR</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* QR PRINT VIEW */}
          {!loading && view==="qr" && (
            <div>
              <p style={{color:C.grey,fontSize:14,marginBottom:20,lineHeight:1.6}}>
                Each QR code encodes a unique claim URL for that lounger. Print and laminate these to attach to each lounger — guests scan to claim instantly, or enter the number manually as a fallback.
              </p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))",gap:16}}>
                {allLoungers?.map(l=>(
                  <div key={l.id} className="card fade-up" style={{textAlign:"center",padding:"20px 16px"}}>
                    <div style={{
                      display:"inline-block",padding:10,borderRadius:10,
                      background:C.oceanDeep,marginBottom:12,
                    }}>
                      <QRCodeSVG
                        value={claimUrl(hotel?.slug||HOTEL_SLUG,l.number)}
                        size={100}
                        bgColor={C.oceanDeep}
                        fgColor="white"
                        level="H"
                      />
                    </div>
                    <div style={{fontFamily:FONT.display,fontSize:18,fontWeight:700,color:C.oceanDeep}}>
                      #{l.number}
                    </div>
                    <div style={{fontSize:12,color:C.grey,marginTop:2}}>{l.area} Area</div>
                    <div style={{fontSize:10,color:C.grey,marginTop:6,wordBreak:"break-all",lineHeight:1.4}}>
                      {claimUrl(hotel?.slug||HOTEL_SLUG,l.number).replace(APP_BASE_URL,"")}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{marginTop:20,padding:"14px 18px",background:"rgba(26,74,107,.05)",borderRadius:12,fontSize:13,color:C.ocean,lineHeight:1.6}}>
                💡 <strong>Printing tip:</strong> Use Ctrl+P / Cmd+P and set to "Background graphics" on. Laminate each card for poolside durability. Attach with a velcro strip or cable tie to each lounger frame.
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {view==="settings" && (
            <div style={{maxWidth:560}}>
              <div className="card" style={{marginBottom:16}}>
                <h3 style={{fontSize:16,fontWeight:600,color:C.oceanDeep,marginBottom:20}}>⏱ Hold & Release Rules</h3>
                {[
                  {label:"Max unoccupied time before nudge",value:`${hotel?.max_away_minutes||45} min`,note:"Guest receives notification"},
                  {label:"Grace period after nudge",value:`${hotel?.grace_minutes||10} min`,note:"Then auto-release if no response"},
                  {label:"Away / lunch break allowance",value:`${hotel?.lunch_minutes||90} min`,note:"Guest must activate manually"},
                  {label:"Earliest morning claim",value:hotel?.earliest_claim_time||"07:30",note:"No pre-dawn towel runs"},
                  {label:"Max loungers per room",value:hotel?.max_per_room||2,note:"Enforced at claim"},
                ].map((r,i)=>(
                  <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:i<4?`1px solid ${C.greyLight}`:"none"}}>
                    <div>
                      <div style={{fontSize:14,fontWeight:500,color:C.oceanDeep}}>{r.label}</div>
                      <div style={{fontSize:12,color:C.grey,marginTop:2}}>{r.note}</div>
                    </div>
                    <div style={{background:C.sandLight,border:`1px solid ${C.sand}`,borderRadius:8,padding:"6px 14px",fontSize:14,fontWeight:700,color:C.ocean,minWidth:60,textAlign:"center"}}>
                      {r.value}
                    </div>
                  </div>
                ))}
                {!IS_DEMO && <p style={{marginTop:14,fontSize:12,color:C.grey}}>Edit these values directly in your Supabase <code>hotels</code> table.</p>}
              </div>

              <div className="card">
                <h3 style={{fontSize:16,fontWeight:600,color:C.oceanDeep,marginBottom:20}}>🎨 White Label Branding</h3>
                {[
                  {label:"Hotel display name",value:hotel?.name||"Grand Azul Resort"},
                  {label:"URL slug",value:hotel?.slug||HOTEL_SLUG},
                  {label:"QR claim base URL",value:`${APP_BASE_URL}/claim/${hotel?.slug||HOTEL_SLUG}/`},
                  {label:"Powered by attribution",value:"SunSpot · Shown to guests"},
                ].map((r,i)=>(
                  <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 0",borderBottom:i<3?`1px solid ${C.greyLight}`:"none"}}>
                    <div style={{fontSize:14,fontWeight:500,color:C.oceanDeep}}>{r.label}</div>
                    <div style={{fontSize:13,color:C.grey,textAlign:"right",maxWidth:240,wordBreak:"break-all"}}>{r.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* QR Modal */}
      {qrLounger && <QRModal lounger={qrLounger} hotel={hotel} onClose={()=>setQrLounger(null)}/>}
    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState("landing");
  return (
    <>
      <style>{css}</style>
      {view==="landing" && <LandingPage onEnter={setView}/>}
      {view==="guest"   && <GuestApp onBack={()=>setView("landing")}/>}
      {view==="hotel"   && <HotelDashboard onBack={()=>setView("landing")}/>}
    </>
  );
}
