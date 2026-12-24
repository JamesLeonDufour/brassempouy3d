import {photos,credit,icon} from './contenu.js'

export function challenge(root,step,digits,win,say){
  const get=id=>root.querySelector('#'+id)
  const buttons=()=>[...root.querySelectorAll('button')]
  const image=n=>`<img class="evidence" src="./assets/${photos[n][0]}" alt="${photos[n][1]}"><small>${credit(photos[n])}</small>`
  if(step===0){
    root.innerHTML=image(10)+'<p>Combien de petites lucarnes à fronton triangulaire vois-tu sur la photo ?</p><div class="row">'+
      [2,3,4,5].map(i=>'<button class="secondary">'+i+'</button>').join('')+'</div>'
    for(const b of buttons())b.onclick=()=>b.textContent==='3'?win():say('Regarde la ligne du toit, juste à droite de la tourelle.')
  }
  if(step===1){
    root.innerHTML='<p>Échange deux morceaux à la fois pour reconstituer cette carte postale.</p><div id="tiles"></div><small>'+credit(photos[1])+'</small>'
    const order=[4,2,1,0,3,5]
    let selected=-1
    function paint(){
      get('tiles').innerHTML=order.map((n,i)=>`<button aria-label="Morceau ${i+1}" aria-pressed="${selected===i}" style="background-position:${n%3*50}% ${n>2?100:0}%"></button>`).join('')
      buttons().forEach((b,i)=>b.onclick=()=>{
        if(selected<0)selected=i
        else{
          ;[order[i],order[selected]]=[order[selected],order[i]]
          selected=-1
          if(order.every((n,i)=>n===i)){win();return}
        }
        paint()
        buttons()[i].focus({preventScroll:true})
      })
    }
    paint()
  }
  if(step===2){
    const cards=['church','tree','manor','flag','tree','church','flag','manor']
    root.innerHTML='<p>Retourne les cartes et rassemble les quatre paires de symboles du village.</p><div id="pairs">'+
      cards.map((_,i)=>'<button aria-label="Carte '+(i+1)+'">?</button>').join('')+'</div>'
    const names={church:'Église',tree:'Arbre',manor:'Manoir',flag:'Drapeau'}
    let first=-1,pairs=0,timer
    const list=buttons()
    list.forEach((b,i)=>b.onclick=()=>{
      if(timer||first===i)return
      b.innerHTML=icon(cards[i])
      b.setAttribute('aria-label',names[cards[i]])
      b.classList.add('turned')
      if(first===-1){first=i;return}
      if(cards[first]===cards[i]){
        list[first].disabled=b.disabled=true
        first=-1
        if(++pairs===4)win()
        else say(pairs+' / 4')
      }else timer=setTimeout(()=>{
        for(const n of [first,i]){
          list[n].classList.remove('turned')
          list[n].textContent='?'
          list[n].setAttribute('aria-label','Carte '+(n+1))
        }
        first=-1;timer=0
      },850)
    })
    return ()=>clearTimeout(timer)
  }
  if(step===3){
    root.innerHTML=`<p>Une note du carnet dit « Quatre coups sonnent, la grande aiguille est tout en haut. » Règle l’horloge du clocher.</p>
    <svg id="clock" viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="77" fill="#fff3cd" stroke="#864329" stroke-width="5"/>
      ${Array.from({length:12},(_,i)=>'<text x="'+(80+61*Math.sin(i*Math.PI/6))+'" y="'+(85-61*Math.cos(i*Math.PI/6))+'" text-anchor="middle">'+(i||12)+'</text>').join('')}
      <g stroke-linecap="round"><path id="hour" d="M80 80V43" stroke="#264838" stroke-width="8"/><path id="minute" d="M80 80V27" stroke="#b94f2f" stroke-width="4"/></g>
    </svg>
    <div class="row"><button id="h" class="secondary"></button><button id="m" class="secondary"></button>
    <button id="verify" class="primary">Valider</button></div>`
    let h=2,m=45
    function update(){
      get('hour').setAttribute('transform','rotate('+(h*30+m*.5)+' 80 80)')
      get('minute').setAttribute('transform','rotate('+m*6+' 80 80)')
      get('h').textContent=(h||12)+' h +'
      get('m').textContent=String(m).padStart(2,'0')+' min +'
    }
    get('h').onclick=()=>{h=(h+1)%12;update()}
    get('m').onclick=()=>{m=(m+15)%60;update()}
    get('verify').onclick=()=>h===4&&m===0?win():say('Chaque coup représente une heure. Essaie encore.')
    update()
  }
  if(step===4){
    root.innerHTML=image(2)+`<p>L’étiquette de la Dame s’est effacée. Retrouve sa matière et sa taille.</p>
      <label>Matière <select id="material"><option>Argile</option><option>Ivoire de mammouth</option><option>Silex</option></select></label>
      <label>Hauteur <select id="height"><option>36,5 cm</option><option>3,65 m</option><option>3,65 cm</option></select></label>
      <button class="primary">Restaurer l’étiquette</button>`
    buttons()[0].onclick=()=>get('material').selectedIndex===1&&get('height').selectedIndex===2?win():say('Essaie une matière issue d’un animal et une très petite taille.')
  }
  if(step===5){
    root.innerHTML=`<p>Atteins deux fois le centre de la cible. Appuie sur « Lancer » au moment où le curseur passe dans la zone verte.</p>
      <div id="aim"><i></i></div><input hidden type="range" min="0" max="100" value="0" aria-label="Position de visée" id="position">
      <div class="row"><button class="primary" id="throw">Lancer · 0 / 2</button><button class="secondary" id="manual">Visée manuelle</button></div>`
    let frame,hits=0,x=0
    const cursor=get('aim').firstChild
    function move(t){
      x=50+49*Math.sin(t*.0024)
      cursor.style.left=x+'%'
      frame=requestAnimationFrame(move)
    }
    get('manual').onclick=()=>{
      cancelAnimationFrame(frame)
      get('manual').hidden=true
      get('position').hidden=false
      x=0
      cursor.style.left='0%'
      get('position').oninput=e=>{x=Number(e.target.value);cursor.style.left=x+'%'}
    }
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)get('manual').click()
    else frame=requestAnimationFrame(move)
    get('throw').onclick=()=>{
      if(Math.abs(x-50)>12){say('Un peu '+(x<50?'plus à droite.':'plus à gauche.'));return}
      if(++hits===2){win();return}
      get('throw').textContent='Lancer · 1 / 2'
      say('Dans le mille ! Encore une fois.')
      if(!get('position').hidden){get('position').value=0;x=0;cursor.style.left='0%'}
    }
    return ()=>cancelAnimationFrame(frame)
  }
  if(step===6){
    root.innerHTML=image(0)+`<p>En quelle année la Dame a-t-elle été découverte ? Rassemble les chiffres inscrits dans ton carnet.</p>
      <div class="digits">${digits.map(n=>'<b>'+n+'</b>').join('')}</div>
      <form class="row"><input id="year" type="text" inputmode="numeric" pattern="[0-9]{4}" required placeholder="Année" maxlength="4" aria-label="Année de découverte"><button class="primary">Ouvrir</button></form>`
    get('year').form.onsubmit=e=>{
      e.preventDefault()
      if(get('year').value==='1894')win()
      else say('Commence par le chiffre trouvé au manoir.')
    }
  }
}
