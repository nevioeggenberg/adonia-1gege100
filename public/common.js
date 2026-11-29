const socket=io();
let latest=null;
socket.on("state",s=>{latest=s; document.querySelectorAll("[data-state]").forEach(el=>el.textContent=JSON.stringify(s,null,2)); if(window.render) render(s);});
function el(id){return document.getElementById(id)}
function questionHTML(s){return s.question?`<h2>${s.question.q}</h2>`:"<p>Warte auf die nächste Frage …</p>"}
function answersHTML(s,interactive){
 if(!s.question)return "";
 return `<div class="choices">${s.question.a.map((a,i)=>`<button ${interactive?'onclick="sendAnswer('+i+')"':''} id="ans${i}">${"ABC"[i]}. ${a}</button>`).join("")}</div>`;
}
