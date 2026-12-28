const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const glyph = {K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙",k:"♚",q:"♛",r:"♜",b:"♝",n:"♞"};
const boardEl=document.querySelector("#board"), fenEl=document.querySelector("#fen");
const statusEl=document.querySelector("#status"), bestEl=document.querySelector("#best");
const evalEl=document.querySelector("#eval"), pvEl=document.querySelector("#pv");
let engine=null, ready=false, currentFen=START_FEN, latestBest="";
function parseBoard(fen){
  const ranks=fen.trim().split(/\s+/)[0].split("/");
  if(ranks.length!==8) throw new Error("FEN tidak valid: harus 8 rank.");
  const squares=[];
  for(const rank of ranks){
    const row=[];
    for(const ch of rank){
      if(/[1-8]/.test(ch)){for(let n=0;n<Number(ch);n++)row.push("");}
      else if(glyph[ch])row.push(ch);
      else throw new Error("Karakter FEN tidak dikenal: "+ch);
    }
    if(row.length!==8)throw new Error("FEN tidak valid: setiap rank harus 8 kotak.");
    squares.push(...row);
  }
  return squares;
}
function render(){
  let pieces;
  try{pieces=parseBoard(currentFen)}catch(e){statusEl.textContent=e.message;return;}
  boardEl.innerHTML="";
  pieces.forEach((p,i)=>{
    const b=document.createElement("button");
    b.className="square "+(((Math.floor(i/8)+i%8)%2===0)?"light":"dark");
    b.textContent=glyph[p]||"";
    b.setAttribute("aria-label",String.fromCharCode(97+i%8)+(8-Math.floor(i/8)));
    boardEl.appendChild(b);
  });
}
function send(cmd){if(engine)engine.postMessage(cmd);}
function boot(){
  try{
    engine=new Worker("./vendor/stockfish-19-lite-single.js");
    engine.onmessage=(ev)=>{
      const line=String(ev.data||"");
      if(line==="uciok"){send("isready");return;}
      if(line==="readyok"){ready=true;statusEl.textContent="Stockfish siap · offline";return;}
      if(line.startsWith("info ")){
        const cp=line.match(/\bscore cp (-?\d+)/), mate=line.match(/\bscore mate (-?\d+)/);
        const depth=line.match(/\bdepth (\d+)/), multipv=line.match(/\bmultipv (\d+)/), pv=line.match(/\bpv (.+)$/);
        if(cp)evalEl.textContent=(Number(cp[1])/100).toFixed(2)+(depth?" · depth "+depth[1]:"")+(multipv?" · PV "+multipv[1]:"");
        if(mate)evalEl.textContent="Mate in "+mate[1]+(depth?" · depth "+depth[1]:"");
        if(pv)pvEl.textContent=pv[1];
      }
      if(line.startsWith("bestmove ")){latestBest=line.split(/\s+/)[1];bestEl.textContent=latestBest;statusEl.textContent="Analisis selesai";}
    };
    engine.onerror=()=>{statusEl.textContent="Gagal memuat engine. Periksa file di folder vendor/."};
    send("uci");
  }catch(e){statusEl.textContent="Engine belum terpasang: "+e.message;}
}
document.querySelector("#load").onclick=()=>{
  try{parseBoard(fenEl.value);currentFen=fenEl.value.trim();render();bestEl.textContent="—";evalEl.textContent="—";pvEl.textContent="—";statusEl.textContent="Posisi dimuat";}
  catch(e){statusEl.textContent=e.message;}
};
document.querySelector("#start").onclick=()=>{currentFen=START_FEN;fenEl.value=START_FEN;render();};
document.querySelector("#analyze").onclick=()=>{
  if(!ready){statusEl.textContent="Engine belum siap.";return;}
  try{parseBoard(fenEl.value);currentFen=fenEl.value.trim();render();}
  catch(e){statusEl.textContent=e.message;return;}
  bestEl.textContent="Menghitung…";evalEl.textContent="—";pvEl.textContent="—";latestBest="";
  send("stop");send("setoption name MultiPV value "+document.querySelector("#multipv").value);
  send("ucinewgame");send("isready");
  const depth=document.querySelector("#depth").value;
  const go=()=>{send("position fen "+currentFen);send("go depth "+depth);statusEl.textContent="Stockfish sedang menganalisis…";};
  const old=engine.onmessage;
  engine.onmessage=(ev)=>{const line=String(ev.data||"");if(line==="readyok"){engine.onmessage=old;go();return;}old(ev);};
};
document.querySelector("#stop").onclick=()=>{send("stop");statusEl.textContent="Analisis dihentikan";};
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();boot();