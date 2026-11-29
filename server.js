const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const os = require("os");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));
app.get("/moderator", (_, res) => res.sendFile(__dirname + "/public/moderator.html"));
app.get("/candidate", (_, res) => res.sendFile(__dirname + "/public/candidate.html"));
app.get("/play", (_, res) => res.sendFile(__dirname + "/public/play.html"));

const questions = [
 {q:"Wie viele Kerzen hat ein klassischer Adventskranz?",a:["2","4","6"],c:1,e:"Ein Adventskranz hat traditionell vier Kerzen."},
 {q:"In welcher Stadt wurde Jesus geboren?",a:["Nazareth","Bethlehem","Jerusalem"],c:1,e:"Die Weihnachtsgeschichte nennt Bethlehem."},
 {q:"Was feiern Christen an Weihnachten?",a:["Die Geburt Jesu","Den Frühlingsbeginn","Die Ernte"],c:0,e:"Weihnachten erinnert an die Geburt Jesu."},
 {q:"Welches Tier zieht traditionell den Schlitten des Weihnachtsmanns?",a:["Pferde","Rentiere","Esel"],c:1,e:"In der bekannten Tradition ziehen Rentiere den Schlitten."},
 {q:"Wie heisst die Zeit vor Weihnachten?",a:["Fastnacht","Advent","Ostern"],c:1,e:"Die Adventszeit ist die Vorbereitungszeit auf Weihnachten."},
 {q:"Welcher Stern führte laut Weihnachtsgeschichte die Weisen?",a:["Polarstern","Morgenstern","Stern von Bethlehem"],c:2,e:"Er wird als Stern von Bethlehem bezeichnet."},
 {q:"Was hängt man häufig an den Weihnachtsbaum?",a:["Ostereier","Christbaumkugeln","Laternen"],c:1,e:"Christbaumkugeln gehören zum klassischen Baumschmuck."},
 {q:"Welches Lied beginnt mit «Stille Nacht»?",a:["Stille Nacht, heilige Nacht","O Tannenbaum","Ihr Kinderlein kommet"],c:0,e:"Das bekannte Weihnachtslied heisst Stille Nacht, heilige Nacht."},
 {q:"Wie viele Tage hat der Dezember?",a:["30","31","28"],c:1,e:"Der Dezember hat 31 Tage."},
 {q:"Welche Farbe hat das Gewand des Samichlaus oft?",a:["Rot","Blau","Grün"],c:0,e:"Der Samichlaus wird häufig in rotem Gewand dargestellt."}
];
let players = {};
let state = {round:0, phase:"lobby", category:"", question:null, deadline:null, correct:null, explanation:"", players};

function publicState(){
 return {...state, players:Object.fromEntries(Object.entries(players).map(([id,p])=>[id,{name:p.name,alive:p.alive,answer:p.answer,joined:true}]))};
}
function broadcast(){ io.emit("state", publicState()); }
function reveal(){
 if(state.phase!=="question") return;
 state.phase="reveal"; state.correct=state.question.c; state.explanation=state.question.e;
 for(const p of Object.values(players)){ if(p.answer!==state.correct) p.alive=false; }
 broadcast();
}
function beginQuestion(){
 if(state.round>=questions.length){state.phase="finished"; broadcast(); return;}
 state.question=questions[state.round]; state.round++;
 state.phase="question"; state.correct=null; state.explanation="";
 state.deadline=Date.now()+10000; broadcast();
 setTimeout(()=>{ if(state.phase==="question" && Date.now()>=state.deadline) reveal(); },10000);
}
io.on("connection", socket=>{
 socket.emit("state", publicState());
 socket.on("join", name=>{
   const clean=String(name||"").trim().slice(0,24);
   if(!clean) return;
   players[socket.id]={name:clean,alive:true,answer:null};
   socket.data.player=true; broadcast();
 });
 socket.on("chooseCategory", cat=>{
   if(socket.data.player || socket.data.moderator){ state.category=String(cat||"").slice(0,50); broadcast(); }
 });
 socket.on("answer", n=>{
   const p=players[socket.id];
   if(p && p.alive && state.phase==="question" && Date.now()<=state.deadline && [0,1,2].includes(n)){
     p.answer=n; socket.emit("answerReceived"); broadcast();
   }
 });
 socket.on("moderatorLogin", pin=>{
   if(String(pin)==="1001"){socket.data.moderator=true; socket.emit("moderatorOK");}
   else socket.emit("moderatorError","PIN falsch");
 });
 socket.on("startQuestion",()=>{if(socket.data.moderator) beginQuestion();});
 socket.on("reveal",()=>{if(socket.data.moderator) reveal();});
 socket.on("next",()=>{if(socket.data.moderator) beginQuestion();});
 socket.on("reset",()=>{if(socket.data.moderator){players={};state={round:0,phase:"lobby",category:"",question:null,deadline:null,correct:null,explanation:""};broadcast();}});
 socket.on("disconnect",()=>{if(players[socket.id]){delete players[socket.id];broadcast();}});
});
const nets=os.networkInterfaces();
const ips=[];
for(const list of Object.values(nets)) for(const n of (list||[])) if(n.family==="IPv4"&&!n.internal) ips.push(n.address);
const PORT=3000;
server.listen(PORT,"0.0.0.0",()=>console.log("Quiz läuft auf http://localhost:"+PORT+(ips.length?" | im WLAN: http://"+ips[0]+":"+PORT:"")));
