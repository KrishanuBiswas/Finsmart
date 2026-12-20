// Draw a repeatable landscape for the balance card at build time.
export function landscape(){
  let seed=104
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function ridge(points,color,rough,forest) {
    const fine=[]
    function subdivide(x,y,x2,y2,amp) {
      if(x2-x<3){fine.push([x,y]); return}
      const mx=(x+x2)/2,my=(y+y2)/2+(rand()-.5)*amp
      subdivide(x,y,mx,my,amp*.63)
      subdivide(mx,my,x2,y2,amp*.63)
    }
    points.slice(1).forEach(([x,y],i)=>subdivide(...points[i],x,y,rough))
    fine.push(points.at(-1))
    const trees=[]
    if(forest) fine.forEach(([x,y])=>{
      if(rand()<.24) return
      const ht=forest*(.12+rand()*.88)
      trees.push(`<use href="#fir" transform="translate(${Math.round(x)} ${Math.round(y)+3}) scale(${(ht/100).toFixed(2)})"/>`)
    })
    return `<g fill="${color}"><path d="M${fine.map(p=>p.map(Math.round).join(' ')).join('L')}V250H0Z"/>${trees.join('')}</g>`
  }
  return `<svg viewBox="0 0 520 230" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
  <defs>
    <linearGradient id="sky" x2="1" y2=".4"><stop stop-color="#064c41"/><stop offset=".48" stop-color="#146653"/><stop offset="1" stop-color="#7ec6a0"/></linearGradient>
    <linearGradient id="fade"><stop stop-color="#054c40"/><stop offset=".23" stop-color="#054c40" stop-opacity=".98"/><stop offset=".73" stop-color="#054c40" stop-opacity="0"/></linearGradient>
    <radialGradient id="aura"><stop stop-color="#fff7b4" stop-opacity=".6"/><stop offset="1" stop-color="#ffd984" stop-opacity="0"/></radialGradient>
    <path id="fir" d="M0-100 -4-79 -2-81 -9-66 -4-69 -12-52 -6-55 -16-37 -8-41 -20-20 -11-25 -23-4 -3-10 -3 0H3V-10L21-5 10-24 19-20 7-41 16-37 6-56 12-53 4-69 9-66 2-81 4-78Z"/>
  </defs>
  <path fill="url(#sky)" d="M0 0h520v230H0z"/><circle cx="419" cy="81" r="137" fill="url(#aura)"/>
  <circle cx="422" cy="77" r="34" fill="#ffe4a0"/>
  <g fill="none" stroke="#114d41" stroke-width="1.7" stroke-linecap="round"><path d="M325 66q5 0 8 5 2-6 9-7M351 47q4-1 6 3 3-4 7-4M357 77q3-1 5 3 2-5 6-5"/></g>
  ${ridge([[0,150],[264,105],[290,114],[315,102],[360,120],[387,101],[405,109],[450,92],[480,83],[520,90]],'#8abd91',9)}
  ${ridge([[0,120],[209,102],[270,130],[316,117],[348,138],[372,134],[442,107],[467,112],[520,78]],'#5aaa85',7)}
  ${ridge([[0,133],[234,105],[275,133],[300,128],[352,151],[418,143],[520,122]],'#3c9274',8,7)}
  ${ridge([[0,140],[255,150],[298,177],[403,137],[472,123],[520,98]],'#217c66',9,12)}
  <path d="M0 157H520V230H0Z" fill="#76b798"/>
  <path fill="#e1e7ac" opacity=".75" d="M356 158h110l-74 2 34 2-92 2 24 4-67 2 107-7-41-2 33-1zM362 177l59 1-78 3z"/>
  ${ridge([[0,118],[188,123],[215,144],[260,142],[346,164],[205,173],[192,222],[0,230]],'#116453',7,22)}
  ${ridge([[328,170],[420,154],[470,138],[520,132]],'#0c5d50',4,23)}
  <path d="M120 230V170L372 169Q402 172 346 177Q320 179 369 183L472 201L451 230Z" fill="#70ac8b"/>
  <path d="M363 170Q394 173 323 177T380 193L362 202Q252 179 306 177T363 170" fill="#d9dca0"/>
  ${ridge([[0,120],[213,157],[277,185],[349,203],[437,228],[520,239]],'#074f45',8,29)}
  ${ridge([[318,231],[414,189],[460,177],[520,153]],'#033f3b',7,34)}
  <g fill="#043d36"><use href="#fir" transform="translate(501 183) scale(.83 1.12)"/><use href="#fir" transform="translate(478 190) scale(.64 .84)"/><use href="#fir" transform="translate(450 196) scale(.37 .55)"/></g>
  ${ridge([[0,138],[170,170],[255,199],[325,221],[405,237],[520,238]],'#023e38',7,45)}
  <path d="M0 0h520v230H0Z" fill="url(#fade)"/></svg>`
}
